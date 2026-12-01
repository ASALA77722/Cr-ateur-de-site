import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { hashPassword } from '../auth';
import { rateLimitByIp } from '../rateLimit';
import {
  db,
  getDemoSiteBySlug,
  getDesignTemplates,
  getFaqItems,
  getFeaturesCatalog,
  getPricingTiers,
  getPublicReviews,
  getShowcaseProjects,
  getSiteSettings,
  isAdminInitialized,
  logUserActivity,
  upsertOrderReview,
} from '../db/database';
import { sendAdminNotification, triggerQuoteNotification } from '../services/notificationService';
import { createNowPaymentsInvoice, isNowPaymentsConfigured } from '../services/nowpaymentsService';
import {
  createStripeCheckoutSession,
  fetchStripeSessionPaymentStatus,
  getStripeStatus,
} from '../services/stripeService';
import { createDefaultConfiguration } from '../../shared/defaults';
import { calculatePriceBreakdown } from '../../shared/pricing';
import type {
  ClientReview,
  OrderRecord,
  PublicCatalogPayload,
  QuoteRecord,
  SiteConfigurationData,
  UploadedDocument,
} from '../../shared/types';

export const UPLOADS_DIR = path.resolve(process.env.UPLOADS_DIR?.trim() || path.join(process.cwd(), 'uploads'));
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
const limitUploads = rateLimitByIp({ limit: 6, windowMs: 30 * 60 * 1000, message: 'Trop de téléversements. Réessayez dans 30 minutes.' });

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
    reviews: getPublicReviews(),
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

