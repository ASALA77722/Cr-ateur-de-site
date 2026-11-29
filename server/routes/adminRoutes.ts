import { Router } from 'express';
import { requireAdmin } from '../auth';
import {
  db,
  getDesignTemplates,
  getFaqItems,
  getFeaturesCatalog,
  getPricingTiers,
  getShowcaseProjects,
  getSiteSettings,
  logUserActivity,
} from '../db/database';
import { getStripeStatus } from '../services/stripeService';
import { sendAdminNotification } from '../services/notificationService';
import type {
  DesignTemplate,
  FeatureCatalogItem,
  InternalNote,
  OrderRecord,
  PricingTier,
  QuoteRecord,
  SavedConfiguration,
  ShowcaseProject,
  SiteConfigurationData,
  SiteSettings,
  UserProfile,
} from '../../shared/types';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.get('/overview', (_req, res) => {
  const clientRows = db
    .prepare(
      `SELECT id, email, full_name, company_name, phone, role, created_at
       FROM users ORDER BY created_at DESC`
    )
    .all() as {
    id: number;
    email: string;
    full_name: string;
    company_name: string;
    phone: string;
    role: 'client' | 'admin';
    created_at: string;
  }[];

  const clients: UserProfile[] = clientRows.map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    companyName: u.company_name,
    phone: u.phone,
    role: u.role,
    createdAt: u.created_at,
  }));

  const configRows = db
    .prepare(
      `SELECT c.*, u.email as user_email, u.full_name as user_name
       FROM configurations c
       JOIN users u ON u.id = c.user_id
       ORDER BY c.updated_at DESC`
    )
    .all() as {
    id: number;
    user_id: number;
    user_email: string;
    user_name: string;
    name: string;
    status: 'draft' | 'quoted' | 'ordered';
    data_json: string;
    estimated_total: number;
    recommended_tier: string;
    created_at: string;
    updated_at: string;
  }[];

  const configurations: (SavedConfiguration & { userEmail: string; userName: string })[] =
    configRows.map((c) => ({
      id: c.id,
      userId: c.user_id,
      userEmail: c.user_email,
      userName: c.user_name,
      name: c.name,
      status: c.status,
      data: JSON.parse(c.data_json) as SiteConfigurationData,
      estimatedTotal: c.estimated_total,
      recommendedTier: c.recommended_tier,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    }));

  const quoteRows = db
    .prepare(
      `SELECT q.*, u.email as user_email, u.full_name as user_name
       FROM quotes q
       JOIN users u ON u.id = q.user_id
       ORDER BY q.created_at DESC`
    )
    .all() as {
    id: number;
    reference: string;
    user_id: number;
    user_email: string;
    user_name: string;
    configuration_id: number;
    project_name: string;
    config_snapshot_json: string;
    estimated_total: number;
    final_price: number | null;
    client_message: string;
    desired_deadline: string;
    admin_proposal_note: string;
    status: QuoteRecord['status'];
    created_at: string;
    updated_at: string;
  }[];

  const quotes: QuoteRecord[] = quoteRows.map((q) => ({
    id: q.id,
    reference: q.reference,
    userId: q.user_id,
    userEmail: q.user_email,
    userName: q.user_name,
    configurationId: q.configuration_id,
    projectName: q.project_name,
    configSnapshot: JSON.parse(q.config_snapshot_json) as SiteConfigurationData,
    estimatedTotal: q.estimated_total,
    finalPrice: q.final_price,
    clientMessage: q.client_message,
    desiredDeadline: q.desired_deadline,
    adminProposalNote: q.admin_proposal_note,
    status: q.status,
    createdAt: q.created_at,
    updatedAt: q.updated_at,
  }));

  const orderRows = db
    .prepare(
      `SELECT o.*, u.email as user_email, u.full_name as user_name
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    )
    .all() as {
    id: number;
    reference: string;
    user_id: number;
    user_email: string;
    user_name: string;
    quote_id: number;
    configuration_id: number;
    project_name: string;
    config_snapshot_json: string;
    amount: number;
    order_status: OrderRecord['orderStatus'];
    payment_status: OrderRecord['paymentStatus'];
    progress_percent: number;
    staging_url: string;
    delivery_notes: string;
    stripe_session_id: string | null;
    created_at: string;
    updated_at: string;
  }[];

  const orders: OrderRecord[] = orderRows.map((o) => ({
    id: o.id,
    reference: o.reference,
    userId: o.user_id,
    userEmail: o.user_email,
    userName: o.user_name,
    quoteId: o.quote_id,
    configurationId: o.configuration_id,
    projectName: o.project_name,
    configSnapshot: JSON.parse(o.config_snapshot_json) as SiteConfigurationData,
    amount: o.amount,
    orderStatus: o.order_status,
    paymentStatus: o.payment_status,
    progressPercent: o.progress_percent,
    stagingUrl: o.staging_url,
    deliveryNotes: o.delivery_notes,
    stripeSessionId: o.stripe_session_id,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
  }));

  const notes = db
    .prepare(
      `SELECT id, entity_type as entityType, entity_id as entityId, author_name as authorName, content, created_at as createdAt
       FROM internal_notes ORDER BY created_at DESC`
    )
    .all() as unknown as InternalNote[];

  res.json({
    clients,
    configurations,
    quotes,
    orders,
    notes,
    adminSettings: getSiteSettings(),
    resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
    stripeStatus: getStripeStatus(),
  });
});

adminRouter.put('/quotes/:id', (req, res) => {
  const quoteId = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM quotes WHERE id = ?`).get(quoteId) as
    | {
        id: number;
        reference: string;
        user_id: number;
        status: QuoteRecord['status'];
        final_price: number | null;
        admin_proposal_note: string;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Devis introuvable.' });
    return;
  }

  const allowedStatuses: QuoteRecord['status'][] = [
    'pending',
    'reviewing',
    'sent',
    'accepted',
    'declined',
  ];
  const status: QuoteRecord['status'] = allowedStatuses.includes(req.body?.status)
    ? req.body.status
    : existing.status;

  let finalPrice: number | null = existing.final_price;
  if (req.body?.finalPrice === null || req.body?.finalPrice === '') {
    finalPrice = null;
  } else if (req.body?.finalPrice !== undefined) {
    const parsed = Number(req.body.finalPrice);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      finalPrice = parsed;
    }
  }

  const adminProposalNote =
    typeof req.body?.adminProposalNote === 'string'
      ? req.body.adminProposalNote.trim()
      : existing.admin_proposal_note;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE quotes SET status = ?, final_price = ?, admin_proposal_note = ?, updated_at = ? WHERE id = ?`
  ).run(status, finalPrice, adminProposalNote, now, quoteId);

  logUserActivity(
    existing.user_id,
    'quote_reviewed',
    `Mise à jour de votre devis ${existing.reference}`,
    finalPrice !== null ? `Tarif chiffré : ${finalPrice} €` : `Statut mis à jour : ${status}`,
    existing.reference
  );

  res.json({ ok: true });
});

adminRouter.put('/orders/:id', (req, res) => {
  const orderId = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId) as
    | {
        id: number;
        reference: string;
        user_id: number;
        order_status: OrderRecord['orderStatus'];
        payment_status: OrderRecord['paymentStatus'];
        progress_percent: number;
        staging_url: string;
        delivery_notes: string;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Commande introuvable.' });
    return;
  }

  const allowedOrderStatuses: OrderRecord['orderStatus'][] = [
    'awaiting_kickoff',
    'discovery',
    'design',
    'development',
    'qa_testing',
    'completed',
    'cancelled',
  ];
  const allowedPaymentStatuses: OrderRecord['paymentStatus'][] = [
    'unconfigured_pending',
    'awaiting_payment',
    'paid',
    'refunded',
  ];

  const orderStatus: OrderRecord['orderStatus'] = allowedOrderStatuses.includes(req.body?.orderStatus)
    ? req.body.orderStatus
    : existing.order_status;

  const paymentStatus: OrderRecord['paymentStatus'] = allowedPaymentStatuses.includes(req.body?.paymentStatus)
    ? req.body.paymentStatus
    : existing.payment_status;

  const progressPercent =
    req.body?.progressPercent !== undefined
      ? Math.max(0, Math.min(100, Number(req.body.progressPercent)))
      : existing.progress_percent;

  const stagingUrl =
    typeof req.body?.stagingUrl === 'string' ? req.body.stagingUrl.trim() : existing.staging_url;

  const deliveryNotes =
    typeof req.body?.deliveryNotes === 'string'
      ? req.body.deliveryNotes.trim()
      : existing.delivery_notes;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE orders
     SET order_status = ?, payment_status = ?, progress_percent = ?, staging_url = ?, delivery_notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(orderStatus, paymentStatus, progressPercent, stagingUrl, deliveryNotes, now, orderId);

  logUserActivity(
    existing.user_id,
    'order_updated',
    `Avancement du projet ${existing.reference} (${progressPercent} %)`,
    deliveryNotes || `Étape actuelle : ${orderStatus}`,
    existing.reference
  );

  res.json({ ok: true });
});

adminRouter.post('/notes', (req, res) => {
  const entityType = req.body?.entityType;
  const entityId = Number(req.body?.entityId);
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

  if (!['quote', 'order', 'client'].includes(entityType) || !entityId || !content) {
    res.status(400).json({ error: 'Données de note interne invalides.' });
    return;
  }

  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO internal_notes (entity_type, entity_id, author_name, content, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(entityType, entityId, req.user!.fullName, content, now);

  res.status(201).json({
    note: {
      id: Number(result.lastInsertRowid),
      entityType,
      entityId,
      authorName: req.user!.fullName,
      content,
      createdAt: now,
    },
  });
});

adminRouter.delete('/notes/:id', (req, res) => {
  db.prepare(`DELETE FROM internal_notes WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

