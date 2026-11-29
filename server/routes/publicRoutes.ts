import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { hashPassword } from '../auth';
import {
  db,
  getDemoSiteBySlug,
  getDesignTemplates,
  getFaqItems,
  getFeaturesCatalog,
  getPricingTiers,
  getShowcaseProjects,
  getSiteSettings,
  isAdminInitialized,
  logUserActivity,
} from '../db/database';
import { triggerQuoteNotification } from '../services/notificationService';
import { isNowPaymentsConfigured } from '../services/nowpaymentsService';
import { getStripeStatus } from '../services/stripeService';
import { createDefaultConfiguration } from '../../shared/defaults';
import { calculatePriceBreakdown } from '../../shared/pricing';
import type {
  PublicCatalogPayload,
  QuoteRecord,
  SiteConfigurationData,
  UploadedDocument,
} from '../../shared/types';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
  '.gif',
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.md',
  '.csv',
  '.zip',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.bin';
    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExt}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max per file
    files: 8,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error(`Format de fichier non autorisé (${ext}). Formats acceptés : images, PDF, DOC, TXT, ZIP.`));
      return;
    }
    cb(null, true);
  },
});

export const publicRouter = Router();

publicRouter.get('/catalog', (_req, res) => {
  const stripe = getStripeStatus();
  const rawSettings = getSiteSettings();
  const cardGatewayReady = Boolean(
    stripe.configured ||
      isNowPaymentsConfigured() ||
      (rawSettings.paymentCardCheckoutUrl && rawSettings.paymentCardCheckoutUrl.trim())
  );
  const publicSettings = {
    ...rawSettings,
    notificationWebhookUrl: undefined,
    notificationEmailTo: undefined,
    stripeSecretKey: undefined,
    nowpaymentsApiKey: undefined,
  };
  const payload: PublicCatalogPayload = {
    settings: publicSettings,
    pricingTiers: getPricingTiers(),
    features: getFeaturesCatalog(),
    designs: getDesignTemplates(),
    faqs: getFaqItems(),
    showcase: getShowcaseProjects(),
    stripeStatus: {
      configured: stripe.configured,
      publishableKey: stripe.publishableKey,
      mode: stripe.mode,
    },
    cardGatewayReady,
    adminInitialized: isAdminInitialized(),
  };
  res.json(payload);
});

publicRouter.post('/uploads', (req, res) => {
  upload.array('files', 8)(req, res, (err) => {
    if (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Erreur lors du téléversement du fichier.',
      });
      return;
    }

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      res.status(400).json({ error: 'Aucun fichier reçu.' });
      return;
    }

    const rawCategory = String(req.body?.category || 'document');
    const category: UploadedDocument['category'] =
      rawCategory === 'logo' || rawCategory === 'photo' ? rawCategory : 'document';

    const uploaded: UploadedDocument[] = files.map((f) => ({
      id: crypto.randomUUID(),
      originalName: Buffer.from(f.originalname, 'latin1').toString('utf8'),
      fileName: f.filename,
      mimeType: f.mimetype,
      size: f.size,
      url: `/uploads/${f.filename}`,
      category,
      uploadedAt: new Date().toISOString(),
    }));

    res.status(201).json({ files: uploaded });
  });
});

publicRouter.get('/demo/:slug', (req, res) => {
  const demo = getDemoSiteBySlug(req.params.slug || '');
  if (!demo) {
    res.status(404).json({ error: 'Lien de démonstration introuvable ou supprimé.' });
    return;
  }

  const nowMs = Date.now();
  const expiresMs = Date.parse(demo.expiresAt);
  const isExpired =
    demo.status === 'expired' ||
    (demo.status === 'active' && Number.isFinite(expiresMs) && nowMs > expiresMs);

  // If expired and unpaid, do NOT leak configSnapshot or externalTestUrl!
  if (isExpired) {
    res.json({
      demo: {
        id: demo.id,
        slug: demo.slug,
        projectName: demo.projectName,
        domainRoot: demo.domainRoot,
        domainExt: demo.domainExt,
        finalDomainUrl: '',
        externalTestUrl: '',
        status: 'expired',
        isExpired: true,
        durationHours: demo.durationHours,
        expiresAt: demo.expiresAt,
        configSnapshot: null,
      },
      designs: [],
    });
    return;
  }

  res.json({
    demo: {
      ...demo,
      isExpired: false,
    },
    designs: getDesignTemplates(),
  });
});

