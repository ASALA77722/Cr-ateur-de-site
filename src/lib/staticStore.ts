import {
  createDefaultConfiguration,
  DEFAULT_DESIGN_TEMPLATES,
  DEFAULT_FAQ_ITEMS,
  DEFAULT_FEATURES_CATALOG,
  DEFAULT_PRICING_TIERS,
  DEFAULT_SHOWCASE_PROJECTS,
  DEFAULT_SITE_SETTINGS,
} from '../../shared/defaults';
import { calculatePriceBreakdown } from '../../shared/pricing';
import type {
  ActivityHistoryItem,
  DesignTemplate,
  FaqItem,
  FeatureCatalogItem,
  InternalNote,
  OrderRecord,
  PricingTier,
  PublicCatalogPayload,
  QuoteRecord,
  SavedConfiguration,
  ShowcaseProject,
  SiteConfigurationData,
  SiteSettings,
  UploadedDocument,
  UserProfile,
} from '../../shared/types';
import { ApiError } from './api';

const STORAGE_KEY = 'av_static_platform_db_v2';
const SESSION_KEY = 'av_static_session_user_id';

interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface StaticDatabase {
  settings: SiteSettings;
  pricingTiers: PricingTier[];
  features: FeatureCatalogItem[];
  designs: DesignTemplate[];
  faqs: FaqItem[];
  showcase: ShowcaseProject[];
  users: StoredUser[];
  configurations: SavedConfiguration[];
  quotes: QuoteRecord[];
  orders: OrderRecord[];
  notes: InternalNote[];
  history: ActivityHistoryItem[];
}

function loadDb(): StaticDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as StaticDatabase;
    }
  } catch {
    // initialize fresh
  }
  const initial: StaticDatabase = {
    settings: { ...DEFAULT_SITE_SETTINGS },
    pricingTiers: [...DEFAULT_PRICING_TIERS],
    features: [...DEFAULT_FEATURES_CATALOG],
    designs: [...DEFAULT_DESIGN_TEMPLATES],
    faqs: [...DEFAULT_FAQ_ITEMS],
    showcase: [...DEFAULT_SHOWCASE_PROJECTS],
    users: [],
    configurations: [],
    quotes: [],
    orders: [],
    notes: [],
    history: [],
  };
  saveDb(initial);
  return initial;
}

function saveDb(db: StaticDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getCurrentUser(db: StaticDatabase): StoredUser | null {
  const rawId = localStorage.getItem(SESSION_KEY);
  if (!rawId) return null;
  return db.users.find((u) => u.id === Number(rawId)) || null;
}

function stripPassword(u: StoredUser): UserProfile {
  const { passwordHash: _pw, ...profile } = u;
  return profile;
}

function logAct(
  db: StaticDatabase,
  userId: number,
  actionType: string,
  title: string,
  details = '',
  entityRef = ''
) {
  db.history.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    userId,
    actionType,
    title,
    details,
    entityRef,
    createdAt: new Date().toISOString(),
  });
}

