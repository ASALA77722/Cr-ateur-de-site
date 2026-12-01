import crypto from 'node:crypto';
import { Router } from 'express';
import { requireAuth } from '../auth';
import {
  db,
  getDesignTemplates,
  getFeaturesCatalog,
  getPricingTiers,
  getSiteSettings,
  logUserActivity,
} from '../db/database';
import {
  createStripeCheckoutSession,
  fetchStripeSessionPaymentStatus,
  getStripeStatus,
} from '../services/stripeService';
import {
  createNowPaymentsInvoice,
  isNowPaymentsConfigured,
} from '../services/nowpaymentsService';
import {
  triggerOrderNotification,
  triggerQuoteNotification,
} from '../services/notificationService';
import { calculatePriceBreakdown } from '../../shared/pricing';
import type {
  ActivityHistoryItem,
  CrmContact,
  CrmContactStatus,
  ProjectTask,
  OrderRecord,
  QuoteRecord,
  SavedConfiguration,
  SiteConfigurationData,
  UploadedDocument,
} from '../../shared/types';

export const clientRouter = Router();

function formatReference(prefix: 'DEV' | 'CMD', id: number): string {
  const year = new Date().getUTCFullYear();
  return `${prefix}-${year}-${String(id).padStart(4, '0')}`;
}

