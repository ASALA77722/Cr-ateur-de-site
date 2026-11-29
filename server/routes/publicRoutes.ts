import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import {
  getDemoSiteBySlug,
  getDesignTemplates,
  getFaqItems,
  getFeaturesCatalog,
  getPricingTiers,
  getShowcaseProjects,
  getSiteSettings,
  isAdminInitialized,
} from '../db/database';
import { getStripeStatus } from '../services/stripeService';
import type { PublicCatalogPayload, UploadedDocument } from '../../shared/types';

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
  const publicSettings = {
    ...rawSettings,
    notificationWebhookUrl: undefined,
    notificationEmailTo: undefined,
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