adminRouter.put('/settings', (req, res) => {
  const current = getSiteSettings();
  const nextSettings: SiteSettings = {
    brandName:
      typeof req.body?.brandName === 'string' && req.body.brandName.trim()
        ? req.body.brandName.trim()
        : current.brandName,
    brandTagline:
      typeof req.body?.brandTagline === 'string' ? req.body.brandTagline.trim() : current.brandTagline,
    heroMainTitle:
      typeof req.body?.heroMainTitle === 'string' && req.body.heroMainTitle.trim()
        ? req.body.heroMainTitle.trim()
        : current.heroMainTitle,
    heroSubtitle:
      typeof req.body?.heroSubtitle === 'string' ? req.body.heroSubtitle.trim() : current.heroSubtitle,
    heroBadge:
      typeof req.body?.heroBadge === 'string' ? req.body.heroBadge.trim() : current.heroBadge,
    contactEmail:
      typeof req.body?.contactEmail === 'string' ? req.body.contactEmail.trim() : current.contactEmail,
    contactPhone:
      typeof req.body?.contactPhone === 'string' ? req.body.contactPhone.trim() : current.contactPhone,
    contactAddress:
      typeof req.body?.contactAddress === 'string'
        ? req.body.contactAddress.trim()
        : current.contactAddress,
    currencySymbol:
      typeof req.body?.currencySymbol === 'string' && req.body.currencySymbol.trim()
        ? req.body.currencySymbol.trim()
        : current.currencySymbol,
    pricingDisclaimer:
      typeof req.body?.pricingDisclaimer === 'string'
        ? req.body.pricingDisclaimer.trim()
        : current.pricingDisclaimer,
    footerLegalNote:
      typeof req.body?.footerLegalNote === 'string'
        ? req.body.footerLegalNote.trim()
        : current.footerLegalNote,
    notificationWebhookUrl:
      typeof req.body?.notificationWebhookUrl === 'string'
        ? req.body.notificationWebhookUrl.trim()
        : current.notificationWebhookUrl || '',
    notificationEmailTo:
      typeof req.body?.notificationEmailTo === 'string'
        ? req.body.notificationEmailTo.trim()
        : current.notificationEmailTo || '',
  };

  db.prepare(`UPDATE site_settings SET data_json = ?, updated_at = ? WHERE id = 1`).run(
    JSON.stringify(nextSettings),
    new Date().toISOString()
  );

  res.json({ settings: nextSettings });
});