function mapConfigRow(row: {
  id: number;
  user_id: number;
  name: string;
  status: 'draft' | 'quoted' | 'ordered';
  data_json: string;
  estimated_total: number;
  recommended_tier: string;
  created_at: string;
  updated_at: string;
}): SavedConfiguration {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    status: row.status,
    data: JSON.parse(row.data_json) as SiteConfigurationData,
    estimatedTotal: row.estimated_total,
    recommendedTier: row.recommended_tier,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapQuoteRow(row: {
  id: number;
  reference: string;
  user_id: number;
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
}): QuoteRecord {
  return {
    id: row.id,
    reference: row.reference,
    userId: row.user_id,
    configurationId: row.configuration_id,
    projectName: row.project_name,
    configSnapshot: JSON.parse(row.config_snapshot_json) as SiteConfigurationData,
    estimatedTotal: row.estimated_total,
    finalPrice: row.final_price,
    clientMessage: row.client_message,
    desiredDeadline: row.desired_deadline,
    adminProposalNote: row.admin_proposal_note,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOrderRow(row: {
  id: number;
  reference: string;
  access_token?: string;
  user_id: number;
  quote_id: number;
  configuration_id: number;
  project_name: string;
  config_snapshot_json: string;
  amount: number;
  order_status: OrderRecord['orderStatus'];
  payment_status: OrderRecord['paymentStatus'];
  progress_percent: number;
  staging_url: string;
  live_url?: string;
  test_vote?: 'none' | 'up' | 'down';
  client_feedback?: string;
  client_feedback_at?: string | null;
  delivery_notes: string;
  payment_link_url?: string;
  stripe_session_id: string | null;
  created_at: string;
  updated_at: string;
}): OrderRecord {
  return {
    id: row.id,
    reference: row.reference,
    accessToken: row.access_token || '',
    userId: row.user_id,
    quoteId: row.quote_id,
    configurationId: row.configuration_id,
    projectName: row.project_name,
    configSnapshot: JSON.parse(row.config_snapshot_json) as SiteConfigurationData,
    amount: row.amount,
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    progressPercent: row.progress_percent,
    stagingUrl: row.staging_url,
    liveUrl: row.live_url || '',
    testVote: row.test_vote || 'none',
    clientFeedback: row.client_feedback || '',
    clientFeedbackAt: row.client_feedback_at || null,
    deliveryNotes: row.delivery_notes,
    paymentLinkUrl: row.payment_link_url || '',
    stripeSessionId: row.stripe_session_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

clientRouter.get('/privacy/export', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const user = db.prepare(`SELECT email, full_name AS fullName, company_name AS companyName, phone, created_at AS createdAt FROM users WHERE id = ?`).get(userId);
  const configurations = db.prepare(`SELECT id, name, status, data_json, estimated_total AS estimatedTotal, recommended_tier AS recommendedTier, created_at AS createdAt, updated_at AS updatedAt FROM configurations WHERE user_id = ? ORDER BY created_at`).all(userId) as unknown as Array<Record<string, unknown> & { data_json: string }>;
  const quotes = db.prepare(`SELECT reference, project_name AS projectName, config_snapshot_json, estimated_total AS estimatedTotal, final_price AS finalPrice, client_message AS clientMessage, desired_deadline AS desiredDeadline, admin_proposal_note AS proposalNote, status, created_at AS createdAt, updated_at AS updatedAt FROM quotes WHERE user_id = ? ORDER BY created_at`).all(userId) as unknown as Array<Record<string, unknown> & { config_snapshot_json: string }>;
  const orders = db.prepare(`SELECT reference, project_name AS projectName, config_snapshot_json, amount, order_status AS status, payment_status AS paymentStatus, progress_percent AS progressPercent, staging_url AS stagingUrl, delivery_notes AS deliveryNotes, created_at AS createdAt, updated_at AS updatedAt FROM orders WHERE user_id = ? ORDER BY created_at`).all(userId) as unknown as Array<Record<string, unknown> & { config_snapshot_json: string }>;
  const contacts = db.prepare(`SELECT name, company, email, phone, status, lead_source AS leadSource, next_follow_up AS nextFollowUp, notes, created_at AS createdAt, updated_at AS updatedAt FROM crm_contacts WHERE user_id = ? ORDER BY created_at`).all(userId);
  const activity = db.prepare(`SELECT action_type AS action, title, details, entity_ref AS reference, created_at AS createdAt FROM activity_logs WHERE user_id = ? ORDER BY created_at`).all(userId);
  const data = {
    format: 'Atelier Vecteur — export des données personnelles',
    exportedAt: new Date().toISOString(),
    account: user,
    configurations: configurations.map(({ data_json, ...row }) => ({ ...row, data: JSON.parse(data_json) })),
    quotes: quotes.map(({ config_snapshot_json, ...row }) => ({ ...row, configurationSnapshot: JSON.parse(config_snapshot_json) })),
    orders: orders.map(({ config_snapshot_json, ...row }) => ({ ...row, configurationSnapshot: JSON.parse(config_snapshot_json) })),
    crmContacts: contacts,
    activityHistory: activity,
    note: 'Cet export couvre les données applicatives présentes dans le compte. Les binaires des fichiers téléversés ne sont pas inclus; leurs métadonnées et références présentes dans les configurations peuvent apparaître.',
  };
  logUserActivity(userId, 'personal_data_exported', 'Export de mes données personnelles', 'Export JSON du compte demandé.');
  res.setHeader('Content-Disposition', `attachment; filename="atelier-vecteur-donnees-${new Date().toISOString().slice(0, 10)}.json"`);
  res.setHeader('Cache-Control', 'no-store');
  res.json(data);
});

clientRouter.post('/consultation-requests', requireAuth, (req, res) => {
  if (req.user!.role !== 'client') { res.status(403).json({ error: 'Cette demande est réservée aux comptes client.' }); return; }
  const requestedAt = typeof req.body?.requestedAt === 'string' ? req.body.requestedAt : '';
  const date = new Date(requestedAt);
  if (!requestedAt || Number.isNaN(date.getTime()) || date.getTime() < Date.now() + 60 * 60 * 1000 || date.getTime() > Date.now() + 60 * 24 * 60 * 60 * 1000) {
    res.status(400).json({ error: 'Choisissez une date dans au moins une heure et dans les 60 prochains jours.' }); return;
  }
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (message.length > 1000) { res.status(400).json({ error: 'Le message ne peut dépasser 1 000 caractères.' }); return; }
  const now = new Date().toISOString();
  const created = db.prepare(`INSERT INTO consultation_requests(user_id, requested_at, message, created_at, updated_at) VALUES(?, ?, ?, ?, ?)`).run(req.user!.id, date.toISOString(), message, now, now);
  logUserActivity(req.user!.id, 'consultation_requested', 'Demande de rendez-vous envoyée', date.toISOString());
  res.status(201).json({ request: { id: Number(created.lastInsertRowid), requestedAt: date.toISOString(), message, status: 'pending', adminNote: '', createdAt: now } });
});

clientRouter.get('/dashboard', requireAuth, async (req, res) => {
  const userId = req.user!.id;

  const pendingStripeOrders = db
    .prepare(
      `SELECT id, stripe_session_id FROM orders WHERE user_id = ? AND payment_status != 'paid' AND stripe_session_id IS NOT NULL`
    )
    .all(userId) as { id: number; stripe_session_id: string }[];

  for (const pending of pendingStripeOrders) {
    const check = await fetchStripeSessionPaymentStatus(pending.stripe_session_id).catch(() => ({
      paid: false,
    }));
    if (check.paid) {
      db.prepare(
        `UPDATE orders SET payment_status = 'paid', order_status = 'development', progress_percent = 80, updated_at = ? WHERE id = ?`
      ).run(new Date().toISOString(), pending.id);
    }
  }

  const configRows = db
    .prepare(`SELECT * FROM configurations WHERE user_id = ? ORDER BY updated_at DESC`)
    .all(userId) as Parameters<typeof mapConfigRow>[0][];

  const quoteRows = db
    .prepare(`SELECT * FROM quotes WHERE user_id = ? ORDER BY created_at DESC`)
    .all(userId) as Parameters<typeof mapQuoteRow>[0][];

  const orderRows = db
    .prepare(`SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC`)
    .all(userId) as Parameters<typeof mapOrderRow>[0][];

  const history = db
    .prepare(
      `SELECT id, user_id as userId, action_type as actionType, title, details, entity_ref as entityRef, created_at as createdAt
       FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 60`
    )
    .all(userId) as unknown as ActivityHistoryItem[];

  const visibleTaskRows = db.prepare(`SELECT t.id, t.order_id, o.reference AS orderReference, o.project_name AS projectName,
      u.full_name AS clientName, t.title, t.description, t.status, t.due_date, t.visible_to_client, t.created_at, t.updated_at
    FROM project_tasks t JOIN orders o ON o.id = t.order_id JOIN users u ON u.id = o.user_id
    WHERE o.user_id = ? AND t.visible_to_client = 1
    ORDER BY CASE WHEN t.due_date = '' THEN 1 ELSE 0 END, t.due_date ASC, t.created_at DESC`).all(userId) as unknown as Array<{
      id:number; order_id:number; orderReference:string; projectName:string; clientName:string; title:string; description:string;
      status:ProjectTask['status']; due_date:string; visible_to_client:number; created_at:string; updated_at:string;
    }>;
  const projectTasks: ProjectTask[] = visibleTaskRows.map(task => ({ id:task.id, orderId:task.order_id, orderReference:task.orderReference,
    projectName:task.projectName, clientName:task.clientName, title:task.title, description:task.description,
    status:task.status, dueDate:task.due_date, visibleToClient:Boolean(task.visible_to_client), createdAt:task.created_at, updatedAt:task.updated_at }));

  const consultationRequests = db.prepare(`SELECT id, requested_at AS requestedAt, message, status, admin_note AS adminNote, created_at AS createdAt FROM consultation_requests WHERE user_id = ? ORDER BY requested_at DESC`).all(userId);

  res.json({
    configurations: configRows.map(mapConfigRow),
    quotes: quoteRows.map(mapQuoteRow),
    orders: orderRows.map(mapOrderRow),
    history,
    projectTasks,
    consultationRequests,
  });
});

type CrmContactRow = {
  id: number; user_id: number; name: string; company: string; email: string;
  phone: string; status: CrmContactStatus; lead_source: string; next_follow_up: string;
  notes: string; created_at: string; updated_at: string;
};

function mapCrmContact(row: CrmContactRow): CrmContact {
  return {
    id: row.id, userId: row.user_id, name: row.name, company: row.company,
    email: row.email, phone: row.phone, status: row.status, leadSource: row.lead_source,
    nextFollowUp: row.next_follow_up, notes: row.notes,
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

function parseCrmContact(body: Record<string, unknown>): Omit<CrmContact, 'id' | 'userId' | 'createdAt' | 'updatedAt'> {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const company = typeof body.company === 'string' ? body.company.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  const leadSource = typeof body.leadSource === 'string' ? body.leadSource.trim() : '';
  const nextFollowUp = typeof body.nextFollowUp === 'string' ? body.nextFollowUp.trim() : '';
  const status = body.status;
  if (name.length < 2 || name.length > 120) throw new Error('Le nom doit contenir entre 2 et 120 caractères.');
  if (company.length > 160 || email.length > 254 || phone.length > 40 || notes.length > 4000 || leadSource.length > 100) {
    throw new Error('Un champ dépasse la longueur maximale autorisée.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Adresse e-mail invalide.');
  if (nextFollowUp) {
    const parsedFollowUp = new Date(`${nextFollowUp}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextFollowUp) || Number.isNaN(parsedFollowUp.getTime()) || parsedFollowUp.toISOString().slice(0, 10) !== nextFollowUp) {
      throw new Error('Date de suivi invalide.');
    }
  }
  if (status !== 'prospect' && status !== 'client' && status !== 'inactive') throw new Error('Statut de contact invalide.');
  return { name, company, email, phone, notes, status, leadSource, nextFollowUp };
}

clientRouter.get('/crm/contacts', requireAuth, (req, res) => {
  const rows = db.prepare(`SELECT * FROM crm_contacts WHERE user_id = ? ORDER BY CASE WHEN next_follow_up = '' THEN 1 ELSE 0 END, next_follow_up ASC, updated_at DESC, id DESC`)
    .all(req.user!.id) as CrmContactRow[];
  res.json({ contacts: rows.map(mapCrmContact) });
});

clientRouter.post('/crm/contacts', requireAuth, (req, res) => {
  let contact: ReturnType<typeof parseCrmContact>;
  try { contact = parseCrmContact(req.body || {}); }
  catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : 'Contact invalide.' }); return; }
  const now = new Date().toISOString();
  const result = db.prepare(`INSERT INTO crm_contacts (user_id, name, company, email, phone, status, lead_source, next_follow_up, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(req.user!.id, contact.name, contact.company, contact.email, contact.phone, contact.status, contact.leadSource, contact.nextFollowUp, contact.notes, now, now);
  logUserActivity(req.user!.id, 'crm_contact_created', `Contact ajouté : ${contact.name}`, contact.company);
  const row = db.prepare(`SELECT * FROM crm_contacts WHERE id = ? AND user_id = ?`).get(Number(result.lastInsertRowid), req.user!.id) as CrmContactRow;
  res.status(201).json({ contact: mapCrmContact(row) });
});

clientRouter.put('/crm/contacts/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ error: 'Identifiant invalide.' }); return; }
  const existing = db.prepare(`SELECT id FROM crm_contacts WHERE id = ? AND user_id = ?`).get(id, req.user!.id);
  if (!existing) { res.status(404).json({ error: 'Contact introuvable.' }); return; }
  let contact: ReturnType<typeof parseCrmContact>;
  try { contact = parseCrmContact(req.body || {}); }
  catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : 'Contact invalide.' }); return; }
  const now = new Date().toISOString();
  db.prepare(`UPDATE crm_contacts SET name = ?, company = ?, email = ?, phone = ?, status = ?, lead_source = ?, next_follow_up = ?, notes = ?, updated_at = ? WHERE id = ? AND user_id = ?`)
    .run(contact.name, contact.company, contact.email, contact.phone, contact.status, contact.leadSource, contact.nextFollowUp, contact.notes, now, id, req.user!.id);
  logUserActivity(req.user!.id, 'crm_contact_updated', `Contact modifié : ${contact.name}`, contact.company);
  const row = db.prepare(`SELECT * FROM crm_contacts WHERE id = ? AND user_id = ?`).get(id, req.user!.id) as CrmContactRow;
  res.json({ contact: mapCrmContact(row) });
});

clientRouter.delete('/crm/contacts/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ error: 'Identifiant invalide.' }); return; }
  const result = db.prepare(`DELETE FROM crm_contacts WHERE id = ? AND user_id = ?`).run(id, req.user!.id);
  if (Number(result.changes) === 0) { res.status(404).json({ error: 'Contact introuvable.' }); return; }
  logUserActivity(req.user!.id, 'crm_contact_deleted', 'Contact supprimé', `ID ${id}`);
  res.json({ ok: true });
});

clientRouter.get('/configurations/:id', requireAuth, (req, res) => {
  const configId = Number(req.params.id);
  const row = db
    .prepare(`SELECT * FROM configurations WHERE id = ? AND user_id = ?`)
    .get(configId, req.user!.id) as Parameters<typeof mapConfigRow>[0] | undefined;

  if (!row) {
    res.status(404).json({ error: 'Configuration introuvable.' });
    return;
  }

  res.json({ configuration: mapConfigRow(row) });
});

clientRouter.post('/configurations', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const data = req.body?.data as SiteConfigurationData | undefined;
  if (!data || !data.siteType || !data.designStyle || !Array.isArray(data.pages)) {
    res.status(400).json({ error: 'Données de configuration incomplètes.' });
    return;
  }

  const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const projectName =
    rawName ||
    data.company?.companyName?.trim() ||
    `Projet ${data.siteType} — ${new Date().toLocaleDateString('fr-FR')}`;

  const breakdown = calculatePriceBreakdown(
    data,
    getPricingTiers(),
    getDesignTemplates(),
    getFeaturesCatalog()
  );

  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO configurations (user_id, name, status, data_json, estimated_total, recommended_tier, created_at, updated_at)
       VALUES (?, ?, 'draft', ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      projectName,
      JSON.stringify(data),
      breakdown.estimatedTotal,
      breakdown.recommendedTier.slug,
      now,
      now
    );

  const configId = Number(result.lastInsertRowid);
  logUserActivity(
    userId,
    'config_saved',
    `Configuration sauvegardée : ${projectName}`,
    `Estimation : ${breakdown.estimatedTotal} € (${breakdown.recommendedTier.name})`,
    `CFG-${configId}`
  );

  const saved = db.prepare(`SELECT * FROM configurations WHERE id = ?`).get(configId) as Parameters<
    typeof mapConfigRow
  >[0];
  res.status(201).json({ configuration: mapConfigRow(saved) });
});

clientRouter.put('/configurations/:id', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const configId = Number(req.params.id);

  const existing = db
    .prepare(`SELECT * FROM configurations WHERE id = ? AND user_id = ?`)
    .get(configId, userId) as Parameters<typeof mapConfigRow>[0] | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Configuration introuvable.' });
    return;
  }

  if (existing.status === 'ordered') {
    res.status(409).json({
      error:
        'Cette configuration a déjà fait l’objet d’une commande validée. Dupliquez-la pour créer une variante.',
    });
    return;
  }

  const data = req.body?.data as SiteConfigurationData | undefined;
  if (!data || !data.siteType || !data.designStyle || !Array.isArray(data.pages)) {
    res.status(400).json({ error: 'Données de configuration invalides.' });
    return;
  }

  const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const projectName = rawName || data.company?.companyName?.trim() || existing.name;

  const breakdown = calculatePriceBreakdown(
    data,
    getPricingTiers(),
    getDesignTemplates(),
    getFeaturesCatalog()
  );

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE configurations
     SET name = ?, data_json = ?, estimated_total = ?, recommended_tier = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    projectName,
    JSON.stringify(data),
    breakdown.estimatedTotal,
    breakdown.recommendedTier.slug,
    now,
    configId,
    userId
  );

  // Also synchronize any non-accepted quote tied to this configuration so the agency sees the latest adjustments
  db.prepare(
    `UPDATE quotes
     SET project_name = ?, config_snapshot_json = ?, estimated_total = ?, updated_at = ?
     WHERE configuration_id = ? AND user_id = ? AND status IN ('pending', 'reviewing', 'sent')`
  ).run(projectName, JSON.stringify(data), breakdown.estimatedTotal, now, configId, userId);

  logUserActivity(
    userId,
    'config_updated',
    `Configuration modifiée : ${projectName}`,
    `Nouvelle estimation : ${breakdown.estimatedTotal} €`,
    `CFG-${configId}`
  );

  const updated = db.prepare(`SELECT * FROM configurations WHERE id = ?`).get(configId) as Parameters<
    typeof mapConfigRow
  >[0];
  res.json({ configuration: mapConfigRow(updated) });
});

