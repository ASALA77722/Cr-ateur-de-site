import { Router } from 'express';
import { requireAdmin } from '../auth';
import { calculateRecordedBalanceCents } from '../services/financeService';
import {
  db,
  getAllDemoSites,
  getAllReviewsAdmin,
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
  PlatformExpense,
  ProjectTask,
  ProjectTaskStatus,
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

adminRouter.get('/finances/export.csv', (_req, res) => {
  const orders = db.prepare(`SELECT reference, project_name AS projectName, payment_status AS paymentStatus, amount, created_at AS createdAt FROM orders ORDER BY created_at ASC`).all() as unknown as Array<{reference:string;projectName:string;paymentStatus:string;amount:number;createdAt:string}>;
  const expenses = db.prepare(`SELECT id, category, description, vendor, amount_cents AS amountCents, incurred_on AS incurredOn FROM platform_expenses ORDER BY incurred_on ASC, id ASC`).all() as unknown as Array<{id:number;category:string;description:string;vendor:string;amountCents:number;incurredOn:string}>;
  const cell = (value: string | number) => {
    let text = String(value ?? '');
    if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const euros = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');
  const rows: string[][] = [['date','reference','type','description','statut','flux_tresorerie_eur','montant_commande_eur']];
  for (const order of orders) {
    const amountCents = Math.round(Number(order.amount) * 100);
    const cashCents = order.paymentStatus === 'paid' ? amountCents : order.paymentStatus === 'refunded' ? -amountCents : 0;
    rows.push([order.createdAt, order.reference, 'commande', order.projectName, order.paymentStatus, euros(cashCents), euros(amountCents)]);
  }
  for (const expense of expenses) {
    rows.push([expense.incurredOn, `EXP-${expense.id}`, `dépense · ${expense.category}`, expense.description + (expense.vendor ? ` — ${expense.vendor}` : ''), 'saisie manuelle', euros(-expense.amountCents), '']);
  }
  const csvContent = rows.map((row) => row.map((value, index) => index >= 5 && /^-?\d+(,\d{2})?$/.test(value) ? `"${value}"` : cell(value)).join(';')).join('\r\n');
  const csv = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(csvContent, 'utf8')]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="atelier-vecteur-flux-financiers-${new Date().toISOString().slice(0,10)}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(csv);
});

adminRouter.get('/finances', (_req, res) => {
  const totals = db.prepare(`SELECT
    COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END), 0) AS received,
    COALESCE(SUM(CASE WHEN payment_status = 'refunded' THEN amount ELSE 0 END), 0) AS refunded,
    COALESCE(SUM(CASE WHEN payment_status NOT IN ('paid', 'refunded') AND order_status != 'cancelled' THEN amount ELSE 0 END), 0) AS pending,
    COUNT(CASE WHEN payment_status = 'paid' THEN 1 END) AS paid_orders,
    COUNT(DISTINCT CASE WHEN payment_status = 'paid' THEN user_id END) AS paying_clients
    FROM orders`).get() as { received: number; refunded: number; pending: number; paid_orders: number; paying_clients: number };
  const expenseRows = db.prepare(`SELECT id, category, description, vendor, amount_cents AS amountCents, incurred_on AS incurredOn, created_at AS createdAt FROM platform_expenses ORDER BY incurred_on DESC, id DESC`).all() as unknown as PlatformExpense[];
  const expenseTotalCents = expenseRows.reduce((sum, expense) => sum + expense.amountCents, 0);
  res.json({
    currency: getSiteSettings().currencySymbol,
    receivedCents: Math.round(Number(totals.received) * 100),
    pendingCents: Math.round(Number(totals.pending) * 100),
    refundedCents: Math.round(Number(totals.refunded) * 100),
    paidOrders: Number(totals.paid_orders),
    payingClients: Number(totals.paying_clients),
    expenses: expenseRows,
    expensesCents: expenseTotalCents,
    grossAfterRecordedExpensesCents: calculateRecordedBalanceCents(Number(totals.received), Number(totals.refunded), expenseTotalCents),
    subscriptionsAvailable: false,
    otherRevenueStreamsAvailable: false,
  });
});

adminRouter.post('/finances/expenses', (req, res) => {
  const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const vendor = typeof req.body?.vendor === 'string' ? req.body.vendor.trim() : '';
  const amountCents = Number(req.body?.amountCents);
  const incurredOn = typeof req.body?.incurredOn === 'string' ? req.body.incurredOn.trim() : '';
  if (!category || category.length > 60 || !description || description.length > 180 || vendor.length > 160) {
    res.status(400).json({ error: 'Catégorie, description ou fournisseur invalide.' }); return;
  }
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0 || amountCents > 100_000_000) {
    res.status(400).json({ error: 'Le montant doit être positif et inférieur ou égal à 1 000 000 €.' }); return;
  }
  const parsedDate = new Date(`${incurredOn}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(incurredOn) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== incurredOn) {
    res.status(400).json({ error: 'Date de dépense invalide.' }); return;
  }
  const createdAt = new Date().toISOString();
  const result = db.prepare(`INSERT INTO platform_expenses (created_by, category, description, vendor, amount_cents, incurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(req.user!.id, category, description, vendor, amountCents, incurredOn, createdAt);
  logUserActivity(req.user!.id, 'platform_expense_created', `Dépense enregistrée : ${description}`, `${amountCents} centimes`, `EXP-${result.lastInsertRowid}`);
  res.status(201).json({ ok: true, id: Number(result.lastInsertRowid) });
});

adminRouter.delete('/finances/expenses/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ error: 'Identifiant invalide.' }); return; }
  const result = db.prepare(`DELETE FROM platform_expenses WHERE id = ?`).run(id);
  if (Number(result.changes) === 0) { res.status(404).json({ error: 'Dépense introuvable.' }); return; }
  logUserActivity(req.user!.id, 'platform_expense_deleted', 'Dépense supprimée', `EXP-${id}`);
  res.json({ ok: true });
});

type ProjectTaskRow = { id: number; order_id: number; orderReference: string; projectName: string; clientName: string; title: string; description: string; status: ProjectTaskStatus; due_date: string; visible_to_client: number; created_at: string; updated_at: string };
function projectTaskQuery() {
  return `SELECT t.id, t.order_id, o.reference AS orderReference, o.project_name AS projectName,
    u.full_name AS clientName, t.title, t.description, t.status, t.due_date, t.visible_to_client,
    t.created_at, t.updated_at
    FROM project_tasks t JOIN orders o ON o.id = t.order_id JOIN users u ON u.id = o.user_id`;
}
function mapProjectTask(row: ProjectTaskRow): ProjectTask {
  return { id: row.id, orderId: row.order_id, orderReference: row.orderReference,
    projectName: row.projectName, clientName: row.clientName, title: row.title,
    description: row.description, status: row.status, dueDate: row.due_date,
    visibleToClient: Boolean(row.visible_to_client), createdAt: row.created_at, updatedAt: row.updated_at };
}
function parseProjectTask(body: Record<string, unknown>) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';
  const status = body.status === undefined ? 'todo' : body.status;
  const visibleToClient = body.visibleToClient === true;
  if (title.length < 2 || title.length > 120 || description.length > 1200) throw new Error('Titre ou description invalide.');
  if (status !== 'todo' && status !== 'in_progress' && status !== 'done') throw new Error('Statut de tâche invalide.');
  if (dueDate) {
    const parsed = new Date(`${dueDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0,10) !== dueDate) throw new Error('Date d’échéance invalide.');
  }
  return { title, description, dueDate, status, visibleToClient } as {title:string;description:string;dueDate:string;status:ProjectTaskStatus;visibleToClient:boolean};
}

adminRouter.get('/project-tasks', (_req, res) => {
  const rows = db.prepare(`${projectTaskQuery()} ORDER BY CASE WHEN t.due_date = '' THEN 1 ELSE 0 END, t.due_date ASC, t.created_at DESC`).all() as unknown as ProjectTaskRow[];
  res.json({ tasks: rows.map(mapProjectTask) });
});

adminRouter.post('/project-tasks', (req, res) => {
  const orderId = Number(req.body?.orderId);
  if (!Number.isSafeInteger(orderId) || orderId <= 0 || !db.prepare(`SELECT id FROM orders WHERE id = ?`).get(orderId)) {
    res.status(400).json({ error: 'Commande associée invalide.' }); return;
  }
  let task: ReturnType<typeof parseProjectTask>;
  try { task = parseProjectTask(req.body || {}); }
  catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : 'Tâche invalide.' }); return; }
  const now = new Date().toISOString();
  const result = db.prepare(`INSERT INTO project_tasks (order_id, created_by, title, description, status, due_date, visible_to_client, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(orderId, req.user!.id, task.title, task.description, task.status, task.dueDate, task.visibleToClient ? 1 : 0, now, now);
  logUserActivity(req.user!.id, 'project_task_created', `Tâche ajoutée : ${task.title}`, `Commande ${orderId}`);
  const row = db.prepare(`${projectTaskQuery()} WHERE t.id = ?`).get(Number(result.lastInsertRowid)) as unknown as ProjectTaskRow;
  res.status(201).json({ task: mapProjectTask(row) });
});

adminRouter.put('/project-tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ error: 'Identifiant invalide.' }); return; }
  if (!db.prepare(`SELECT id FROM project_tasks WHERE id = ?`).get(id)) { res.status(404).json({ error: 'Tâche introuvable.' }); return; }
  let task: ReturnType<typeof parseProjectTask>;
  try { task = parseProjectTask(req.body || {}); }
  catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : 'Tâche invalide.' }); return; }
  db.prepare(`UPDATE project_tasks SET title = ?, description = ?, status = ?, due_date = ?, visible_to_client = ?, updated_at = ? WHERE id = ?`)
    .run(task.title, task.description, task.status, task.dueDate, task.visibleToClient ? 1 : 0, new Date().toISOString(), id);
  const row = db.prepare(`${projectTaskQuery()} WHERE t.id = ?`).get(id) as unknown as ProjectTaskRow;
  res.json({ task: mapProjectTask(row) });
});

