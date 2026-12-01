import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_DESIGN_TEMPLATES,
  DEFAULT_FAQ_ITEMS,
  DEFAULT_FEATURES_CATALOG,
  DEFAULT_PRICING_TIERS,
  DEFAULT_SHOWCASE_PROJECTS,
  DEFAULT_SITE_SETTINGS,
} from '../../shared/defaults';
import type {
  ClientReview,
  DemoSiteRecord,
  DesignTemplate,
  FaqItem,
  FeatureCatalogItem,
  PricingTier,
  ShowcaseProject,
  SiteConfigurationData,
  SiteSettings,
} from '../../shared/types';

const DATA_DIR = path.resolve(process.env.DATA_DIR?.trim() || path.join(process.cwd(), 'data'));
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'platform.sqlite');
export const db = new DatabaseSync(DB_PATH);

export function initDatabase(): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pricing_tiers (
      slug TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS features_catalog (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      included_in_base INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS design_templates (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS faq_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS showcase_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      data_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'admin')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS configurations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'quoted', 'ordered')),
      data_json TEXT NOT NULL,
      estimated_total REAL NOT NULL DEFAULT 0,
      recommended_tier TEXT NOT NULL DEFAULT 'essentiel',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS crm_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'prospect' CHECK (status IN ('prospect', 'client', 'inactive')),
      lead_source TEXT NOT NULL DEFAULT '',
      next_follow_up TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_crm_contacts_user_updated
      ON crm_contacts(user_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS uploaded_files (
      file_name TEXT PRIMARY KEY,
      access_token_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      configuration_id INTEGER NOT NULL REFERENCES configurations(id) ON DELETE CASCADE,
      project_name TEXT NOT NULL,
      config_snapshot_json TEXT NOT NULL,
      estimated_total REAL NOT NULL DEFAULT 0,
      final_price REAL,
      client_message TEXT NOT NULL DEFAULT '',
      desired_deadline TEXT NOT NULL DEFAULT '',
      admin_proposal_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'sent', 'accepted', 'declined')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
      configuration_id INTEGER NOT NULL REFERENCES configurations(id) ON DELETE CASCADE,
      project_name TEXT NOT NULL,
      config_snapshot_json TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      order_status TEXT NOT NULL DEFAULT 'awaiting_kickoff',
      payment_status TEXT NOT NULL DEFAULT 'unconfigured_pending',
      progress_percent INTEGER NOT NULL DEFAULT 10,
      staging_url TEXT NOT NULL DEFAULT '',
      delivery_notes TEXT NOT NULL DEFAULT '',
      payment_link_url TEXT NOT NULL DEFAULT '',
      stripe_session_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS platform_expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      vendor TEXT NOT NULL DEFAULT '',
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      incurred_on TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_platform_expenses_date ON platform_expenses(incurred_on DESC);

    CREATE TABLE IF NOT EXISTS project_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
      due_date TEXT NOT NULL DEFAULT '',
      visible_to_client INTEGER NOT NULL DEFAULT 0 CHECK (visible_to_client IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_project_tasks_order_due ON project_tasks(order_id, due_date, status);

    CREATE TABLE IF NOT EXISTS consultation_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requested_at TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'declined')),
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_consultation_requests_user_date ON consultation_requests(user_id, requested_at);

    CREATE TABLE IF NOT EXISTS internal_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('quote', 'order', 'client')),
      entity_id INTEGER NOT NULL,
      author_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action_type TEXT NOT NULL,
      title TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      entity_ref TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_migrations (
      key TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS demo_sites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      quote_id INTEGER,
      order_id INTEGER,
      project_name TEXT NOT NULL,
      domain_root TEXT NOT NULL,
      domain_ext TEXT NOT NULL DEFAULT '.fr',
      final_domain_url TEXT NOT NULL DEFAULT '',
      external_test_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      duration_hours INTEGER NOT NULL DEFAULT 48,
      expires_at TEXT NOT NULL,
      config_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS client_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER UNIQUE,
      author_name TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      rating INTEGER NOT NULL DEFAULT 5,
      comment TEXT NOT NULL,
      domain_chosen TEXT NOT NULL DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 1,
      visible INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
  `);

  const crmColumns = new Set(
    (db.prepare(`PRAGMA table_info(crm_contacts)`).all() as { name: string }[]).map((column) => column.name)
  );
  if (!crmColumns.has('lead_source')) db.exec(`ALTER TABLE crm_contacts ADD COLUMN lead_source TEXT NOT NULL DEFAULT ''`);
  if (!crmColumns.has('next_follow_up')) db.exec(`ALTER TABLE crm_contacts ADD COLUMN next_follow_up TEXT NOT NULL DEFAULT ''`);
  const taskColumns = new Set(
    (db.prepare(`PRAGMA table_info(project_tasks)`).all() as { name: string }[]).map((column) => column.name)
  );
  if (!taskColumns.has('visible_to_client')) db.exec(`ALTER TABLE project_tasks ADD COLUMN visible_to_client INTEGER NOT NULL DEFAULT 0 CHECK (visible_to_client IN (0, 1))`);

  const now = new Date().toISOString();

  // Seed Site Settings
  const settingsRow = db.prepare(`SELECT id FROM site_settings WHERE id = 1`).get();
  if (!settingsRow) {
    db.prepare(`INSERT INTO site_settings (id, data_json, updated_at) VALUES (1, ?, ?)`).run(
      JSON.stringify(DEFAULT_SITE_SETTINGS),
      now
    );
  }

  // Seed Pricing Tiers
  const tierCount = (db.prepare(`SELECT COUNT(*) as c FROM pricing_tiers`).get() as { c: number }).c;
  if (tierCount === 0) {
    const stmt = db.prepare(
      `INSERT INTO pricing_tiers (slug, data_json, sort_order) VALUES (?, ?, ?)`
    );
    DEFAULT_PRICING_TIERS.forEach((tier, index) => {
      stmt.run(tier.slug, JSON.stringify(tier), index + 1);
    });
  }

  // Seed Features Catalog
  const featCount = (db.prepare(`SELECT COUNT(*) as c FROM features_catalog`).get() as { c: number }).c;
  if (featCount === 0) {
    const stmt = db.prepare(
      `INSERT INTO features_catalog (slug, name, category, description, price, included_in_base, enabled, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    DEFAULT_FEATURES_CATALOG.forEach((f) => {
      stmt.run(
        f.slug,
        f.name,
        f.category,
        f.description,
        f.price,
        f.includedInBase ? 1 : 0,
        f.enabled ? 1 : 0,
        f.sortOrder
      );
    });
  }

  // Seed Design Templates
  const designCount = (db.prepare(`SELECT COUNT(*) as c FROM design_templates`).get() as { c: number }).c;
  if (designCount === 0) {
    const stmt = db.prepare(
      `INSERT INTO design_templates (id, data_json, sort_order) VALUES (?, ?, ?)`
    );
    DEFAULT_DESIGN_TEMPLATES.forEach((design, idx) => {
      stmt.run(design.id, JSON.stringify(design), idx + 1);
    });
  }

  // Seed FAQs
  const faqCount = (db.prepare(`SELECT COUNT(*) as c FROM faq_items`).get() as { c: number }).c;
  if (faqCount === 0) {
    const stmt = db.prepare(
      `INSERT INTO faq_items (question, answer, sort_order) VALUES (?, ?, ?)`
    );
    DEFAULT_FAQ_ITEMS.forEach((faq) => {
      stmt.run(faq.question, faq.answer, faq.sortOrder);
    });
  }

  // Seed Showcase Projects
  const showcaseCount = (db.prepare(`SELECT COUNT(*) as c FROM showcase_projects`).get() as { c: number }).c;
  if (showcaseCount === 0) {
    const stmt = db.prepare(
      `INSERT INTO showcase_projects (data_json, sort_order) VALUES (?, ?)`
    );
    DEFAULT_SHOWCASE_PROJECTS.forEach((proj, idx) => {
      stmt.run(JSON.stringify(proj), idx + 1);
    });
  }

  // One-time migration to apply the -75% vs market pricing across existing databases
  const migRow = db
    .prepare(`SELECT key FROM app_migrations WHERE key = 'pricing_v2_75_percent_off'`)
    .get();
  if (!migRow) {
    const tierStmt = db.prepare(
      `INSERT OR REPLACE INTO pricing_tiers (slug, data_json, sort_order) VALUES (?, ?, ?)`
    );
    DEFAULT_PRICING_TIERS.forEach((tier, idx) => {
      tierStmt.run(tier.slug, JSON.stringify(tier), idx + 1);
    });

    const featUpdate = db.prepare(`UPDATE features_catalog SET price = ? WHERE slug = ?`);
    DEFAULT_FEATURES_CATALOG.forEach((f) => {
      featUpdate.run(f.price, f.slug);
    });

    const designUpdate = db.prepare(`UPDATE design_templates SET data_json = ? WHERE id = ?`);
    DEFAULT_DESIGN_TEMPLATES.forEach((d) => {
      designUpdate.run(JSON.stringify(d), d.id);
    });

    const currentSettings = getSiteSettings();
    db.prepare(`UPDATE site_settings SET data_json = ?, updated_at = ? WHERE id = 1`).run(
      JSON.stringify({
        ...currentSettings,
        pricingDisclaimer: DEFAULT_SITE_SETTINGS.pricingDisclaimer,
      }),
      now
    );

    db.prepare(`INSERT INTO app_migrations (key, applied_at) VALUES ('pricing_v2_75_percent_off', ?)`).run(
      now
    );
  }

  // Sync any newly added website options/features into existing databases without overwriting admin edits
  const migV3 = db
    .prepare(`SELECT key FROM app_migrations WHERE key = 'features_v3_expanded_options'`)
    .get();
  if (!migV3) {
    const insertMissingFeat = db.prepare(
      `INSERT OR IGNORE INTO features_catalog (slug, name, category, description, price, included_in_base, enabled, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    DEFAULT_FEATURES_CATALOG.forEach((f) => {
      insertMissingFeat.run(
        f.slug,
        f.name,
        f.category,
        f.description,
        f.price,
        f.includedInBase ? 1 : 0,
        f.enabled ? 1 : 0,
        f.sortOrder
      );
    });
    db.prepare(
      `INSERT INTO app_migrations (key, applied_at) VALUES ('features_v3_expanded_options', ?)`
    ).run(now);
  }

  // Add new signature options without overwriting prices or settings changed by the owner.
  if (!db.prepare(`SELECT key FROM app_migrations WHERE key = 'signature_visual_options_v1'`).get()) {
    const insert = db.prepare(`INSERT OR IGNORE INTO features_catalog
      (slug, name, category, description, price, included_in_base, enabled, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const f of DEFAULT_FEATURES_CATALOG.filter((item) =>
      ['hero-video-hd', '3d-interactive-cards', 'parallax-immersive'].includes(item.slug))) {
      insert.run(f.slug, f.name, f.category, f.description, f.price, f.includedInBase ? 1 : 0, f.enabled ? 1 : 0, f.sortOrder);
    }
    db.prepare(`INSERT INTO app_migrations (key, applied_at) VALUES ('signature_visual_options_v1', ?)`).run(now);
  }

  // Migration v4: Add .fr (12€) and .com (18€) domain options + update domain-setup label
  const migV4 = db
    .prepare(`SELECT key FROM app_migrations WHERE key = 'domains_v4_fr_com_demo'`)
    .get();
  if (!migV4) {
    const upsertDomainFeat = db.prepare(
      `INSERT OR REPLACE INTO features_catalog (slug, name, category, description, price, included_in_base, enabled, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    DEFAULT_FEATURES_CATALOG.filter((f) =>
      ['domain-fr', 'domain-com', 'domain-setup'].includes(f.slug)
    ).forEach((f) => {
      upsertDomainFeat.run(
        f.slug,
        f.name,
        f.category,
        f.description,
        f.price,
        f.includedInBase ? 1 : 0,
        f.enabled ? 1 : 0,
        f.sortOrder
      );
    });
    db.prepare(
      `INSERT INTO app_migrations (key, applied_at) VALUES ('domains_v4_fr_com_demo', ?)`
    ).run(now);
  }

  // Migration v5: Refonte professionnelle — transparence tarifaire, 8 FAQ complètes et démonstrations clairement identifiées
  const migV5 = db
    .prepare(`SELECT key FROM app_migrations WHERE key = 'professional_refonte_v5'`)
    .get();
  if (!migV5) {
    // Update pricing tier badges/marketRef without overwriting custom basePrice set by Admin
    const existingTiers = getPricingTiers();
    const tierUpdateStmt = db.prepare(
      `UPDATE pricing_tiers SET data_json = ? WHERE slug = ?`
    );
    DEFAULT_PRICING_TIERS.forEach((defTier) => {
      const existing = existingTiers.find((t) => t.slug === defTier.slug);
      const merged: PricingTier = existing
        ? {
            ...defTier,
            basePrice: existing.basePrice,
            includedPages: existing.includedPages,
            extraPagePrice: existing.extraPagePrice,
            deliveryWeeks: existing.deliveryWeeks,
            marketReferencePrice: existing.basePrice,
          }
        : defTier;
      tierUpdateStmt.run(JSON.stringify(merged), defTier.slug);
    });

    // Update settings disclaimer & subtitle while preserving custom contact/webhook settings
    const curSettings = getSiteSettings();
    db.prepare(`UPDATE site_settings SET data_json = ?, updated_at = ? WHERE id = 1`).run(
      JSON.stringify({
        ...curSettings,
        brandTagline: DEFAULT_SITE_SETTINGS.brandTagline,
        heroSubtitle: DEFAULT_SITE_SETTINGS.heroSubtitle,
        heroBadge: DEFAULT_SITE_SETTINGS.heroBadge,
        pricingDisclaimer: DEFAULT_SITE_SETTINGS.pricingDisclaimer,
        footerLegalNote: DEFAULT_SITE_SETTINGS.footerLegalNote,
      }),
      now
    );

    // Refresh FAQs if still on initial 5 seeded items
    const currentFaqCount = (
      db.prepare(`SELECT COUNT(*) as c FROM faq_items`).get() as { c: number }
    ).c;
    if (currentFaqCount <= 5) {
      db.prepare(`DELETE FROM faq_items`).run();
      const insertFaq = db.prepare(
        `INSERT INTO faq_items (question, answer, sort_order) VALUES (?, ?, ?)`
      );
      DEFAULT_FAQ_ITEMS.forEach((faq) => {
        insertFaq.run(faq.question, faq.answer, faq.sortOrder);
      });
    }

    // Refresh showcase projects if still on initial 4 seeded items with sample metrics
    const currentShowcaseCount = (
      db.prepare(`SELECT COUNT(*) as c FROM showcase_projects`).get() as { c: number }
    ).c;
    if (currentShowcaseCount <= 4) {
      db.prepare(`DELETE FROM showcase_projects`).run();
      const insertShow = db.prepare(
        `INSERT INTO showcase_projects (data_json, sort_order) VALUES (?, ?)`
      );
      DEFAULT_SHOWCASE_PROJECTS.forEach((proj, idx) => {
        insertShow.run(JSON.stringify(proj), idx + 1);
      });
    }

    db.prepare(
      `INSERT INTO app_migrations (key, applied_at) VALUES ('professional_refonte_v5', ?)`
    ).run(now);
  }

  // Ensure orders.payment_link_url exists on upgraded databases
  const orderColumns = db.prepare(`PRAGMA table_info(orders)`).all() as { name: string }[];
  if (!orderColumns.some((c) => c.name === 'payment_link_url')) {
    db.prepare(`ALTER TABLE orders ADD COLUMN payment_link_url TEXT NOT NULL DEFAULT ''`).run();
  }

  // Migration v6: Owner identity (greg.0110@icloud.com), remove fake contact placeholders, and enable Card -> Kraken settlement options
  const ownerKrakenMig = db
    .prepare(`SELECT key FROM app_migrations WHERE key = 'owner_kraken_setup_v6'`)
    .get();
  if (!ownerKrakenMig) {
    const cur = getSiteSettings();
    const isOldEmail =
      !cur.contactEmail ||
      cur.contactEmail === 'contact@atelier-vecteur.fr' ||
      cur.contactEmail === 'direction@atelier-vecteur.fr';
    const isOldPhone =
      cur.contactPhone === '+33 (0)1 86 95 42 10' || cur.contactPhone === '01 86 95 42 10';
    const isOldAddress =
      !cur.contactAddress ||
      cur.contactAddress.includes('Faubourg Saint-Honoré') ||
      cur.contactAddress.includes('Paris •');

    const updatedSettings: SiteSettings = {
      ...DEFAULT_SITE_SETTINGS,
      ...cur,
      contactEmail: isOldEmail ? 'greg.0110@icloud.com' : cur.contactEmail,
      contactPhone: isOldPhone ? '' : cur.contactPhone,
      contactAddress: isOldAddress
        ? 'France — Conception & accompagnement à distance'
        : cur.contactAddress,
      notificationEmailTo: cur.notificationEmailTo?.trim()
        ? cur.notificationEmailTo
        : 'greg.0110@icloud.com',
      paymentCardCheckoutUrl: cur.paymentCardCheckoutUrl ?? '',
      paymentCardProviderLabel:
        cur.paymentCardProviderLabel || DEFAULT_SITE_SETTINGS.paymentCardProviderLabel,
      paymentSepaIban: cur.paymentSepaIban ?? '',
      paymentSepaBic: cur.paymentSepaBic ?? '',
      paymentSepaBeneficiary: cur.paymentSepaBeneficiary ?? '',
      paymentCryptoEnabled: cur.paymentCryptoEnabled ?? true,
      paymentCryptoAsset: cur.paymentCryptoAsset || DEFAULT_SITE_SETTINGS.paymentCryptoAsset,
      paymentCryptoNetwork: cur.paymentCryptoNetwork || DEFAULT_SITE_SETTINGS.paymentCryptoNetwork,
      paymentCryptoAddress: cur.paymentCryptoAddress ?? '',
      paymentInstructionsNote:
        cur.paymentInstructionsNote || DEFAULT_SITE_SETTINGS.paymentInstructionsNote,
    };

    db.prepare(`UPDATE site_settings SET data_json = ?, updated_at = ? WHERE id = 1`).run(
      JSON.stringify(updatedSettings),
      now
    );

    const paymentFaq = DEFAULT_FAQ_ITEMS.find((f) => f.sortOrder === 8);
    if (paymentFaq) {
      db.prepare(`UPDATE faq_items SET answer = ? WHERE question = ?`).run(
        paymentFaq.answer,
        paymentFaq.question
      );
    }

    db.prepare(
      `INSERT INTO app_migrations (key, applied_at) VALUES ('owner_kraken_setup_v6', ?)`
    ).run(now);
  }

  // Migration v7: Pre-configure owner's Kraken USDC deposit address (0x754c9e32aad69EcB875f6818d1d98F0D3cD33f74)
  const krakenWalletMig = db
    .prepare(`SELECT key FROM app_migrations WHERE key = 'kraken_wallet_configured_v7'`)
    .get();
  if (!krakenWalletMig) {
    const cur = getSiteSettings();
    const updatedSettings: SiteSettings = {
      ...cur,
      paymentCryptoEnabled: true,
      paymentCryptoAsset: cur.paymentCryptoAddress?.trim() ? cur.paymentCryptoAsset : 'USDC',
      paymentCryptoNetwork: cur.paymentCryptoAddress?.trim()
        ? cur.paymentCryptoNetwork
        : 'Polygon',
      paymentCryptoAddress: cur.paymentCryptoAddress?.trim()
        ? cur.paymentCryptoAddress
        : '0x754c9e32aad69EcB875f6818d1d98F0D3cD33f74',
    };
    db.prepare(`UPDATE site_settings SET data_json = ?, updated_at = ? WHERE id = 1`).run(
      JSON.stringify(updatedSettings),
      now
    );
    db.prepare(
      `INSERT INTO app_migrations (key, applied_at) VALUES ('kraken_wallet_configured_v7', ?)`
    ).run(now);
  }

  // Ensure new validation/tracking columns exist on orders
  const orderCols = new Set(
    (db.prepare(`PRAGMA table_info(orders)`).all() as { name: string }[]).map((c) => c.name)
  );
  if (!orderCols.has('payment_link_url')) {
    db.exec(`ALTER TABLE orders ADD COLUMN payment_link_url TEXT NOT NULL DEFAULT ''`);
  }
  if (!orderCols.has('access_token')) {
    db.exec(`ALTER TABLE orders ADD COLUMN access_token TEXT NOT NULL DEFAULT ''`);
  }
  if (!orderCols.has('live_url')) {
    db.exec(`ALTER TABLE orders ADD COLUMN live_url TEXT NOT NULL DEFAULT ''`);
  }
  if (!orderCols.has('test_vote')) {
    db.exec(`ALTER TABLE orders ADD COLUMN test_vote TEXT NOT NULL DEFAULT 'none'`);
  }
  if (!orderCols.has('client_feedback')) {
    db.exec(`ALTER TABLE orders ADD COLUMN client_feedback TEXT NOT NULL DEFAULT ''`);
  }
  if (!orderCols.has('client_feedback_at')) {
    db.exec(`ALTER TABLE orders ADD COLUMN client_feedback_at TEXT`);
  }

  // Backfill access_token for any existing orders
  const missingTokens = db
    .prepare(`SELECT id FROM orders WHERE access_token IS NULL OR access_token = ''`)
    .all() as { id: number }[];
  if (missingTokens.length > 0) {
    const updToken = db.prepare(`UPDATE orders SET access_token = ? WHERE id = ?`);
    for (const row of missingTokens) {
      updToken.run(crypto.randomBytes(18).toString('hex'), row.id);
    }
  }

  // Ensure domain-net feature exists in catalog
  const domainNetFeat = DEFAULT_FEATURES_CATALOG.find((f) => f.slug === 'domain-net');
  if (domainNetFeat) {
    db.prepare(
      `INSERT OR IGNORE INTO features_catalog (slug, name, category, description, price, included_in_base, enabled, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      domainNetFeat.slug,
      domainNetFeat.name,
      domainNetFeat.category,
      domainNetFeat.description,
      domainNetFeat.price,
      domainNetFeat.includedInBase ? 1 : 0,
      domainNetFeat.enabled ? 1 : 0,
      domainNetFeat.sortOrder
    );
  }
}

export function getSiteSettings(): SiteSettings {
  const row = db.prepare(`SELECT data_json FROM site_settings WHERE id = 1`).get() as
    | { data_json: string }
    | undefined;
  if (!row) return DEFAULT_SITE_SETTINGS;
  return { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(row.data_json) };
}

export function getPricingTiers(): PricingTier[] {
  const rows = db
    .prepare(`SELECT data_json FROM pricing_tiers ORDER BY sort_order ASC`)
    .all() as { data_json: string }[];
  return rows.map((r) => JSON.parse(r.data_json) as PricingTier);
}

export function getFeaturesCatalog(): FeatureCatalogItem[] {
  const rows = db
    .prepare(`SELECT * FROM features_catalog ORDER BY sort_order ASC, name ASC`)
    .all() as {
    slug: string;
    name: string;
    category: FeatureCatalogItem['category'];
    description: string;
    price: number;
    included_in_base: number;
    enabled: number;
    sort_order: number;
  }[];
  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    category: r.category,
    description: r.description,
    price: r.price,
    includedInBase: Boolean(r.included_in_base),
    enabled: Boolean(r.enabled),
    sortOrder: r.sort_order,
  }));
}