export async function handleStaticApiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const body =
    typeof options.body === 'string' && options.body
      ? JSON.parse(options.body)
      : {};

  const db = loadDb();
  const currentUser = getCurrentUser(db);
  const adminInitialized = db.users.some((u) => u.role === 'admin');
  const now = new Date().toISOString();

  if (path === '/api/catalog' && method === 'GET') {
    const payload: PublicCatalogPayload = {
      settings: db.settings,
      pricingTiers: db.pricingTiers,
      features: db.features,
      designs: db.designs,
      faqs: db.faqs,
      showcase: db.showcase,
      stripeStatus: {
        configured: false,
        publishableKey: null,
        mode: 'unconfigured',
      },
      adminInitialized,
    };
    return payload as unknown as T;
  }

  if (path === '/api/public/quote-request' && method === 'POST') {
    const rawCompany = String(body.companyName || '').trim();
    const rawContact = String(body.contactName || '').trim();
    const rawEmail = String(body.email || '').trim().toLowerCase();
    const rawPhone = String(body.phone || '').trim();
    const rawSector = String(body.sector || '').trim();
    const desiredDeadline = String(body.desiredDeadline || 'À définir ensemble').trim();
    const clientMessage = String(body.clientMessage || '').trim();

    if (!rawCompany || !rawContact || !rawEmail) {
      throw new ApiError('Veuillez renseigner les informations principales du projet.', 400);
    }

    const incoming = body.data as SiteConfigurationData | undefined;
    const baseCfg =
      incoming && incoming.siteType && incoming.designStyle && Array.isArray(incoming.pages)
        ? incoming
        : createDefaultConfiguration();

    const mergedConfig: SiteConfigurationData = {
      ...baseCfg,
      company: {
        ...baseCfg.company,
        companyName: rawCompany || baseCfg.company.companyName,
        contactName: rawContact || baseCfg.company.contactName,
        email: rawEmail || baseCfg.company.email,
        phone: rawPhone || baseCfg.company.phone,
        sector: rawSector || baseCfg.company.sector,
      },
    };

    let targetUser =
      currentUser || db.users.find((u) => u.email.toLowerCase() === rawEmail) || null;
    if (!targetUser) {
      targetUser = {
        id: db.users.length + 1,
        email: rawEmail,
        passwordHash: await sha256Hex(`${Date.now()}-${Math.random()}`),
        fullName: rawContact,
        companyName: rawCompany,
        phone: rawPhone,
        role: 'client',
        createdAt: now,
      };
      db.users.push(targetUser);
    }

    const breakdown = calculatePriceBreakdown(
      mergedConfig,
      db.pricingTiers,
      db.designs,
      db.features
    );

    const cfgId = db.configurations.length + 1;
    const projectName = String(body.projectName || '').trim() || rawCompany;
    db.configurations.unshift({
      id: cfgId,
      userId: targetUser.id,
      name: projectName,
      status: 'quoted',
      data: mergedConfig,
      estimatedTotal: breakdown.estimatedTotal,
      recommendedTier: breakdown.recommendedTier.slug,
      createdAt: now,
      updatedAt: now,
    });

    const quoteId = db.quotes.length + 1;
    const reference = `DEV-${new Date().getUTCFullYear()}-${String(quoteId).padStart(4, '0')}`;
    const quote: QuoteRecord = {
      id: quoteId,
      reference,
      userId: targetUser.id,
      configurationId: cfgId,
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
    db.quotes.unshift(quote);
    logAct(db, targetUser.id, 'quote_requested', `Demande de devis (${reference})`, rawCompany, reference);
    saveDb(db);
    return { quote, configurationId: cfgId } as unknown as T;
  }

  if (path === '/api/auth/me' && method === 'GET') {
    return {
      user: currentUser ? stripPassword(currentUser) : null,
      adminInitialized,
    } as unknown as T;
  }

  if (path === '/api/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.fullName || '').trim();
    if (!email.includes('@')) throw new ApiError('Adresse e-mail invalide.', 400);
    if (password.length < 8)
      throw new ApiError('Le mot de passe doit contenir au moins 8 caractères.', 400);
    if (fullName.length < 2) throw new ApiError('Veuillez indiquer votre nom complet.', 400);
    if (db.users.some((u) => u.email === email))
      throw new ApiError('Un compte existe déjà avec cette adresse e-mail.', 409);

    const newUser: StoredUser = {
      id: db.users.length + 1,
      email,
      passwordHash: await sha256Hex(`av_salt:${email}:${password}`),
      fullName,
      companyName: String(body.companyName || '').trim(),
      phone: String(body.phone || '').trim(),
      role: 'client',
      createdAt: now,
    };
    db.users.push(newUser);
    logAct(db, newUser.id, 'account_created', 'Création de votre espace client', email);
    saveDb(db);
    localStorage.setItem(SESSION_KEY, String(newUser.id));
    return { user: stripPassword(newUser) } as unknown as T;
  }

  if (path === '/api/auth/setup-admin' && method === 'POST') {
    if (adminInitialized) {
      throw new ApiError('Un compte administrateur est déjà configuré.', 403);
    }
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.fullName || '').trim();
    if (!email.includes('@') || password.length < 8 || fullName.length < 2) {
      throw new ApiError('Veuillez remplir correctement les champs administrateur.', 400);
    }
    const adminUser: StoredUser = {
      id: db.users.length + 1,
      email,
      passwordHash: await sha256Hex(`av_salt:${email}:${password}`),
      fullName,
      companyName: 'Direction Plateforme',
      phone: '',
      role: 'admin',
      createdAt: now,
    };
    db.users.push(adminUser);
    logAct(db, adminUser.id, 'admin_initialized', 'Initialisation de l’espace administrateur', email);
    saveDb(db);
    localStorage.setItem(SESSION_KEY, String(adminUser.id));
    return { user: stripPassword(adminUser), adminInitialized: true } as unknown as T;
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const expected = await sha256Hex(`av_salt:${email}:${password}`);
    const found = db.users.find((u) => u.email === email && u.passwordHash === expected);
    if (!found) {
      throw new ApiError('Identifiants incorrects.', 401);
    }
    localStorage.setItem(SESSION_KEY, String(found.id));
    return { user: stripPassword(found) } as unknown as T;
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    localStorage.removeItem(SESSION_KEY);
    return { ok: true } as unknown as T;
  }

  if (path === '/api/auth/profile' && method === 'PUT') {
    if (!currentUser) throw new ApiError('Authentification requise.', 401);
    currentUser.fullName = String(body.fullName || currentUser.fullName).trim();
    currentUser.companyName = String(body.companyName ?? currentUser.companyName).trim();
    currentUser.phone = String(body.phone ?? currentUser.phone).trim();
    if (body.newPassword) {
      const check = await sha256Hex(`av_salt:${currentUser.email}:${body.currentPassword || ''}`);
      if (check !== currentUser.passwordHash) {
        throw new ApiError('Mot de passe actuel incorrect.', 400);
      }
      currentUser.passwordHash = await sha256Hex(
        `av_salt:${currentUser.email}:${String(body.newPassword)}`
      );
    }
    saveDb(db);
    return { user: stripPassword(currentUser) } as unknown as T;
  }

  // Client routes
  if (path === '/api/client/dashboard' && method === 'GET') {
    if (!currentUser) throw new ApiError('Authentification requise.', 401);
    return {
      configurations: db.configurations.filter((c) => c.userId === currentUser.id),
      quotes: db.quotes.filter((q) => q.userId === currentUser.id),
      orders: db.orders.filter((o) => o.userId === currentUser.id),
      history: db.history.filter((h) => h.userId === currentUser.id),
    } as unknown as T;
  }

  const cfgMatch = path.match(/^\/api\/client\/configurations\/(\d+)$/);
  if (cfgMatch) {
    if (!currentUser) throw new ApiError('Authentification requise.', 401);
    const id = Number(cfgMatch[1]);
    const idx = db.configurations.findIndex((c) => c.id === id && c.userId === currentUser.id);
    if (idx === -1) throw new ApiError('Configuration introuvable.', 404);

    if (method === 'GET') {
      return { configuration: db.configurations[idx] } as unknown as T;
    }
    if (method === 'DELETE') {
      db.configurations.splice(idx, 1);
      saveDb(db);
      return { ok: true } as unknown as T;
    }
    if (method === 'PUT') {
      const data = body.data as SiteConfigurationData;
      const bd = calculatePriceBreakdown(data, db.pricingTiers, db.designs, db.features);
      db.configurations[idx] = {
        ...db.configurations[idx],
        name: String(body.name || db.configurations[idx].name),
        data,
        estimatedTotal: bd.estimatedTotal,
        recommendedTier: bd.recommendedTier.slug,
        updatedAt: now,
      };
      saveDb(db);
      return { configuration: db.configurations[idx] } as unknown as T;
    }
  }

  if (path === '/api/client/configurations' && method === 'POST') {
    if (!currentUser) throw new ApiError('Authentification requise.', 401);
    const data = body.data as SiteConfigurationData;
    const bd = calculatePriceBreakdown(data, db.pricingTiers, db.designs, db.features);
    const cfg: SavedConfiguration = {
      id: (db.configurations[0]?.id || 0) + db.configurations.length + 1,
      userId: currentUser.id,
      name: String(body.name || data.company.companyName || 'Projet sur mesure'),
      status: 'draft',
      data,
      estimatedTotal: bd.estimatedTotal,
      recommendedTier: bd.recommendedTier.slug,
      createdAt: now,
      updatedAt: now,
    };
    db.configurations.unshift(cfg);
    logAct(db, currentUser.id, 'config_saved', `Configuration sauvegardée : ${cfg.name}`);
    saveDb(db);
    return { configuration: cfg } as unknown as T;
  }

  if (path === '/api/client/quotes' && method === 'POST') {
    if (!currentUser) throw new ApiError('Authentification requise.', 401);
    const data = body.data as SiteConfigurationData;
    const bd = calculatePriceBreakdown(data, db.pricingTiers, db.designs, db.features);
    const cfgId = Number(body.configurationId) || Date.now();
    const existingCfg = db.configurations.find(
      (c) => c.id === cfgId && c.userId === currentUser.id
    );
    const projectName = String(body.projectName || data.company.companyName || 'Projet Web');

    let finalCfgId = cfgId;
    if (existingCfg) {
      existingCfg.status = 'quoted';
      existingCfg.data = data;
      existingCfg.estimatedTotal = bd.estimatedTotal;
      existingCfg.updatedAt = now;
    } else {
      finalCfgId = db.configurations.length + 1;
      db.configurations.unshift({
        id: finalCfgId,
        userId: currentUser.id,
        name: projectName,
        status: 'quoted',
        data,
        estimatedTotal: bd.estimatedTotal,
        recommendedTier: bd.recommendedTier.slug,
        createdAt: now,
        updatedAt: now,
      });
    }

    const qId = db.quotes.length + 1;
    const reference = `DEV-${new Date().getFullYear()}-${String(qId).padStart(4, '0')}`;
    const quote: QuoteRecord = {
      id: qId,
      reference,
      userId: currentUser.id,
      userEmail: currentUser.email,
      userName: currentUser.fullName,
      configurationId: finalCfgId,
      projectName,
      configSnapshot: data,
      estimatedTotal: bd.estimatedTotal,
      finalPrice: null,
      clientMessage: String(body.clientMessage || ''),
      desiredDeadline: String(body.desiredDeadline || ''),
      adminProposalNote: '',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    db.quotes.unshift(quote);
    logAct(db, currentUser.id, 'quote_requested', `Demande de devis envoyée (${reference})`);
    saveDb(db);
    return { quote, configurationId: finalCfgId } as unknown as T;
  }

  const acceptMatch = path.match(/^\/api\/client\/quotes\/(\d+)\/accept$/);
  if (acceptMatch && method === 'POST') {
    if (!currentUser) throw new ApiError('Authentification requise.', 401);
    const qId = Number(acceptMatch[1]);
    const quote = db.quotes.find((q) => q.id === qId && q.userId === currentUser.id);
    if (!quote) throw new ApiError('Devis introuvable.', 404);
    quote.status = 'accepted';
    quote.updatedAt = now;

    const cfg = db.configurations.find((c) => c.id === quote.configurationId);
    if (cfg) cfg.status = 'ordered';

    const ordId = db.orders.length + 1;
    const reference = `CMD-${new Date().getFullYear()}-${String(ordId).padStart(4, '0')}`;
    const order: OrderRecord = {
      id: ordId,
      reference,
      userId: currentUser.id,
      userEmail: currentUser.email,
      userName: currentUser.fullName,
      quoteId: quote.id,
      configurationId: quote.configurationId,
      projectName: quote.projectName,
      configSnapshot: quote.configSnapshot,
      amount: quote.finalPrice !== null ? quote.finalPrice : quote.estimatedTotal,
      orderStatus: 'awaiting_kickoff',
      paymentStatus: 'unconfigured_pending',
      progressPercent: 15,
      stagingUrl: '',
      deliveryNotes: '',
      stripeSessionId: null,
      createdAt: now,
      updatedAt: now,
    };
    db.orders.unshift(order);
    logAct(db, currentUser.id, 'quote_accepted', `Commande ${reference} créée`);
    saveDb(db);
    return { order } as unknown as T;
  }

  const orderDocMatch = path.match(/^\/api\/client\/orders\/(\d+)\/documents$/);
  if (orderDocMatch && method === 'POST') {
    if (!currentUser) throw new ApiError('Authentification requise.', 401);
    const ord = db.orders.find(
      (o) => o.id === Number(orderDocMatch[1]) && o.userId === currentUser.id
    );
    if (!ord) throw new ApiError('Commande introuvable.', 404);
    ord.configSnapshot.company.documents = [
      ...(ord.configSnapshot.company.documents || []),
      ...(body.documents || []),
    ];
    saveDb(db);
    return { order: ord } as unknown as T;
  }

  const checkoutMatch = path.match(/^\/api\/client\/orders\/(\d+)\/checkout$/);
  if (checkoutMatch && method === 'POST') {
    throw new ApiError(
      'Le module de paiement Stripe nécessite un serveur backend avec STRIPE_SECRET_KEY activée. Aucun paiement réel n’est simulé.',
      409,
      'STRIPE_NOT_CONFIGURED'
    );
  }

  // Admin routes
  if (path.startsWith('/api/admin')) {
    if (!currentUser || currentUser.role !== 'admin') {
      throw new ApiError('Accès réservé à l’administrateur.', 403);
    }

    if (path === '/api/admin/overview' && method === 'GET') {
      return {
        clients: db.users.map(stripPassword),
        configurations: db.configurations.map((c) => {
          const u = db.users.find((usr) => usr.id === c.userId);
          return { ...c, userEmail: u?.email || '', userName: u?.fullName || '' };
        }),
        quotes: db.quotes,
        orders: db.orders,
        notes: db.notes,
        stripeStatus: {
          configured: false,
          publishableKey: null,
          webhookConfigured: false,
          mode: 'unconfigured',
        },
      } as unknown as T;
    }

    const admQuote = path.match(/^\/api\/admin\/quotes\/(\d+)$/);
    if (admQuote && method === 'PUT') {
      const q = db.quotes.find((item) => item.id === Number(admQuote[1]));
      if (!q) throw new ApiError('Devis introuvable.', 404);
      q.status = body.status || q.status;
      q.finalPrice = body.finalPrice;
      q.adminProposalNote = String(body.adminProposalNote ?? q.adminProposalNote);
      q.updatedAt = now;
      saveDb(db);
      return { ok: true } as unknown as T;
    }

    const admOrder = path.match(/^\/api\/admin\/orders\/(\d+)$/);
    if (admOrder && method === 'PUT') {
      const o = db.orders.find((item) => item.id === Number(admOrder[1]));
      if (!o) throw new ApiError('Commande introuvable.', 404);
      o.orderStatus = body.orderStatus || o.orderStatus;
      o.paymentStatus = body.paymentStatus || o.paymentStatus;
      o.progressPercent = Number(body.progressPercent ?? o.progressPercent);
      o.stagingUrl = String(body.stagingUrl ?? o.stagingUrl);
      o.deliveryNotes = String(body.deliveryNotes ?? o.deliveryNotes);
      o.updatedAt = now;
      saveDb(db);
      return { ok: true } as unknown as T;
    }

    if (path === '/api/admin/notes' && method === 'POST') {
      const note: InternalNote = {
        id: Date.now(),
        entityType: body.entityType,
        entityId: Number(body.entityId),
        authorName: currentUser.fullName,
        content: String(body.content || ''),
        createdAt: now,
      };
      db.notes.unshift(note);
      saveDb(db);
      return { note } as unknown as T;
    }

    const delNote = path.match(/^\/api\/admin\/notes\/(\d+)$/);
    if (delNote && method === 'DELETE') {
      db.notes = db.notes.filter((n) => n.id !== Number(delNote[1]));
      saveDb(db);
      return { ok: true } as unknown as T;
    }

    if (path === '/api/admin/settings' && method === 'PUT') {
      db.settings = { ...db.settings, ...body };
      saveDb(db);
      return { settings: db.settings } as unknown as T;
    }

    if (path === '/api/admin/notifications/test' && method === 'POST') {
      return {
        webhookSent: false,
        emailSent: false,
        details: 'Les webhooks/e-mails temps réel nécessitent l’exécution sur votre serveur Node (Render).',
      } as unknown as T;
    }

    if (path === '/api/admin/pricing' && method === 'PUT') {
      db.pricingTiers = body.tiers;
      saveDb(db);
      return { pricingTiers: db.pricingTiers } as unknown as T;
    }

    if (path === '/api/admin/features' && method === 'POST') {
      const slug = `custom-${Date.now()}`;
      db.features.push({
        slug,
        name: String(body.name),
        category: body.category || 'interaction',
        description: String(body.description || ''),
        price: Number(body.price || 0),
        includedInBase: Boolean(body.includedInBase),
        enabled: true,
        sortOrder: db.features.length + 1,
      });
      saveDb(db);
      return { features: db.features } as unknown as T;
    }

    const featMatch = path.match(/^\/api\/admin\/features\/([^/]+)$/);
    if (featMatch && method === 'PUT') {
      const f = db.features.find((item) => item.slug === featMatch[1]);
      if (f) Object.assign(f, body);
      saveDb(db);
      return { features: db.features } as unknown as T;
    }

    const desMatch = path.match(/^\/api\/admin\/designs\/([^/]+)$/);
    if (desMatch && method === 'PUT') {
      const d = db.designs.find((item) => item.id === desMatch[1]);
      if (d) Object.assign(d, body);
      saveDb(db);
      return { designs: db.designs } as unknown as T;
    }

    if (path === '/api/admin/faqs' && method === 'POST') {
      db.faqs.push({
        id: Date.now(),
        question: String(body.question),
        answer: String(body.answer),
        sortOrder: db.faqs.length + 1,
      });
      saveDb(db);
      return { faqs: db.faqs } as unknown as T;
    }

    const faqDel = path.match(/^\/api\/admin\/faqs\/(\d+)$/);
    if (faqDel && method === 'DELETE') {
      db.faqs = db.faqs.filter((f) => f.id !== Number(faqDel[1]));
      saveDb(db);
      return { faqs: db.faqs } as unknown as T;
    }

    if (path === '/api/admin/showcase' && method === 'POST') {
      db.showcase.push({
        id: Date.now(),
        title: String(body.title),
        clientSector: String(body.clientSector || 'Secteur professionnel'),
        summary: String(body.summary || ''),
        siteType: body.siteType || 'vitrine',
        designStyle: body.designStyle || 'moderne',
        accentColor: '#6366F1',
        bgColor: '#0B0F19',
        metrics: 'Architecture sur mesure',
        featuresUsed: ['contact-form'],
      });
      saveDb(db);
      return { showcase: db.showcase } as unknown as T;
    }

    const showDel = path.match(/^\/api\/admin\/showcase\/(\d+)$/);
    if (showDel && method === 'DELETE') {
      db.showcase = db.showcase.filter((s) => s.id !== Number(showDel[1]));
      saveDb(db);
      return { showcase: db.showcase } as unknown as T;
    }
  }

  throw new ApiError('Point d’accès introuvable.', 404);
}

export async function handleStaticUploads(
  files: FileList | File[],
  category: UploadedDocument['category']
): Promise<UploadedDocument[]> {
  const readAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Impossible de lire le fichier.'));
      reader.readAsDataURL(file);
    });

  const out: UploadedDocument[] = [];
  for (const file of Array.from(files)) {
    const dataUrl = await readAsDataUrl(file);
    out.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      originalName: file.name,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      url: dataUrl,
      category,
      uploadedAt: new Date().toISOString(),
    });
  }
  return out;
}