clientRouter.delete('/configurations/:id', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const configId = Number(req.params.id);

  const existing = db
    .prepare(`SELECT * FROM configurations WHERE id = ? AND user_id = ?`)
    .get(configId, userId) as Parameters<typeof mapConfigRow>[0] | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Configuration introuvable.' });
    return;
  }
  if (existing.status === 'ordered') {
    res.status(409).json({ error: 'Impossible de supprimer une configuration liée à une commande en cours.' });
    return;
  }

  db.prepare(`DELETE FROM configurations WHERE id = ? AND user_id = ?`).run(configId, userId);
  logUserActivity(userId, 'config_deleted', `Configuration supprimée : ${existing.name}`);
  res.json({ ok: true });
});

clientRouter.post('/quotes', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const data = req.body?.data as SiteConfigurationData | undefined;
  const configurationIdInput = req.body?.configurationId ? Number(req.body.configurationId) : null;
  const clientMessage = typeof req.body?.clientMessage === 'string' ? req.body.clientMessage.trim() : '';
  const desiredDeadline = typeof req.body?.desiredDeadline === 'string' ? req.body.desiredDeadline.trim() : '';

  if (!data || !data.siteType || !data.designStyle || !Array.isArray(data.pages)) {
    res.status(400).json({ error: 'Configuration invalide pour la demande de devis.' });
    return;
  }

  const projectName =
    (typeof req.body?.projectName === 'string' ? req.body.projectName.trim() : '') ||
    data.company?.companyName?.trim() ||
    `Site ${data.siteType}`;

  const breakdown = calculatePriceBreakdown(
    data,
    getPricingTiers(),
    getDesignTemplates(),
    getFeaturesCatalog()
  );

  const now = new Date().toISOString();
  let configId = configurationIdInput;

  if (configId) {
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
        JSON.stringify(data),
        breakdown.estimatedTotal,
        breakdown.recommendedTier.slug,
        now,
        configId
      );
    } else {
      configId = null;
    }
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
        JSON.stringify(data),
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
      JSON.stringify(data),
      breakdown.estimatedTotal,
      clientMessage,
      desiredDeadline,
      now,
      now
    );

  const quoteId = Number(quoteInsert.lastInsertRowid);
  const reference = formatReference('DEV', quoteId);
  db.prepare(`UPDATE quotes SET reference = ? WHERE id = ?`).run(reference, quoteId);

  logUserActivity(
    userId,
    'quote_requested',
    `Demande de devis envoyée (${reference})`,
    `Projet "${projectName}" — Estimation : ${breakdown.estimatedTotal} €`,
    reference
  );

  const createdQuote = db.prepare(`SELECT * FROM quotes WHERE id = ?`).get(quoteId) as Parameters<
    typeof mapQuoteRow
  >[0];
  const mappedQuote = mapQuoteRow(createdQuote);

  triggerQuoteNotification(
    mappedQuote,
    req.user!.fullName,
    req.user!.email,
    req.user!.phone
  );

  res.status(201).json({
    quote: mappedQuote,
    configurationId: configId,
  });
});