export function getDesignTemplates(): DesignTemplate[] {
  const rows = db
    .prepare(`SELECT data_json FROM design_templates ORDER BY sort_order ASC`)
    .all() as { data_json: string }[];
  return rows.map((r) => JSON.parse(r.data_json) as DesignTemplate);
}

export function getFaqItems(): FaqItem[] {
  return db
    .prepare(`SELECT id, question, answer, sort_order as sortOrder FROM faq_items ORDER BY sort_order ASC, id ASC`)
    .all() as unknown as FaqItem[];
}

export function getShowcaseProjects(): ShowcaseProject[] {
  const rows = db
    .prepare(`SELECT id, data_json FROM showcase_projects ORDER BY sort_order ASC, id ASC`)
    .all() as { id: number; data_json: string }[];
  return rows.map((r) => {
    const parsed = JSON.parse(r.data_json) as ShowcaseProject;
    return { ...parsed, id: r.id };
  });
}

export function isAdminInitialized(): boolean {
  const row = db
    .prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'admin'`)
    .get() as { c: number };
  return row.c > 0;
}

export function logUserActivity(
  userId: number,
  actionType: string,
  title: string,
  details = '',
  entityRef = ''
): void {
  db.prepare(
    `INSERT INTO activity_logs (user_id, action_type, title, details, entity_ref, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(userId, actionType, title, details, entityRef, new Date().toISOString());
}

interface RawDemoRow {
  id: number;
  slug: string;
  quote_id: number | null;
  order_id: number | null;
  project_name: string;
  domain_root: string;
  domain_ext: '.fr' | '.com' | '.net' | '.org';
  final_domain_url: string;
  external_test_url: string;
  status: 'active' | 'expired' | 'permanent';
  duration_hours: number;
  expires_at: string;
  config_json: string;
  created_at: string;
  updated_at: string;
}

function mapDemoRow(r: RawDemoRow): DemoSiteRecord {
  return {
    id: r.id,
    slug: r.slug,
    quoteId: r.quote_id,
    orderId: r.order_id,
    projectName: r.project_name,
    domainRoot: r.domain_root,
    domainExt: r.domain_ext,
    finalDomainUrl: r.final_domain_url,
    externalTestUrl: r.external_test_url,
    status: r.status,
    durationHours: r.duration_hours,
    expiresAt: r.expires_at,
    configSnapshot: JSON.parse(r.config_json) as SiteConfigurationData,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function getAllDemoSites(): DemoSiteRecord[] {
  const rows = db
    .prepare(`SELECT * FROM demo_sites ORDER BY updated_at DESC`)
    .all() as unknown as RawDemoRow[];
  return rows.map(mapDemoRow);
}

export function getDemoSiteBySlug(slug: string): DemoSiteRecord | null {
  const row = db
    .prepare(`SELECT * FROM demo_sites WHERE slug = ?`)
    .get(slug.trim().toLowerCase()) as RawDemoRow | undefined;
  return row ? mapDemoRow(row) : null;
}

interface RawReviewRow {
  id: number;
  order_id: number | null;
  author_name: string;
  company_name: string;
  rating: number;
  comment: string;
  domain_chosen: string;
  verified: number;
  visible: number;
  created_at: string;
}

function mapReviewRow(r: RawReviewRow): ClientReview {
  return {
    id: r.id,
    orderId: r.order_id,
    authorName: r.author_name,
    companyName: r.company_name,
    rating: Number(r.rating || 5),
    comment: r.comment,
    domainChosen: r.domain_chosen || undefined,
    verified: Boolean(r.verified),
    visible: Boolean(r.visible),
    createdAt: r.created_at,
  };
}

export function getPublicReviews(): ClientReview[] {
  const rows = db
    .prepare(`SELECT * FROM client_reviews WHERE visible = 1 ORDER BY created_at DESC, id DESC`)
    .all() as unknown as RawReviewRow[];
  return rows.map(mapReviewRow);
}

export function getAllReviewsAdmin(): ClientReview[] {
  const rows = db
    .prepare(`SELECT * FROM client_reviews ORDER BY created_at DESC, id DESC`)
    .all() as unknown as RawReviewRow[];
  return rows.map(mapReviewRow);
}

export function upsertOrderReview(params: {
  orderId: number;
  authorName: string;
  companyName: string;
  rating: number;
  comment: string;
  domainChosen?: string;
}): ClientReview {
  const now = new Date().toISOString();
  const safeRating = Math.max(1, Math.min(5, Math.round(Number(params.rating) || 5)));
  const existing = db
    .prepare(`SELECT id FROM client_reviews WHERE order_id = ?`)
    .get(params.orderId) as { id: number } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE client_reviews
       SET author_name = ?, company_name = ?, rating = ?, comment = ?, domain_chosen = COALESCE(NULLIF(?, ''), domain_chosen), visible = 1
       WHERE id = ?`
    ).run(
      params.authorName.trim() || 'Client vérifié',
      params.companyName.trim(),
      safeRating,
      params.comment.trim(),
      (params.domainChosen || '').trim(),
      existing.id
    );
    const updated = db
      .prepare(`SELECT * FROM client_reviews WHERE id = ?`)
      .get(existing.id) as unknown as RawReviewRow;
    return mapReviewRow(updated);
  }

  const ins = db
    .prepare(
      `INSERT INTO client_reviews (order_id, author_name, company_name, rating, comment, domain_chosen, verified, visible, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?)`
    )
    .run(
      params.orderId,
      params.authorName.trim() || 'Client vérifié',
      params.companyName.trim(),
      safeRating,
      params.comment.trim(),
      (params.domainChosen || '').trim(),
      now
    );

  const created = db
    .prepare(`SELECT * FROM client_reviews WHERE id = ?`)
    .get(Number(ins.lastInsertRowid)) as unknown as RawReviewRow;
  return mapReviewRow(created);
}