adminRouter.post('/notifications/test', async (req, res) => {
  const result = await sendAdminNotification({
    eventType: 'test',
    reference: 'TEST-0001',
    projectName: 'Test de connexion des alertes',
    clientName: req.user!.fullName,
    clientEmail: req.user!.email,
    clientPhone: req.user!.phone || '+33 6 00 00 00 00',
    amount: 490,
    summaryText: 'Si vous recevez ce message, vos alertes temps réel de devis et commandes fonctionnent parfaitement !',
  });
  res.json(result);
});

adminRouter.put('/pricing', (req, res) => {
  const tiers = req.body?.tiers as PricingTier[] | undefined;
  if (!Array.isArray(tiers) || tiers.length === 0) {
    res.status(400).json({ error: 'Liste des paliers tarifaires invalide.' });
    return;
  }

  const updateStmt = db.prepare(`UPDATE pricing_tiers SET data_json = ?, sort_order = ? WHERE slug = ?`);
  tiers.forEach((tier, idx) => {
    const cleanTier: PricingTier = {
      ...tier,
      basePrice: Math.max(0, Number(tier.basePrice || 0)),
      marketReferencePrice:
        tier.marketReferencePrice !== undefined
          ? Math.max(0, Number(tier.marketReferencePrice || 0))
          : undefined,
      includedPages: Math.max(1, Number(tier.includedPages || 1)),
      extraPagePrice: Math.max(0, Number(tier.extraPagePrice || 0)),
    };
    updateStmt.run(JSON.stringify(cleanTier), idx + 1, tier.slug);
  });

  res.json({ pricingTiers: getPricingTiers() });
});