adminRouter.delete('/project-tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ error: 'Identifiant invalide.' }); return; }
  const result = db.prepare(`DELETE FROM project_tasks WHERE id = ?`).run(id);
  if (!Number(result.changes)) { res.status(404).json({ error: 'Tâche introuvable.' }); return; }
  logUserActivity(req.user!.id, 'project_task_deleted', 'Tâche de projet supprimée', `ID ${id}`);
  res.json({ ok: true });
});

adminRouter.get('/consultation-requests', (_req, res) => {
  const requests = db.prepare(`SELECT r.id, r.user_id AS userId, u.full_name AS clientName, u.email AS clientEmail,
    r.requested_at AS requestedAt, r.message, r.status, r.admin_note AS adminNote, r.created_at AS createdAt
    FROM consultation_requests r JOIN users u ON u.id = r.user_id ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.requested_at ASC`).all();
  res.json({ requests });
});

adminRouter.put('/consultation-requests/:id', (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim() : '';
  if (!Number.isSafeInteger(id) || id <= 0 || !['pending', 'reviewed', 'declined'].includes(status) || adminNote.length > 1000) {
    res.status(400).json({ error: 'Mise à jour de demande invalide.' }); return;
  }
  const result = db.prepare(`UPDATE consultation_requests SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?`).run(status, adminNote, new Date().toISOString(), id);
  if (!Number(result.changes)) { res.status(404).json({ error: 'Demande introuvable.' }); return; }
  res.json({ ok: true });
});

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

  const reviewedOrderIds = new Set(
    (
      db.prepare(`SELECT order_id FROM client_reviews WHERE order_id IS NOT NULL`).all() as {
        order_id: number;
      }[]
    ).map((r) => r.order_id)
  );

  const orderRows = db
    .prepare(
      `SELECT o.*, u.email as user_email, u.full_name as user_name, u.phone as user_phone
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    )
    .all() as {
    id: number;
    reference: string;
    access_token?: string;
    user_id: number;
    user_email: string;
    user_name: string;
    user_phone?: string;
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
  }[];

  const orders: OrderRecord[] = orderRows.map((o) => {
    const cfg = JSON.parse(o.config_snapshot_json) as SiteConfigurationData;
    return {
      id: o.id,
      reference: o.reference,
      accessToken: o.access_token || '',
      userId: o.user_id,
      userEmail: cfg.company.email || o.user_email,
      userName: cfg.company.contactName || o.user_name,
      userPhone: cfg.company.phone || o.user_phone || '',
      quoteId: o.quote_id,
      configurationId: o.configuration_id,
      projectName: o.project_name,
      configSnapshot: cfg,
      amount: o.amount,
      orderStatus: o.order_status,
      paymentStatus: o.payment_status,
      progressPercent: o.progress_percent,
      stagingUrl: o.staging_url,
      liveUrl: o.live_url || '',
      testVote: o.test_vote || 'none',
      clientFeedback: o.client_feedback || '',
      clientFeedbackAt: o.client_feedback_at || null,
      hasReview: reviewedOrderIds.has(o.id),
      deliveryNotes: o.delivery_notes,
      paymentLinkUrl: o.payment_link_url || '',
      stripeSessionId: o.stripe_session_id,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
    };
  });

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
    demos: getAllDemoSites(),
    reviews: getAllReviewsAdmin(),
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
        payment_link_url?: string;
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

  const paymentLinkUrl =
    typeof req.body?.paymentLinkUrl === 'string'
      ? req.body.paymentLinkUrl.trim()
      : existing.payment_link_url || '';

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE orders
     SET order_status = ?, payment_status = ?, progress_percent = ?, staging_url = ?, delivery_notes = ?, payment_link_url = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    orderStatus,
    paymentStatus,
    progressPercent,
    stagingUrl,
    deliveryNotes,
    paymentLinkUrl,
    now,
    orderId
  );

  logUserActivity(
    existing.user_id,
    'order_updated',
    `Avancement du projet ${existing.reference} (${progressPercent} %)`,
    deliveryNotes || `Étape actuelle : ${orderStatus}`,
    existing.reference
  );

  res.json({ ok: true });
});

function extractCleanUrl(input: string, allowRelative = false): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  if (allowRelative && trimmed.startsWith('/')) {
    return trimmed.split(/\s+/)[0];
  }
  const httpMatch = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  if (httpMatch) {
    return httpMatch[0];
  }
  const domainLike = trimmed.split(/\s+/)[0].replace(/^\/+/, '');
  return domainLike ? `https://${domainLike}` : '';
}