clientRouter.post('/quotes/:id/accept', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const quoteId = Number(req.params.id);

  const quoteRow = db
    .prepare(`SELECT * FROM quotes WHERE id = ? AND user_id = ?`)
    .get(quoteId, userId) as Parameters<typeof mapQuoteRow>[0] | undefined;

  if (!quoteRow) {
    res.status(404).json({ error: 'Devis introuvable.' });
    return;
  }

  if (quoteRow.status === 'declined') {
    res.status(400).json({ error: 'Ce devis a été refusé et ne peut pas être validé.' });
    return;
  }

  // Check if order already exists for this quote
  const existingOrder = db
    .prepare(`SELECT * FROM orders WHERE quote_id = ? AND user_id = ?`)
    .get(quoteId, userId) as Parameters<typeof mapOrderRow>[0] | undefined;

  if (existingOrder) {
    res.json({ order: mapOrderRow(existingOrder) });
    return;
  }

  const now = new Date().toISOString();
  const amount =
    quoteRow.final_price !== null && quoteRow.final_price !== undefined
      ? Number(quoteRow.final_price)
      : Number(quoteRow.estimated_total);

  const stripe = getStripeStatus();
  const initialPaymentStatus: OrderRecord['paymentStatus'] = stripe.configured
    ? 'awaiting_payment'
    : 'unconfigured_pending';

  db.prepare(`UPDATE quotes SET status = 'accepted', updated_at = ? WHERE id = ?`).run(now, quoteId);
  db.prepare(`UPDATE configurations SET status = 'ordered', updated_at = ? WHERE id = ?`).run(
    now,
    quoteRow.configuration_id
  );

  const tempOrderRef = `ORDTMP-${Date.now()}`;
  const accessToken = crypto.randomBytes(18).toString('hex');
  const orderInsert = db
    .prepare(
      `INSERT INTO orders (
         reference, access_token, user_id, quote_id, configuration_id, project_name, config_snapshot_json,
         amount, order_status, payment_status, progress_percent, staging_url, delivery_notes, stripe_session_id, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_kickoff', ?, 15, '', '', NULL, ?, ?)`
    )
    .run(
      tempOrderRef,
      accessToken,
      userId,
      quoteId,
      quoteRow.configuration_id,
      quoteRow.project_name,
      quoteRow.config_snapshot_json,
      amount,
      initialPaymentStatus,
      now,
      now
    );

  const orderId = Number(orderInsert.lastInsertRowid);
  const orderReference = formatReference('CMD', orderId);
  db.prepare(`UPDATE orders SET reference = ? WHERE id = ?`).run(orderReference, orderId);

  logUserActivity(
    userId,
    'quote_accepted',
    `Devis ${quoteRow.reference} validé — Commande ${orderReference} créée`,
    `Montant retenu : ${amount} €`,
    orderReference
  );

  const createdOrder = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId) as Parameters<
    typeof mapOrderRow
  >[0];
  const mappedOrder = mapOrderRow(createdOrder);

  triggerOrderNotification(
    mappedOrder,
    req.user!.fullName,
    req.user!.email,
    req.user!.phone
  );

  res.status(201).json({ order: mappedOrder });
});