adminRouter.put('/features/:slug', (req, res) => {
  const slug = req.params.slug;
  const existing = db.prepare(`SELECT * FROM features_catalog WHERE slug = ?`).get(slug) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Fonctionnalité introuvable.' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : String(existing.name);
  const category =
    typeof req.body?.category === 'string' ? req.body.category : String(existing.category);
  const description =
    typeof req.body?.description === 'string'
      ? req.body.description.trim()
      : String(existing.description);
  const price =
    req.body?.price !== undefined ? Math.max(0, Number(req.body.price)) : Number(existing.price);
  const includedInBase =
    req.body?.includedInBase !== undefined
      ? Boolean(req.body.includedInBase)
      : Boolean(existing.included_in_base);
  const enabled =
    req.body?.enabled !== undefined ? Boolean(req.body.enabled) : Boolean(existing.enabled);

  db.prepare(
    `UPDATE features_catalog
     SET name = ?, category = ?, description = ?, price = ?, included_in_base = ?, enabled = ?
     WHERE slug = ?`
  ).run(name, category, description, price, includedInBase ? 1 : 0, enabled ? 1 : 0, slug);

  res.json({ features: getFeaturesCatalog() });
});

adminRouter.post('/features', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const category = (req.body?.category || 'interaction') as FeatureCatalogItem['category'];
  const price = Math.max(0, Number(req.body?.price || 0));
  const includedInBase = Boolean(req.body?.includedInBase);

  if (name.length < 2) {
    res.status(400).json({ error: 'Veuillez indiquer le nom de la fonctionnalité.' });
    return;
  }

  const slug =
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + `-${Date.now().toString(36).slice(-4)}`;

  const maxSortRow = db.prepare(`SELECT MAX(sort_order) as m FROM features_catalog`).get() as {
    m: number | null;
  };
  const nextSort = (maxSortRow.m || 0) + 1;

  db.prepare(
    `INSERT INTO features_catalog (slug, name, category, description, price, included_in_base, enabled, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(slug, name, category, description, price, includedInBase ? 1 : 0, nextSort);

  res.status(201).json({ features: getFeaturesCatalog() });
});

adminRouter.delete('/features/:slug', (req, res) => {
  db.prepare(`DELETE FROM features_catalog WHERE slug = ?`).run(req.params.slug);
  res.json({ features: getFeaturesCatalog() });
});

adminRouter.put('/designs/:id', (req, res) => {
  const designId = req.params.id;
  const row = db.prepare(`SELECT data_json FROM design_templates WHERE id = ?`).get(designId) as
    | { data_json: string }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Modèle de design introuvable.' });
    return;
  }

  const current = JSON.parse(row.data_json) as DesignTemplate;
  const updated: DesignTemplate = {
    ...current,
    name: typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : current.name,
    tagline: typeof req.body?.tagline === 'string' ? req.body.tagline.trim() : current.tagline,
    description:
      typeof req.body?.description === 'string' ? req.body.description.trim() : current.description,
    priceModifier:
      req.body?.priceModifier !== undefined
        ? Math.max(0, Number(req.body.priceModifier))
        : current.priceModifier,
    enabled: req.body?.enabled !== undefined ? Boolean(req.body.enabled) : current.enabled,
    previewColors: req.body?.previewColors
      ? { ...current.previewColors, ...req.body.previewColors }
      : current.previewColors,
  };

  db.prepare(`UPDATE design_templates SET data_json = ? WHERE id = ?`).run(
    JSON.stringify(updated),
    designId
  );

  res.json({ designs: getDesignTemplates() });
});

adminRouter.post('/faqs', (req, res) => {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';
  if (!question || !answer) {
    res.status(400).json({ error: 'Question et réponse requises.' });
    return;
  }
  const maxRow = db.prepare(`SELECT MAX(sort_order) as m FROM faq_items`).get() as { m: number | null };
  db.prepare(`INSERT INTO faq_items (question, answer, sort_order) VALUES (?, ?, ?)`).run(
    question,
    answer,
    (maxRow.m || 0) + 1
  );
  res.status(201).json({ faqs: getFaqItems() });
});

adminRouter.put('/faqs/:id', (req, res) => {
  const id = Number(req.params.id);
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';
  if (!question || !answer) {
    res.status(400).json({ error: 'Question et réponse requises.' });
    return;
  }
  db.prepare(`UPDATE faq_items SET question = ?, answer = ? WHERE id = ?`).run(question, answer, id);
  res.json({ faqs: getFaqItems() });
});

adminRouter.delete('/faqs/:id', (req, res) => {
  db.prepare(`DELETE FROM faq_items WHERE id = ?`).run(Number(req.params.id));
  res.json({ faqs: getFaqItems() });
});

adminRouter.post('/showcase', (req, res) => {
  const body = req.body as Partial<ShowcaseProject>;
  if (!body?.title?.trim()) {
    res.status(400).json({ error: 'Titre de la réalisation requis.' });
    return;
  }
  const maxRow = db.prepare(`SELECT MAX(sort_order) as m FROM showcase_projects`).get() as {
    m: number | null;
  };
  const nextSort = (maxRow.m || 0) + 1;
  const item: ShowcaseProject = {
    id: 0,
    title: body.title.trim(),
    clientSector: body.clientSector?.trim() || 'Secteur professionnel',
    summary: body.summary?.trim() || '',
    siteType: body.siteType || 'vitrine',
    designStyle: body.designStyle || 'moderne',
    accentColor: body.accentColor || '#6366F1',
    bgColor: body.bgColor || '#0B0F19',
    metrics: body.metrics?.trim() || 'Architecture sur mesure',
    featuresUsed: Array.isArray(body.featuresUsed) ? body.featuresUsed : ['contact-form'],
  };
  db.prepare(`INSERT INTO showcase_projects (data_json, sort_order) VALUES (?, ?)`).run(
    JSON.stringify(item),
    nextSort
  );
  res.status(201).json({ showcase: getShowcaseProjects() });
});

adminRouter.delete('/showcase/:id', (req, res) => {
  db.prepare(`DELETE FROM showcase_projects WHERE id = ?`).run(Number(req.params.id));
  res.json({ showcase: getShowcaseProjects() });
});