// 1-Click Send Test Site Link to Client (resets vote to 'none' so client can vote 👍 / 👎)
adminRouter.put('/orders/:id/test-link', (req, res) => {
  const orderId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT id, reference, user_id, access_token FROM orders WHERE id = ?`)
    .get(orderId) as
    | { id: number; reference: string; user_id: number; access_token: string }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Projet introuvable.' });
    return;
  }

  const rawUrl = extractCleanUrl(
    typeof req.body?.stagingUrl === 'string' ? req.body.stagingUrl : '',
    true
  );
  if (!rawUrl) {
    res.status(400).json({ error: 'Veuillez coller le lien du site de test.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE orders
     SET staging_url = ?, test_vote = 'none', order_status = 'qa_testing', progress_percent = 50, updated_at = ?
     WHERE id = ?`
  ).run(rawUrl, now, orderId);

  logUserActivity(
    existing.user_id,
    'test_link_sent',
    `Lien du site de test envoyé (${existing.reference})`,
    `Testez votre site et validez avec 👍 ou 👎 : ${rawUrl}`,
    existing.reference
  );

  res.json({
    ok: true,
    stagingUrl: rawUrl,
    trackingUrl: `/suivi/${existing.access_token}`,
  });
});

// 1-Click Send Final Official Site (.fr / .com) after Payment
adminRouter.put('/orders/:id/live-link', (req, res) => {
  const orderId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT id, reference, user_id, access_token FROM orders WHERE id = ?`)
    .get(orderId) as
    | { id: number; reference: string; user_id: number; access_token: string }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Projet introuvable.' });
    return;
  }

  const rawUrl = extractCleanUrl(
    typeof req.body?.liveUrl === 'string' ? req.body.liveUrl : '',
    false
  );
  if (!rawUrl) {
    res.status(400).json({ error: 'Veuillez coller le lien final (.fr / .com).' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE orders
     SET live_url = ?, order_status = 'completed', progress_percent = 100, updated_at = ?
     WHERE id = ?`
  ).run(rawUrl, now, orderId);

  logUserActivity(
    existing.user_id,
    'live_site_delivered',
    `🎉 Site officiel mis en ligne et livré (${existing.reference})`,
    rawUrl,
    existing.reference
  );

  res.json({
    ok: true,
    liveUrl: rawUrl,
    trackingUrl: `/suivi/${existing.access_token}`,
  });
});