publicRouter.post('/uploads', limitUploads, (req, res) => {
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

    const uploaded: UploadedDocument[] = files.map((f) => {
      const accessToken = crypto.randomBytes(32).toString('hex');
      db.prepare(`INSERT INTO uploaded_files (file_name, access_token_hash, created_at) VALUES (?, ?, ?)`)
        .run(f.filename, crypto.createHash('sha256').update(accessToken).digest('hex'), new Date().toISOString());
      return {
        id: crypto.randomUUID(),
        originalName: Buffer.from(f.originalname, 'latin1').toString('utf8'),
        fileName: f.filename,
        mimeType: f.mimetype,
        size: f.size,
        url: `/api/files/${f.filename}?token=${accessToken}`,
        category,
        uploadedAt: new Date().toISOString(),
      };
    });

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

  let trackingToken = '';
  if (demo.orderId) {
    const ord = db
      .prepare(`SELECT access_token FROM orders WHERE id = ?`)
      .get(demo.orderId) as { access_token?: string } | undefined;
    if (ord?.access_token) trackingToken = ord.access_token;
  }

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
        trackingToken: trackingToken || undefined,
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
      trackingToken: trackingToken || undefined,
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
  const notifyName = rawContact;
  const notifyEmail = rawEmail;
  const notifyPhone = rawPhone;

  if (
    req.user &&
    req.user.role !== 'admin' &&
    req.user.email.trim().toLowerCase() === rawEmail
  ) {
    userId = req.user.id;
    if (rawPhone || rawCompany || rawContact) {
      db.prepare(
        `UPDATE users
         SET phone = CASE WHEN ? != '' THEN ? ELSE phone END,
             company_name = CASE WHEN ? != '' THEN ? ELSE company_name END,
             full_name = CASE WHEN ? != '' THEN ? ELSE full_name END
         WHERE id = ?`
      ).run(rawPhone, rawPhone, rawCompany, rawCompany, rawContact, rawContact, userId);
    }
  } else {
    const existingUser = db
      .prepare(`SELECT id, full_name, email, phone, role FROM users WHERE lower(email) = ?`)
      .get(rawEmail) as
      | { id: number; full_name: string; email: string; phone: string; role: 'client' | 'admin' }
      | undefined;

    if (existingUser) {
      userId = existingUser.id;
      if (existingUser.role !== 'admin') {
        db.prepare(
          `UPDATE users
           SET phone = CASE WHEN ? != '' THEN ? ELSE phone END,
               company_name = CASE WHEN ? != '' THEN ? ELSE company_name END,
               full_name = CASE WHEN ? != '' THEN ? ELSE full_name END
           WHERE id = ?`
        ).run(rawPhone, rawPhone, rawCompany, rawCompany, rawContact, rawContact, userId);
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
  db.prepare(`UPDATE quotes SET reference = ?, status = 'accepted' WHERE id = ?`).run(reference, quoteId);

  // Immediately create unified Order/Project record with magic tracking token so client & admin share 1 simple flow
  const accessToken = crypto.randomBytes(18).toString('hex');
  const stripe = getStripeStatus();
  const initialPaymentStatus: OrderRecord['paymentStatus'] = stripe.configured
    ? 'awaiting_payment'
    : 'unconfigured_pending';

  const tempOrderRef = `ORDTMP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const orderInsert = db
    .prepare(
      `INSERT INTO orders (
         reference, access_token, user_id, quote_id, configuration_id, project_name, config_snapshot_json,
         amount, order_status, payment_status, progress_percent, staging_url, live_url,
         test_vote, client_feedback, delivery_notes, payment_link_url, stripe_session_id, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_kickoff', ?, 20, '', '', 'none', '', ?, '', NULL, ?, ?)`
    )
    .run(
      tempOrderRef,
      accessToken,
      userId,
      quoteId,
      configId,
      projectName,
      JSON.stringify(mergedConfig),
      breakdown.estimatedTotal,
      initialPaymentStatus,
      clientMessage,
      now,
      now
    );

  const orderId = Number(orderInsert.lastInsertRowid);
  const orderReference = `CMD-${year}-${String(orderId).padStart(4, '0')}`;
  db.prepare(`UPDATE orders SET reference = ? WHERE id = ?`).run(orderReference, orderId);
  db.prepare(`UPDATE configurations SET status = 'ordered', updated_at = ? WHERE id = ?`).run(now, configId);

  logUserActivity(
    userId,
    'quote_requested',
    `Nouvelle demande client reçue (${orderReference})`,
    `Entreprise : ${rawCompany} — Montant estimé : ${breakdown.estimatedTotal} €`,
    orderReference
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
    status: 'accepted',
    createdAt: now,
    updatedAt: now,
  };

  triggerQuoteNotification(createdQuote, notifyName, notifyEmail, notifyPhone);

  res.status(201).json({
    quote: createdQuote,
    orderId,
    orderReference,
    accessToken,
    trackingUrl: `/suivi/${accessToken}`,
    configurationId: configId,
  });
});

// ============================================================================
// MAGIC CLIENT TRACKING, TEST VALIDATION (👍/👎), PUBLIC REVIEW & .FR/.COM CHECKOUT
// ============================================================================

interface RawTrackingOrderRow {
  id: number;
  reference: string;
  access_token: string;
  user_id: number;
  user_email: string;
  user_name: string;
  user_phone: string;
  quote_id: number;
  configuration_id: number;
  project_name: string;
  config_snapshot_json: string;
  amount: number;
  order_status: OrderRecord['orderStatus'];
  payment_status: OrderRecord['paymentStatus'];
  progress_percent: number;
  staging_url: string;
  live_url: string;
  test_vote: 'none' | 'up' | 'down';
  client_feedback: string;
  client_feedback_at: string | null;
  delivery_notes: string;
  payment_link_url: string;
  stripe_session_id: string | null;
  created_at: string;
  updated_at: string;
}

function getTrackingOrderByToken(token: string): RawTrackingOrderRow | undefined {
  const clean = (token || '').trim();
  if (clean.length < 12) return undefined;
  return db
    .prepare(
      `SELECT o.*, u.email as user_email, u.full_name as user_name, u.phone as user_phone
       FROM orders o
       JOIN users u ON u.id = o.user_id
       WHERE o.access_token = ?`
    )
    .get(clean) as RawTrackingOrderRow | undefined;
}

function mapTrackingOrder(row: RawTrackingOrderRow, hasReview: boolean): OrderRecord {
  const cfg = JSON.parse(row.config_snapshot_json) as SiteConfigurationData;
  return {
    id: row.id,
    reference: row.reference,
    accessToken: row.access_token,
    userId: row.user_id,
    userEmail: cfg.company.email || row.user_email,
    userName: cfg.company.contactName || row.user_name,
    userPhone: cfg.company.phone || row.user_phone,
    quoteId: row.quote_id,
    configurationId: row.configuration_id,
    projectName: row.project_name,
    configSnapshot: cfg,
    amount: row.amount,
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    progressPercent: row.progress_percent,
    stagingUrl: row.staging_url || '',
    liveUrl: row.live_url || '',
    testVote: row.test_vote || 'none',
    clientFeedback: row.client_feedback || '',
    clientFeedbackAt: row.client_feedback_at || null,
    hasReview,
    deliveryNotes: row.delivery_notes || '',
    paymentLinkUrl: row.payment_link_url || '',
    stripeSessionId: row.stripe_session_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sanitizeDomainRoot(input: string): string {
  return (input || '')
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\.(fr|com|net|org|io|eu|be|ch)$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 52);
}

publicRouter.get('/suivi/:token', async (req, res) => {
  try {
    let row = getTrackingOrderByToken(req.params.token);
    if (!row) {
      res.status(404).json({ error: 'Lien de suivi client introuvable.' });
      return;
    }

    // Auto-verify Stripe payment on return (?session_id=cs_...) or if pending session exists
    const querySessionId = typeof req.query.session_id === 'string' ? req.query.session_id.trim() : '';
    const sessionToCheck = querySessionId || (row.payment_status !== 'paid' ? row.stripe_session_id || '' : '');
    if (row.payment_status !== 'paid' && sessionToCheck) {
      const check = await fetchStripeSessionPaymentStatus(sessionToCheck).catch(() => ({ paid: false }));
      if (check.paid) {
        const now = new Date().toISOString();
        db.prepare(
          `UPDATE orders
           SET payment_status = 'paid',
               order_status = CASE WHEN order_status IN ('awaiting_kickoff', 'discovery', 'design', 'qa_testing') THEN 'development' ELSE order_status END,
               progress_percent = CASE WHEN progress_percent < 80 THEN 80 ELSE progress_percent END,
               updated_at = ?
           WHERE id = ?`
        ).run(now, row.id);

        const cfg = JSON.parse(row.config_snapshot_json) as SiteConfigurationData;
        const chosenDomain = cfg.company.domainName
          ? `${cfg.company.domainName}${cfg.company.domainExtension === '.own' ? '' : cfg.company.domainExtension || '.fr'}`
          : 'À préciser';

        logUserActivity(
          row.user_id,
          'payment_completed',
          `Paiement CB confirmé (${row.reference} — ${row.amount} €)`,
          `Domaine officiel choisi : ${chosenDomain}`,
          row.reference
        );

        sendAdminNotification({
          eventType: 'new_order',
          reference: row.reference,
          projectName: row.project_name,
          clientName: row.user_name,
          clientEmail: row.user_email,
          clientPhone: row.user_phone,
          amount: row.amount,
          summaryText: `💰 PAIEMENT REÇU ! Domaine demandé par le client : ${chosenDomain}. Vous pouvez créer le vrai site et coller son lien final dans /admin !`,
        }).catch(() => {});

        row = getTrackingOrderByToken(req.params.token)!;
      }
    }

    const revRow = db
      .prepare(`SELECT * FROM client_reviews WHERE order_id = ?`)
      .get(row.id) as
      | {
          id: number;
          order_id: number;
          author_name: string;
          company_name: string;
          rating: number;
          comment: string;
          domain_chosen: string;
          verified: number;
          visible: number;
          created_at: string;
        }
      | undefined;

    const existingReview: ClientReview | null = revRow
      ? {
          id: revRow.id,
          orderId: revRow.order_id,
          authorName: revRow.author_name,
          companyName: revRow.company_name,
          rating: revRow.rating,
          comment: revRow.comment,
          domainChosen: revRow.domain_chosen || undefined,
          verified: Boolean(revRow.verified),
          visible: Boolean(revRow.visible),
          createdAt: revRow.created_at,
        }
      : null;

    res.json({
      order: mapTrackingOrder(row, Boolean(existingReview)),
      existingReview,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erreur lors du chargement du suivi.',
    });
  }
});

publicRouter.post('/suivi/:token/vote', (req, res) => {
  const row = getTrackingOrderByToken(req.params.token);
  if (!row) {
    res.status(404).json({ error: 'Lien de suivi introuvable.' });
    return;
  }

  const vote = req.body?.vote === 'up' ? 'up' : req.body?.vote === 'down' ? 'down' : null;
  if (!vote) {
    res.status(400).json({ error: 'Veuillez cliquer sur le pouce vers le haut 👍 ou vers le bas 👎.' });
    return;
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (vote === 'down' && message.length < 2) {
    res.status(400).json({
      error: 'Indiquez en quelques mots ce que vous souhaitez modifier pour que nous puissions l’ajuster.',
    });
    return;
  }

  const now = new Date().toISOString();
  const nextStatus: OrderRecord['orderStatus'] =
    row.payment_status === 'paid'
      ? row.order_status
      : vote === 'up'
      ? 'qa_testing'
      : 'design';
  const nextProgress =
    row.payment_status === 'paid' ? row.progress_percent : vote === 'up' ? 65 : 40;

  db.prepare(
    `UPDATE orders
     SET test_vote = ?, client_feedback = ?, client_feedback_at = ?, order_status = ?, progress_percent = ?, updated_at = ?
     WHERE id = ?`
  ).run(vote, message, now, nextStatus, nextProgress, now, row.id);

  // When client approves 👍, ensure domain extension & displayed amount are 100% synced so Checkout matches to the cent
  if (vote === 'up' && row.payment_status !== 'paid') {
    const cfg = JSON.parse(row.config_snapshot_json) as SiteConfigurationData;
    const feats = cfg.features || [];
    const hasPaidDomainFeat = feats.some((f) =>
      ['domain-fr', 'domain-com', 'domain-net'].includes(f)
    );
    if (!hasPaidDomainFeat && cfg.company.domainStatus !== 'already_have') {
      const oldBreakdown = calculatePriceBreakdown(
        cfg,
        getPricingTiers(),
        getDesignTemplates(),
        getFeaturesCatalog()
      );
      const nextFeats = feats.filter((f) => f !== 'domain-setup').concat('domain-fr');
      const syncedCfg: SiteConfigurationData = {
        ...cfg,
        features: nextFeats,
        company: {
          ...cfg.company,
          domainExtension: '.fr',
          domainName:
            cfg.company.domainName ||
            sanitizeDomainRoot(cfg.company.companyName || row.project_name),
          domainStatus: 'need_new',
        },
      };
      const newBreakdown = calculatePriceBreakdown(
        syncedCfg,
        getPricingTiers(),
        getDesignTemplates(),
        getFeaturesCatalog()
      );
      const customDelta = row.amount - oldBreakdown.estimatedTotal;
      const nextAmt = Math.max(1, newBreakdown.estimatedTotal + customDelta);
      db.prepare(
        `UPDATE orders SET config_snapshot_json = ?, amount = ?, updated_at = ? WHERE id = ?`
      ).run(JSON.stringify(syncedCfg), nextAmt, now, row.id);
    }
  }

  let savedReview: ClientReview | null = null;
  const rating = Number(req.body?.rating || 5);
  const reviewComment =
    typeof req.body?.reviewComment === 'string' && req.body.reviewComment.trim()
      ? req.body.reviewComment.trim()
      : vote === 'up' && message
      ? message
      : '';

  if (vote === 'up' && reviewComment.length >= 2 && req.body?.publishReview !== false) {
    const cfg = JSON.parse(row.config_snapshot_json) as SiteConfigurationData;
    const authorName =
      (typeof req.body?.authorName === 'string' && req.body.authorName.trim()) ||
      row.user_name ||
      cfg.company.contactName ||
      'Client vérifié';
    const domainChosen = cfg.company.domainName
      ? `${cfg.company.domainName}${cfg.company.domainExtension === '.own' ? '' : cfg.company.domainExtension || '.fr'}`
      : '';
    savedReview = upsertOrderReview({
      orderId: row.id,
      authorName,
      companyName: cfg.company.companyName || row.project_name,
      rating,
      comment: reviewComment,
      domainChosen,
    });
  }

  logUserActivity(
    row.user_id,
    vote === 'up' ? 'test_approved' : 'test_revision_requested',
    vote === 'up'
      ? `👍 Site de test VALIDÉ par ${row.user_name} (${row.reference})`
      : `👎 Modification demandée par ${row.user_name} (${row.reference})`,
    message || (vote === 'up' ? 'Le client a validé le site de test.' : ''),
    row.reference
  );

  sendAdminNotification({
    eventType: vote === 'up' ? 'new_order' : 'new_quote',
    reference: row.reference,
    projectName: row.project_name,
    clientName: row.user_name,
    clientEmail: row.user_email,
    clientPhone: row.user_phone,
    amount: row.amount,
    summaryText:
      vote === 'up'
        ? `👍 SITE DE TEST VALIDÉ par le client ! ${message ? `Message : "${message}". ` : ''}Le client peut maintenant choisir son .fr / .com et payer.`
        : `👎 RETOUCHE DEMANDÉE par le client : "${message}"`,
  }).catch(() => {});

  const updated = getTrackingOrderByToken(req.params.token)!;
  const hasRev = Boolean(
    savedReview || db.prepare(`SELECT id FROM client_reviews WHERE order_id = ?`).get(row.id)
  );

  res.json({
    order: mapTrackingOrder(updated, hasRev),
    review: savedReview,
  });
});

publicRouter.post('/suivi/:token/review', (req, res) => {
  const row = getTrackingOrderByToken(req.params.token);
  if (!row) {
    res.status(404).json({ error: 'Lien de suivi introuvable.' });
    return;
  }

  if (row.test_vote !== 'up' && row.payment_status !== 'paid' && row.order_status !== 'completed') {
    res.status(400).json({
      error: 'Confirmez d’abord votre site de test avec un pouce vers le haut 👍 avant de publier votre avis.',
    });
    return;
  }

  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
  if (comment.length < 3) {
    res.status(400).json({ error: 'Écrivez un petit message pour publier votre avis.' });
    return;
  }

  const cfg = JSON.parse(row.config_snapshot_json) as SiteConfigurationData;
  const authorName =
    (typeof req.body?.authorName === 'string' && req.body.authorName.trim()) ||
    row.user_name ||
    cfg.company.contactName ||
    'Client vérifié';
  const domainChosen = cfg.company.domainName
    ? `${cfg.company.domainName}${cfg.company.domainExtension === '.own' ? '' : cfg.company.domainExtension || '.fr'}`
    : '';

  const review = upsertOrderReview({
    orderId: row.id,
    authorName,
    companyName: cfg.company.companyName || row.project_name,
    rating: Number(req.body?.rating || 5),
    comment,
    domainChosen,
  });

  res.json({ review });
});

publicRouter.put('/suivi/:token/domain', (req, res) => {
  const row = getTrackingOrderByToken(req.params.token);
  if (!row) {
    res.status(404).json({ error: 'Lien de suivi introuvable.' });
    return;
  }

  const rawExt = String(req.body?.domainExtension || '.fr');
  const ext: '.fr' | '.com' | '.net' | '.org' | '.own' =
    rawExt === '.com' || rawExt === '.net' || rawExt === '.org' || rawExt === '.own' ? rawExt : '.fr';

  const cfg = JSON.parse(row.config_snapshot_json) as SiteConfigurationData;
  const defaultRoot = sanitizeDomainRoot(cfg.company.companyName || row.project_name);
  const rawDomainInput = typeof req.body?.domainName === 'string' ? req.body.domainName.trim() : '';
  const cleanDomain =
    ext === '.own'
      ? rawDomainInput.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase()
      : sanitizeDomainRoot(rawDomainInput) || defaultRoot;

  const filteredFeatures = (cfg.features || []).filter(
    (slug) => !['domain-fr', 'domain-com', 'domain-net', 'domain-setup'].includes(slug)
  );
  if (ext === '.fr') filteredFeatures.push('domain-fr');
  else if (ext === '.com') filteredFeatures.push('domain-com');
  else if (ext === '.net' || ext === '.org') filteredFeatures.push('domain-net');
  else filteredFeatures.push('domain-setup');

  const updatedCfg: SiteConfigurationData = {
    ...cfg,
    features: filteredFeatures,
    company: {
      ...cfg.company,
      domainName: cleanDomain,
      domainExtension: ext,
      domainStatus: ext === '.own' ? 'already_have' : 'need_new',
    },
  };

  const oldBreakdown = calculatePriceBreakdown(
    cfg,
    getPricingTiers(),
    getDesignTemplates(),
    getFeaturesCatalog()
  );

  const breakdown = calculatePriceBreakdown(
    updatedCfg,
    getPricingTiers(),
    getDesignTemplates(),
    getFeaturesCatalog()
  );

  const now = new Date().toISOString();
  // Preserve any custom discount/override set by Admin while applying exact domain price difference
  const adminCustomDelta = row.amount - oldBreakdown.estimatedTotal;
  const nextAmount =
    row.payment_status === 'paid'
      ? row.amount
      : Math.max(1, breakdown.estimatedTotal + adminCustomDelta);

  db.prepare(
    `UPDATE orders SET config_snapshot_json = ?, amount = ?, updated_at = ? WHERE id = ?`
  ).run(JSON.stringify(updatedCfg), nextAmount, now, row.id);

  db.prepare(
    `UPDATE configurations SET data_json = ?, estimated_total = ?, updated_at = ? WHERE id = ?`
  ).run(JSON.stringify(updatedCfg), breakdown.estimatedTotal, now, row.configuration_id);

  const updated = getTrackingOrderByToken(req.params.token)!;
  const hasRev = Boolean(db.prepare(`SELECT id FROM client_reviews WHERE order_id = ?`).get(row.id));

  res.json({
    order: mapTrackingOrder(updated, hasRev),
    breakdown,
  });
});

publicRouter.post('/suivi/:token/checkout', async (req, res) => {
  try {
    const row = getTrackingOrderByToken(req.params.token);
    if (!row) {
      res.status(404).json({ error: 'Lien de suivi introuvable.' });
      return;
    }

    if (row.payment_status === 'paid') {
      res.status(400).json({ error: 'Votre commande est déjà réglée !' });
      return;
    }

    if (row.test_vote !== 'up') {
      res.status(400).json({
        error: 'Confirmez d’abord votre site de test avec un pouce vers le haut 👍 avant de procéder au paiement.',
      });
      return;
    }

    const cfg = JSON.parse(row.config_snapshot_json) as SiteConfigurationData;
    const ext = cfg.company.domainExtension || '.fr';
    const domainDisplay = cfg.company.domainName
      ? ext === '.own'
        ? cfg.company.domainName
        : `www.${cfg.company.domainName}${ext}`
      : row.project_name;

    const nowIso = new Date().toISOString();
    const orderSpecificUrl = (row.payment_link_url || '').trim();
    if (/^https?:\/\//i.test(orderSpecificUrl)) {
      db.prepare(`UPDATE orders SET payment_status = 'awaiting_payment', updated_at = ? WHERE id = ?`).run(
        nowIso,
        row.id
      );
      res.json({ checkoutUrl: orderSpecificUrl, mode: 'order_payment_link' });
      return;
    }

    const originHeader = req.headers.origin || `${req.protocol}://${req.get('host')}`;
    const baseUrl = process.env.PUBLIC_BASE_URL?.trim() || originHeader;
    const stripe = getStripeStatus();

    if (stripe.configured) {
      const session = await createStripeCheckoutSession({
        orderId: row.id,
        orderReference: row.reference,
        projectName: `${row.project_name} (${domainDisplay})`,
        amountEuros: row.amount,
        customerEmail: row.user_email,
        successUrl: `${baseUrl}/suivi/${row.access_token}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/suivi/${row.access_token}?payment=cancelled`,
      });

      db.prepare(
        `UPDATE orders SET stripe_session_id = ?, payment_status = 'awaiting_payment', updated_at = ? WHERE id = ?`
      ).run(session.id, nowIso, row.id);

      res.json({ checkoutUrl: session.url, sessionId: session.id, mode: 'stripe' });
      return;
    }

    if (isNowPaymentsConfigured()) {
      const invoice = await createNowPaymentsInvoice({
        orderReference: row.reference,
        projectName: `${row.project_name} (${domainDisplay})`,
        amountEuros: row.amount,
        successUrl: `${baseUrl}/suivi/${row.access_token}?payment=success`,
        cancelUrl: `${baseUrl}/suivi/${row.access_token}?payment=cancelled`,
      });

      db.prepare(`UPDATE orders SET payment_status = 'awaiting_payment', updated_at = ? WHERE id = ?`).run(
        nowIso,
        row.id
      );

      res.json({ checkoutUrl: invoice.url, sessionId: invoice.id, mode: 'nowpayments' });
      return;
    }

    const settings = getSiteSettings();
    const globalCardUrl = (settings.paymentCardCheckoutUrl || '').trim();
    if (/^https?:\/\//i.test(globalCardUrl)) {
      db.prepare(`UPDATE orders SET payment_status = 'awaiting_payment', updated_at = ? WHERE id = ?`).run(
        nowIso,
        row.id
      );
      res.json({ checkoutUrl: globalCardUrl, mode: 'global_card_link' });
      return;
    }

    res.status(409).json({
      code: 'STRIPE_NOT_CONFIGURED',
      error: 'Règlement en attente d’activation.',
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Impossible d’initialiser le paiement.',
    });
  }
});

// Client can add a precision / note while waiting for the test site
publicRouter.put('/suivi/:token/note', (req, res) => {
  const row = getTrackingOrderByToken(req.params.token);
  if (!row) {
    res.status(404).json({ error: 'Lien de suivi introuvable.' });
    return;
  }
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 1500) : '';
  const now = new Date().toISOString();
  db.prepare(`UPDATE orders SET delivery_notes = ?, updated_at = ? WHERE id = ?`).run(
    note,
    now,
    row.id
  );
  const updated = getTrackingOrderByToken(req.params.token)!;
  const hasRev = Boolean(db.prepare(`SELECT id FROM client_reviews WHERE order_id = ?`).get(row.id));
  res.json({ order: mapTrackingOrder(updated, hasRev) });
});

// Passwordless project recovery for clients who changed device or closed their tab
publicRouter.post(['/public/recover-suivi', '/recover-suivi'], (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const hint = typeof req.body?.hint === 'string' ? req.body.hint.trim().toLowerCase() : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Indiquez l’adresse e-mail utilisée lors de votre demande.' });
    return;
  }
  if (hint.length < 2) {
    res.status(400).json({
      error: 'Indiquez le nom de votre projet/entreprise, votre téléphone ou la référence CMD-...',
    });
    return;
  }

  const rows = db
    .prepare(
      `SELECT o.access_token, o.reference, o.project_name, o.config_snapshot_json, u.email as user_email, u.phone as user_phone
       FROM orders o
       JOIN users u ON u.id = o.user_id
       WHERE o.access_token != ''
       ORDER BY o.created_at DESC`
    )
    .all() as {
    access_token: string;
    reference: string;
    project_name: string;
    config_snapshot_json: string;
    user_email: string;
    user_phone: string;
  }[];

  const cleanDigits = (s: string) => s.replace(/\D/g, '');
  const hintDigits = cleanDigits(hint);

  const matched = rows.find((r) => {
    const cfg = JSON.parse(r.config_snapshot_json) as SiteConfigurationData;
    const orderEmail = (cfg.company.email || r.user_email || '').trim().toLowerCase();
    if (orderEmail !== email) return false;

    const refMatch = r.reference.toLowerCase() === hint;
    const projMatch =
      r.project_name.toLowerCase().includes(hint) ||
      (cfg.company.companyName || '').toLowerCase().includes(hint);
    const phoneDigits = cleanDigits(cfg.company.phone || r.user_phone || '');
    const phoneMatch = hintDigits.length >= 6 && phoneDigits.endsWith(hintDigits.slice(-6));

    return refMatch || projMatch || phoneMatch;
  });

  if (!matched) {
    res.status(404).json({
      error:
        'Aucune demande trouvée avec ces informations. Vérifiez l’e-mail et le nom de votre entreprise (ou référence CMD-...).',
    });
    return;
  }

  res.json({
    trackingUrl: `/suivi/${matched.access_token}`,
    reference: matched.reference,
    projectName: matched.project_name,
  });
});