publicRouter.post(['/public/quote-request', '/quote-request'], (req, res) => {
  const rawCompany = typeof req.body?.companyName === 'string' ? req.body.companyName.trim() : '';
  const rawContact = typeof req.body?.contactName === 'string' ? req.body.contactName.trim() : '';
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const rawSector = typeof req.body?.sector === 'string' ? req.body.sector.trim() : '';
  const desiredDeadline =
    typeof req.body?.desiredDeadline === 'string' && req.body.desiredDeadline.trim()
      ? req.body.desiredDeadline.trim()
      : 'À définir ensemble';
  const clientMessage =
    typeof req.body?.clientMessage === 'string' ? req.body.clientMessage.trim() : '';

  if (!rawCompany) {
    res.status(400).json({ error: 'Veuillez renseigner le nom de votre entreprise ou projet.' });
    return;
  }
  if (!rawContact) {
    res.status(400).json({ error: 'Veuillez renseigner le nom du responsable.' });
    return;
  }
  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    res.status(400).json({ error: 'Veuillez renseigner une adresse e-mail valide.' });
    return;
  }

  const incomingConfig = req.body?.data as SiteConfigurationData | undefined;
  const baseConfig: SiteConfigurationData =
    incomingConfig && incomingConfig.siteType && incomingConfig.designStyle && Array.isArray(incomingConfig.pages)
      ? incomingConfig
      : createDefaultConfiguration();

  const mergedConfig: SiteConfigurationData = {
    ...baseConfig,
    company: {
      ...baseConfig.company,
      companyName: rawCompany || baseConfig.company.companyName,
      contactName: rawContact || baseConfig.company.contactName,
      email: rawEmail || baseConfig.company.email,
      phone: rawPhone || baseConfig.company.phone,
      sector: rawSector || baseConfig.company.sector,
    },
  };

  const now = new Date().toISOString();
  let userId: number;
  let notifyName = rawContact;
  let notifyEmail = rawEmail;
  let notifyPhone = rawPhone;

  if (req.user) {
    userId = req.user.id;
    notifyName = rawContact || req.user.fullName;
    notifyEmail = rawEmail || req.user.email;
    notifyPhone = rawPhone || req.user.phone;
  } else {
    const existingUser = db
      .prepare(`SELECT id, full_name, email, phone FROM users WHERE lower(email) = ?`)
      .get(rawEmail) as
      | { id: number; full_name: string; email: string; phone: string }
      | undefined;

    if (existingUser) {
      userId = existingUser.id;
      if (rawPhone && !existingUser.phone) {
        db.prepare(`UPDATE users SET phone = ?, company_name = COALESCE(NULLIF(company_name, ''), ?) WHERE id = ?`).run(
          rawPhone,
          rawCompany,
          userId
        );
      }
    } else {
      const randomSecret = crypto.randomBytes(24).toString('hex');
      const userInsert = db
        .prepare(
          `INSERT INTO users (email, password_hash, full_name, company_name, phone, role, created_at)
           VALUES (?, ?, ?, ?, ?, 'client', ?)`
        )
        .run(rawEmail, hashPassword(randomSecret), rawContact, rawCompany, rawPhone, now);
      userId = Number(userInsert.lastInsertRowid);
    }
  }

  const projectName =
    (typeof req.body?.projectName === 'string' && req.body.projectName.trim()) ||
    rawCompany ||
    `Projet ${mergedConfig.siteType}`;

  const breakdown = calculatePriceBreakdown(
    mergedConfig,
    getPricingTiers(),
    getDesignTemplates(),
    getFeaturesCatalog()
  );

  let configId = req.body?.configurationId ? Number(req.body.configurationId) : null;
  if (configId && req.user) {
    const owned = db
      .prepare(`SELECT id, status FROM configurations WHERE id = ? AND user_id = ?`)
      .get(configId, userId) as { id: number; status: string } | undefined;
    if (owned && owned.status !== 'ordered') {
      db.prepare(
        `UPDATE configurations
         SET name = ?, status = 'quoted', data_json = ?, estimated_total = ?, recommended_tier = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        projectName,
        JSON.stringify(mergedConfig),
        breakdown.estimatedTotal,
        breakdown.recommendedTier.slug,
        now,
        configId
      );
    } else {
      configId = null;
    }
  } else {
    configId = null;
  }

  if (!configId) {
    const cfgRes = db
      .prepare(
        `INSERT INTO configurations (user_id, name, status, data_json, estimated_total, recommended_tier, created_at, updated_at)
         VALUES (?, ?, 'quoted', ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        projectName,
        JSON.stringify(mergedConfig),
        breakdown.estimatedTotal,
        breakdown.recommendedTier.slug,
        now,
        now
      );
    configId = Number(cfgRes.lastInsertRowid);
  }

  const tempRef = `TMP-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const quoteInsert = db
    .prepare(
      `INSERT INTO quotes (
         reference, user_id, configuration_id, project_name, config_snapshot_json,
         estimated_total, final_price, client_message, desired_deadline, admin_proposal_note, status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, '', 'pending', ?, ?)`
    )
    .run(
      tempRef,
      userId,
      configId,
      projectName,
      JSON.stringify(mergedConfig),
      breakdown.estimatedTotal,
      clientMessage,
      desiredDeadline,
      now,
      now
    );

  const quoteId = Number(quoteInsert.lastInsertRowid);
  const year = new Date().getUTCFullYear();
  const reference = `DEV-${year}-${String(quoteId).padStart(4, '0')}`;
  db.prepare(`UPDATE quotes SET reference = ? WHERE id = ?`).run(reference, quoteId);

  logUserActivity(
    userId,
    'quote_requested',
    `Demande de devis envoyée (${reference})`,
    `Entreprise : ${rawCompany} — Estimation : ${breakdown.estimatedTotal} € HT`,
    reference
  );

  const createdQuote: QuoteRecord = {
    id: quoteId,
    reference,
    userId,
    configurationId: configId,
    projectName,
    configSnapshot: mergedConfig,
    estimatedTotal: breakdown.estimatedTotal,
    finalPrice: null,
    clientMessage,
    desiredDeadline,
    adminProposalNote: '',
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  triggerQuoteNotification(createdQuote, notifyName, notifyEmail, notifyPhone);

  res.status(201).json({
    quote: createdQuote,
    configurationId: configId,
  });
});