clientRouter.post('/orders/:id/documents', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const orderId = Number(req.params.id);
  const newDocs = req.body?.documents as UploadedDocument[] | undefined;

  if (!Array.isArray(newDocs) || newDocs.length === 0) {
    res.status(400).json({ error: 'Aucun document fourni.' });
    return;
  }

  const orderRow = db
    .prepare(`SELECT * FROM orders WHERE id = ? AND user_id = ?`)
    .get(orderId, userId) as Parameters<typeof mapOrderRow>[0] | undefined;

  if (!orderRow) {
    res.status(404).json({ error: 'Commande introuvable.' });
    return;
  }

  const snapshot = JSON.parse(orderRow.config_snapshot_json) as SiteConfigurationData;
  snapshot.company.documents = [...(snapshot.company.documents || []), ...newDocs];

  const now = new Date().toISOString();
  db.prepare(`UPDATE orders SET config_snapshot_json = ?, updated_at = ? WHERE id = ?`).run(
    JSON.stringify(snapshot),
    now,
    orderId
  );

  logUserActivity(
    userId,
    'document_added',
    `${newDocs.length} document(s) ajouté(s) au projet ${orderRow.reference}`,
    newDocs.map((d) => d.originalName).join(', '),
    orderRow.reference
  );

  const updated = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId) as Parameters<
    typeof mapOrderRow
  >[0];
  res.json({ order: mapOrderRow(updated) });
});