// Quick Price Adjustment on an Order (e.g. special discount or custom price)
adminRouter.put('/orders/:id/amount', (req, res) => {
  const orderId = Number(req.params.id);
  const parsed = Math.round(Number(req.body?.amount));
  if (!Number.isFinite(parsed) || parsed < 1) {
    res.status(400).json({ error: 'Indiquez un tarif valide supérieur à 0 €.' });
    return;
  }
  const existing = db
    .prepare(`SELECT id, quote_id FROM orders WHERE id = ?`)
    .get(orderId) as { id: number; quote_id: number } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Projet introuvable.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(`UPDATE orders SET amount = ?, updated_at = ? WHERE id = ?`).run(
    parsed,
    now,
    orderId
  );
  if (existing.quote_id) {
    db.prepare(`UPDATE quotes SET final_price = ?, updated_at = ? WHERE id = ?`).run(
      parsed,
      now,
      existing.quote_id
    );
  }
  res.json({ ok: true, amount: parsed });
});

// Delete a Test / Cancelled Order cleanly from Admin
adminRouter.delete('/orders/:id', (req, res) => {
  const orderId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT id, quote_id, configuration_id FROM orders WHERE id = ?`)
    .get(orderId) as
    | { id: number; quote_id: number; configuration_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Demande introuvable.' });
    return;
  }
  db.prepare(`DELETE FROM client_reviews WHERE order_id = ?`).run(orderId);
  db.prepare(`DELETE FROM demo_sites WHERE order_id = ?`).run(orderId);
  db.prepare(`DELETE FROM internal_notes WHERE entity_type = 'order' AND entity_id = ?`).run(
    orderId
  );
  db.prepare(`DELETE FROM orders WHERE id = ?`).run(orderId);
  if (existing.quote_id) {
    db.prepare(`DELETE FROM demo_sites WHERE quote_id = ?`).run(existing.quote_id);
    db.prepare(`DELETE FROM quotes WHERE id = ?`).run(existing.quote_id);
  }
  res.json({ ok: true });
});

// Reviews Moderation
adminRouter.put('/reviews/:id/visibility', (req, res) => {
  const reviewId = Number(req.params.id);
  const visible = req.body?.visible ? 1 : 0;
  db.prepare(`UPDATE client_reviews SET visible = ? WHERE id = ?`).run(visible, reviewId);
  res.json({ ok: true });
});

adminRouter.delete('/reviews/:id', (req, res) => {
  const reviewId = Number(req.params.id);
  db.prepare(`DELETE FROM client_reviews WHERE id = ?`).run(reviewId);
  res.json({ ok: true });
});

// The admin password is managed in Render, not in ephemeral SQLite.
adminRouter.put('/password', (_req, res) => {
  res.status(403).json({ error: 'Modifiez ADMIN_PASSWORD directement dans Render.' });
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
    paymentCardCheckoutUrl:
      typeof req.body?.paymentCardCheckoutUrl === 'string'
        ? req.body.paymentCardCheckoutUrl.trim()
        : current.paymentCardCheckoutUrl || '',
    paymentCardProviderLabel:
      typeof req.body?.paymentCardProviderLabel === 'string'
        ? req.body.paymentCardProviderLabel.trim()
        : current.paymentCardProviderLabel || 'Carte Bancaire (Visa, Mastercard, Apple Pay)',
    paymentSepaIban:
      typeof req.body?.paymentSepaIban === 'string'
        ? req.body.paymentSepaIban.trim()
        : current.paymentSepaIban || '',
    paymentSepaBic:
      typeof req.body?.paymentSepaBic === 'string'
        ? req.body.paymentSepaBic.trim()
        : current.paymentSepaBic || '',
    paymentSepaBeneficiary:
      typeof req.body?.paymentSepaBeneficiary === 'string'
        ? req.body.paymentSepaBeneficiary.trim()
        : current.paymentSepaBeneficiary || '',
    paymentCryptoEnabled:
      typeof req.body?.paymentCryptoEnabled === 'boolean'
        ? req.body.paymentCryptoEnabled
        : current.paymentCryptoEnabled ?? true,
    paymentCryptoAsset:
      typeof req.body?.paymentCryptoAsset === 'string'
        ? req.body.paymentCryptoAsset.trim()
        : current.paymentCryptoAsset || 'USDC / EURC / BTC / ETH',
    paymentCryptoNetwork:
      typeof req.body?.paymentCryptoNetwork === 'string'
        ? req.body.paymentCryptoNetwork.trim()
        : current.paymentCryptoNetwork || '',
    paymentCryptoAddress:
      typeof req.body?.paymentCryptoAddress === 'string'
        ? req.body.paymentCryptoAddress.trim()
        : current.paymentCryptoAddress || '',
    paymentInstructionsNote:
      typeof req.body?.paymentInstructionsNote === 'string'
        ? req.body.paymentInstructionsNote.trim()
        : current.paymentInstructionsNote || '',
    stripeSecretKey:
      typeof req.body?.stripeSecretKey === 'string'
        ? req.body.stripeSecretKey.trim()
        : current.stripeSecretKey || '',
    nowpaymentsApiKey:
      typeof req.body?.nowpaymentsApiKey === 'string'
        ? req.body.nowpaymentsApiKey.trim()
        : current.nowpaymentsApiKey || '',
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

function sanitizeDomainRoot(input: string): string {
  return (
    input
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\.(fr|com|net|org|io|eu)$/i, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/(^-|-$)/g, '') || 'site-client'
  );
}

// Upsert or activate a temporary self-destructing demo site for a Quote or Order
adminRouter.post('/demos', (req, res) => {
  const quoteId = req.body?.quoteId ? Number(req.body.quoteId) : null;
  const orderId = req.body?.orderId ? Number(req.body.orderId) : null;
  const durationHours = Math.max(1, Number(req.body?.durationHours || 48));
  const allowedExts = ['.fr', '.com', '.net', '.org'] as const;
  const requestedExt = allowedExts.includes(req.body?.domainExt) ? req.body.domainExt : '.fr';
  const externalTestUrl =
    typeof req.body?.externalTestUrl === 'string' ? req.body.externalTestUrl.trim() : '';
  const finalDomainUrl =
    typeof req.body?.finalDomainUrl === 'string' ? req.body.finalDomainUrl.trim() : '';
  const status: 'active' | 'expired' | 'permanent' =
    req.body?.status === 'permanent' || req.body?.status === 'expired'
      ? req.body.status
      : 'active';

  let projectName = 'Projet Client';
  let configObj: SiteConfigurationData | null = null;
  let userId: number | null = null;

  if (orderId) {
    const ord = db
      .prepare(`SELECT id, user_id, quote_id, project_name, config_snapshot_json FROM orders WHERE id = ?`)
      .get(orderId) as
      | {
          id: number;
          user_id: number;
          quote_id: number;
          project_name: string;
          config_snapshot_json: string;
        }
      | undefined;
    if (!ord) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    projectName = ord.project_name;
    configObj = JSON.parse(ord.config_snapshot_json) as SiteConfigurationData;
    userId = ord.user_id;
  } else if (quoteId) {
    const qt = db
      .prepare(`SELECT id, user_id, project_name, config_snapshot_json FROM quotes WHERE id = ?`)
      .get(quoteId) as
      | {
          id: number;
          user_id: number;
          project_name: string;
          config_snapshot_json: string;
        }
      | undefined;
    if (!qt) {
      res.status(404).json({ error: 'Devis introuvable.' });
      return;
    }
    projectName = qt.project_name;
    configObj = JSON.parse(qt.config_snapshot_json) as SiteConfigurationData;
    userId = qt.user_id;
  } else {
    res.status(400).json({ error: 'quoteId ou orderId requis.' });
    return;
  }

  const rawRoot =
    typeof req.body?.domainRoot === 'string' && req.body.domainRoot.trim()
      ? req.body.domainRoot
      : configObj.company.domainName || configObj.company.companyName || projectName;
  const domainRoot = sanitizeDomainRoot(rawRoot);

  // Sync chosen extension back into snapshot as well
  if (requestedExt === '.fr' || requestedExt === '.com') {
    configObj.company.domainExtension = requestedExt;
    configObj.company.domainName = `${domainRoot}${requestedExt}`;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationHours * 3600 * 1000).toISOString();

  // Check if a demo already exists for this quoteId or orderId
  const existing = db
    .prepare(
      `SELECT id, slug FROM demo_sites
       WHERE (order_id IS NOT NULL AND order_id = ?) OR (quote_id IS NOT NULL AND quote_id = ?)
       LIMIT 1`
    )
    .get(orderId ?? -1, quoteId ?? -1) as { id: number; slug: string } | undefined;

  let slug = sanitizeDomainRoot(
    typeof req.body?.slug === 'string' && req.body.slug.trim() ? req.body.slug : domainRoot
  );

  // Ensure slug uniqueness if another demo owns it
  const slugConflict = db
    .prepare(`SELECT id FROM demo_sites WHERE slug = ? AND id != ?`)
    .get(slug, existing?.id ?? -1) as { id: number } | undefined;
  if (slugConflict) {
    slug = `${slug}-${orderId || quoteId || Math.floor(100 + Math.random() * 900)}`;
  }

  if (existing) {
    db.prepare(
      `UPDATE demo_sites
       SET slug = ?, quote_id = COALESCE(?, quote_id), order_id = COALESCE(?, order_id),
           project_name = ?, domain_root = ?, domain_ext = ?, final_domain_url = ?,
           external_test_url = ?, status = ?, duration_hours = ?, expires_at = ?,
           config_json = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      slug,
      quoteId,
      orderId,
      projectName,
      domainRoot,
      requestedExt,
      finalDomainUrl,
      externalTestUrl,
      status,
      durationHours,
      expiresAt,
      JSON.stringify(configObj),
      now.toISOString(),
      existing.id
    );
  } else {
    db.prepare(
      `INSERT INTO demo_sites
       (slug, quote_id, order_id, project_name, domain_root, domain_ext, final_domain_url, external_test_url, status, duration_hours, expires_at, config_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      slug,
      quoteId,
      orderId,
      projectName,
      domainRoot,
      requestedExt,
      finalDomainUrl,
      externalTestUrl,
      status,
      durationHours,
      expiresAt,
      JSON.stringify(configObj),
      now.toISOString(),
      now.toISOString()
    );
  }

  // Also update order staging_url & unlock client vote 👍/👎 automatically!
  const publicDemoPath = finalDomainUrl || `/demo/${slug}`;
  if (orderId) {
    db.prepare(
      `UPDATE orders
       SET staging_url = ?, test_vote = 'none', order_status = 'qa_testing', progress_percent = 50, updated_at = ?
       WHERE id = ?`
    ).run(publicDemoPath, now.toISOString(), orderId);
  }

  if (userId) {
    logUserActivity(
      userId,
      'demo_published',
      `Aperçu temporaire du site mis à disposition (${domainRoot}${requestedExt})`,
      status === 'permanent'
        ? `Votre site est validé définitivement sur ${domainRoot}${requestedExt}.`
        : `Lien d'essai actif pendant ${durationHours}h avant désactivation automatique.`,
      slug
    );
  }

  res.json({ demos: getAllDemoSites(), slug });
});