clientRouter.post('/orders/:id/checkout', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const orderId = Number(req.params.id);

    const orderRow = db
      .prepare(`SELECT * FROM orders WHERE id = ? AND user_id = ?`)
      .get(orderId, userId) as Parameters<typeof mapOrderRow>[0] | undefined;

    if (!orderRow) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }

    if (orderRow.payment_status === 'paid') {
      res.status(400).json({ error: 'Cette commande a déjà été réglée.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const orderSpecificUrl = (orderRow.payment_link_url || '').trim();
    if (/^https?:\/\//i.test(orderSpecificUrl)) {
      db.prepare(
        `UPDATE orders SET payment_status = 'awaiting_payment', updated_at = ? WHERE id = ?`
      ).run(nowIso, orderRow.id);
      res.json({ checkoutUrl: orderSpecificUrl, mode: 'order_payment_link' });
      return;
    }

    const stripe = getStripeStatus();
    if (stripe.configured) {
      const originHeader = req.headers.origin || `${req.protocol}://${req.get('host')}`;
      const baseUrl = process.env.PUBLIC_BASE_URL?.trim() || originHeader;

      const session = await createStripeCheckoutSession({
        orderId: orderRow.id,
        orderReference: orderRow.reference,
        projectName: orderRow.project_name,
        amountEuros: orderRow.amount,
        customerEmail: req.user!.email,
        successUrl: `${baseUrl}/espace-client?tab=orders&payment=success&order=${orderRow.reference}&session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/espace-client?tab=orders&payment=cancelled&order=${orderRow.reference}`,
      });

      db.prepare(
        `UPDATE orders SET stripe_session_id = ?, payment_status = 'awaiting_payment', updated_at = ? WHERE id = ?`
      ).run(session.id, nowIso, orderRow.id);

      res.json({ checkoutUrl: session.url, sessionId: session.id, mode: 'stripe' });
      return;
    }

    if (isNowPaymentsConfigured()) {
      const originHeader = req.headers.origin || `${req.protocol}://${req.get('host')}`;
      const baseUrl = process.env.PUBLIC_BASE_URL?.trim() || originHeader;

      const invoice = await createNowPaymentsInvoice({
        orderReference: orderRow.reference,
        projectName: orderRow.project_name,
        amountEuros: orderRow.amount,
        successUrl: `${baseUrl}/espace-client?tab=orders&payment=success&order=${orderRow.reference}`,
        cancelUrl: `${baseUrl}/espace-client?tab=orders&payment=cancelled&order=${orderRow.reference}`,
      });

      db.prepare(
        `UPDATE orders SET payment_status = 'awaiting_payment', updated_at = ? WHERE id = ?`
      ).run(nowIso, orderRow.id);

      res.json({ checkoutUrl: invoice.url, sessionId: invoice.id, mode: 'nowpayments' });
      return;
    }

    const settings = getSiteSettings();
    const globalCardUrl = (settings.paymentCardCheckoutUrl || '').trim();
    if (/^https?:\/\//i.test(globalCardUrl)) {
      db.prepare(
        `UPDATE orders SET payment_status = 'awaiting_payment', updated_at = ? WHERE id = ?`
      ).run(nowIso, orderRow.id);
      res.json({ checkoutUrl: globalCardUrl, mode: 'global_card_link' });
      return;
    }

    res.status(409).json({
      code: 'STRIPE_NOT_CONFIGURED',
      error:
        'Votre commande est bien enregistrée. Vous pouvez régler simplement en Euros par Carte Bancaire (aucun compte crypto requis), par virement ou en option crypto : consultez ci-dessous vos modalités de règlement sécurisé.',
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Impossible d’initialiser la session de paiement.',
    });
  }
});