// Update domain ending (.fr / .com), countdown timer, lock/unlock status, or URLs at ANY time
adminRouter.put('/demos/:id', (req, res) => {
  const demoId = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM demo_sites WHERE id = ?`).get(demoId) as
    | {
        id: number;
        slug: string;
        quote_id: number | null;
        order_id: number | null;
        domain_root: string;
        domain_ext: '.fr' | '.com' | '.net' | '.org';
        final_domain_url: string;
        external_test_url: string;
        status: 'active' | 'expired' | 'permanent';
        duration_hours: number;
        expires_at: string;
        config_json: string;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Site de démonstration introuvable.' });
    return;
  }

  const allowedExts = ['.fr', '.com', '.net', '.org'] as const;
  const nextRoot =
    typeof req.body?.domainRoot === 'string' && req.body.domainRoot.trim()
      ? sanitizeDomainRoot(req.body.domainRoot)
      : existing.domain_root;
  const nextExt = allowedExts.includes(req.body?.domainExt)
    ? req.body.domainExt
    : existing.domain_ext;
  const nextStatus: 'active' | 'expired' | 'permanent' =
    req.body?.status === 'active' ||
    req.body?.status === 'expired' ||
    req.body?.status === 'permanent'
      ? req.body.status
      : existing.status;
  const nextExternal =
    typeof req.body?.externalTestUrl === 'string'
      ? req.body.externalTestUrl.trim()
      : existing.external_test_url;
  const nextFinalUrl =
    typeof req.body?.finalDomainUrl === 'string'
      ? req.body.finalDomainUrl.trim()
      : existing.final_domain_url;

  let nextSlug =
    typeof req.body?.slug === 'string' && req.body.slug.trim()
      ? sanitizeDomainRoot(req.body.slug)
      : existing.slug;
  const conflict = db
    .prepare(`SELECT id FROM demo_sites WHERE slug = ? AND id != ?`)
    .get(nextSlug, demoId);
  if (conflict) {
    nextSlug = `${nextSlug}-${demoId}`;
  }

  let nextDuration = existing.duration_hours;
  let nextExpiresAt = existing.expires_at;
  if (req.body?.resetTimerHours !== undefined) {
    nextDuration = Math.max(1, Number(req.body.resetTimerHours) || 48);
    nextExpiresAt = new Date(Date.now() + nextDuration * 3600 * 1000).toISOString();
  }

  const configObj = JSON.parse(existing.config_json) as SiteConfigurationData;
  if (nextExt === '.fr' || nextExt === '.com') {
    configObj.company.domainExtension = nextExt;
  }
  configObj.company.domainName = `${nextRoot}${nextExt}`;

  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE demo_sites
     SET slug = ?, domain_root = ?, domain_ext = ?, final_domain_url = ?, external_test_url = ?,
         status = ?, duration_hours = ?, expires_at = ?, config_json = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    nextSlug,
    nextRoot,
    nextExt,
    nextFinalUrl,
    nextExternal,
    nextStatus,
    nextDuration,
    nextExpiresAt,
    JSON.stringify(configObj),
    nowIso,
    demoId
  );

  // Sync snapshot domain & order staging_url if linked
  if (existing.quote_id) {
    db.prepare(`UPDATE quotes SET config_snapshot_json = ?, updated_at = ? WHERE id = ?`).run(
      JSON.stringify(configObj),
      nowIso,
      existing.quote_id
    );
  }
  if (existing.order_id) {
    const nextStaging = nextFinalUrl || `/demo/${nextSlug}`;
    db.prepare(
      `UPDATE orders SET config_snapshot_json = ?, staging_url = ?, payment_status = CASE WHEN ? = 'permanent' THEN 'paid' ELSE payment_status END, updated_at = ? WHERE id = ?`
    ).run(JSON.stringify(configObj), nextStaging, nextStatus, nowIso, existing.order_id);
  }

  res.json({ demos: getAllDemoSites() });
});

// Allow Admin to edit ANY already-created Quote/Order/Demo site configuration at ANY time
adminRouter.put('/projects/config', (req, res) => {
  const quoteId = req.body?.quoteId ? Number(req.body.quoteId) : null;
  const orderId = req.body?.orderId ? Number(req.body.orderId) : null;
  const data = req.body?.data as SiteConfigurationData | undefined;

  if (!data || !data.siteType || !Array.isArray(data.pages)) {
    res.status(400).json({ error: 'Configuration de site invalide.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const jsonStr = JSON.stringify(data);

  if (quoteId) {
    db.prepare(`UPDATE quotes SET config_snapshot_json = ?, updated_at = ? WHERE id = ?`).run(
      jsonStr,
      nowIso,
      quoteId
    );
    db.prepare(`UPDATE demo_sites SET config_json = ?, updated_at = ? WHERE quote_id = ?`).run(
      jsonStr,
      nowIso,
      quoteId
    );
  }

  if (orderId) {
    db.prepare(`UPDATE orders SET config_snapshot_json = ?, updated_at = ? WHERE id = ?`).run(
      jsonStr,
      nowIso,
      orderId
    );
    db.prepare(`UPDATE demo_sites SET config_json = ?, updated_at = ? WHERE order_id = ?`).run(
      jsonStr,
      nowIso,
      orderId
    );
  }

  res.json({ ok: true });
});

adminRouter.get('/projects/config', (req, res) => {
  const quoteId = req.query.quoteId ? Number(req.query.quoteId) : null;
  const orderId = req.query.orderId ? Number(req.query.orderId) : null;

  if (orderId) {
    const row = db
      .prepare(`SELECT id, reference, project_name, config_snapshot_json FROM orders WHERE id = ?`)
      .get(orderId) as
      | { id: number; reference: string; project_name: string; config_snapshot_json: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    res.json({
      reference: row.reference,
      projectName: row.project_name,
      data: JSON.parse(row.config_snapshot_json),
    });
    return;
  }

  if (quoteId) {
    const row = db
      .prepare(`SELECT id, reference, project_name, config_snapshot_json FROM quotes WHERE id = ?`)
      .get(quoteId) as
      | { id: number; reference: string; project_name: string; config_snapshot_json: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Devis introuvable.' });
      return;
    }
    res.json({
      reference: row.reference,
      projectName: row.project_name,
      data: JSON.parse(row.config_snapshot_json),
    });
    return;
  }

  res.status(400).json({ error: 'Paramètre quoteId ou orderId manquant.' });
});
