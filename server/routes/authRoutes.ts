import { Router } from 'express';
import {
  clearSessionCookie,
  createSession,
  hashPassword,
  requireAuth,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  verifyPassword,
} from '../auth';
import { db, getSiteSettings, isAdminInitialized, logUserActivity } from '../db/database';
import type { UserProfile } from '../../shared/types';

export const authRouter = Router();

export const OWNER_ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL || 'greg.0110@icloud.com'
)
  .trim()
  .toLowerCase();

function normalizeEmail(email: unknown): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

authRouter.get('/me', (req, res) => {
  res.json({
    user: req.user || null,
    adminInitialized: isAdminInitialized(),
  });
});

authRouter.post('/register', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const companyName = typeof req.body?.companyName === 'string' ? req.body.companyName.trim() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';

  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Veuillez renseigner une adresse e-mail valide.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Le mot de passe doit contenir au moins 8 caractères.' });
    return;
  }
  if (fullName.length < 2) {
    res.status(400).json({ error: 'Veuillez indiquer votre nom complet.' });
    return;
  }

  const existing = db
    .prepare(`SELECT id, role FROM users WHERE email = ?`)
    .get(email) as { id: number; role: 'client' | 'admin' } | undefined;

  const now = new Date().toISOString();
  const passwordHash = hashPassword(password);
  let userId: number;

  if (existing) {
    // Allow claiming an auto-created guest client record that has never had an authenticated session
    const hasEverLoggedIn = db
      .prepare(`SELECT token FROM sessions WHERE user_id = ? LIMIT 1`)
      .get(existing.id);
    if (existing.role === 'admin' || hasEverLoggedIn) {
      res.status(409).json({
        error: 'Un compte existe déjà avec cette adresse e-mail. Connectez-vous.',
      });
      return;
    }
    db.prepare(
      `UPDATE users SET password_hash = ?, full_name = ?, company_name = COALESCE(NULLIF(?, ''), company_name), phone = COALESCE(NULLIF(?, ''), phone) WHERE id = ?`
    ).run(passwordHash, fullName, companyName, phone, existing.id);
    userId = existing.id;
  } else {
    const insertResult = db
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, company_name, phone, role, created_at)
         VALUES (?, ?, ?, ?, ?, 'client', ?)`
      )
      .run(email, passwordHash, fullName, companyName, phone, now);
    userId = Number(insertResult.lastInsertRowid);
  }
  const { token } = createSession(userId);
  setSessionCookie(res, token);

  logUserActivity(userId, 'account_created', 'Création de votre espace client', `Compte créé pour ${email}`);

  const user: UserProfile = {
    id: userId,
    email,
    fullName,
    companyName,
    phone,
    role: 'client',
    createdAt: now,
  };

  res.status(201).json({ user });
});

authRouter.post('/setup-admin', (req, res) => {
  if (isAdminInitialized()) {
    res.status(403).json({
      error: 'Un compte administrateur est déjà configuré sur cette plateforme. Veuillez vous connecter.',
    });
    return;
  }

  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';

  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Adresse e-mail administrateur invalide.' });
    return;
  }
  if (email !== OWNER_ADMIN_EMAIL) {
    res.status(403).json({
      error: `Accès verrouillé : seule l’adresse propriétaire officielle (${OWNER_ADMIN_EMAIL}) est autorisée à activer l’administration.`,
    });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Le mot de passe administrateur doit comporter au moins 8 caractères.' });
    return;
  }
  if (fullName.length < 2) {
    res.status(400).json({ error: 'Veuillez renseigner le nom de l’administrateur.' });
    return;
  }

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email) as { id: number } | undefined;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(password);

  let userId: number;
  if (existing) {
    db.prepare(
      `UPDATE users SET password_hash = ?, full_name = ?, role = 'admin' WHERE id = ?`
    ).run(passwordHash, fullName, existing.id);
    userId = existing.id;
  } else {
    const result = db
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, company_name, phone, role, created_at)
         VALUES (?, ?, ?, 'Direction Plateforme', '', 'admin', ?)`
      )
      .run(email, passwordHash, fullName, now);
    userId = Number(result.lastInsertRowid);
  }

  const { token } = createSession(userId);
  setSessionCookie(res, token);

  const rawStripeKey =
    typeof req.body?.stripeSecretKey === 'string'
      ? req.body.stripeSecretKey.replace(/\\/g, '').trim()
      : '';
  if (
    rawStripeKey &&
    (rawStripeKey.startsWith('sk_live_') ||
      rawStripeKey.startsWith('rk_live_') ||
      rawStripeKey.startsWith('sk_test_') ||
      rawStripeKey.startsWith('rk_test_'))
  ) {
    const currentSettings = getSiteSettings();
    const nextSettings = {
      ...currentSettings,
      stripeSecretKey: rawStripeKey,
    };
    db.prepare(`UPDATE site_settings SET data_json = ?, updated_at = ? WHERE id = 1`).run(
      JSON.stringify(nextSettings),
      now
    );
  }

  logUserActivity(userId, 'admin_initialized', 'Initialisation de l’espace administrateur', email);

  const user: UserProfile = {
    id: userId,
    email,
    fullName,
    companyName: 'Direction Plateforme',
    phone: '',
    role: 'admin',
    createdAt: now,
  };

  res.status(201).json({ user, adminInitialized: true });
});

const OWNER_STRIPE_MERCHANT_ID = '51UhFTzJyg7KOu8Sz';

async function verifyOwnerStripeKey(candidateKey: string): Promise<boolean> {
  const clean = (candidateKey || '').replace(/\\/g, '').trim();
  if (
    !clean.startsWith(`rk_live_${OWNER_STRIPE_MERCHANT_ID}`) &&
    !clean.startsWith(`sk_live_${OWNER_STRIPE_MERCHANT_ID}`)
  ) {
    return false;
  }

  // Check if already saved locally (allows offline sandbox verification too)
  const saved = (getSiteSettings().stripeSecretKey || '').replace(/\\/g, '').trim();
  if (saved && saved.length > 30 && clean === saved) {
    return true;
  }

  // Verify live against Stripe API
  try {
    const resp = await fetch('https://api.stripe.com/v1/checkout/sessions?limit=1', {
      method: 'GET',
      headers: { Authorization: `Bearer ${clean}` },
    });
    return resp.ok;
  } catch {
    return false;
  }
}

authRouter.post('/patron-access', async (req, res) => {
  const rawSecret =
    typeof req.body?.secret === 'string' ? req.body.secret.replace(/\\/g, '').trim() : '';
  const personalPassword =
    typeof req.body?.personalPassword === 'string' ? req.body.personalPassword.trim() : '';

  if (!rawSecret) {
    res.status(400).json({
      error: 'Collez votre clé Stripe (rk_live_...) ou tapez votre mot de passe.',
    });
    return;
  }

  const now = new Date().toISOString();
  const isStripeKey = rawSecret.startsWith('rk_live_') || rawSecret.startsWith('sk_live_');

  if (isStripeKey) {
    const validStripe = await verifyOwnerStripeKey(rawSecret);
    if (!validStripe) {
      res.status(401).json({
        error: 'Clé Stripe non reconnue. Vérifiez que vous avez bien copié votre clé rk_live_...',
      });
      return;
    }

    // Save Stripe key automatically in site_settings
    const currentSettings = getSiteSettings();
    db.prepare(`UPDATE site_settings SET data_json = ?, updated_at = ? WHERE id = 1`).run(
      JSON.stringify({ ...currentSettings, stripeSecretKey: rawSecret }),
      now
    );

    // Ensure owner admin account exists & optionally store chosen easy password
    const existingAdmin = db
      .prepare(`SELECT id, password_hash FROM users WHERE email = ?`)
      .get(OWNER_ADMIN_EMAIL) as { id: number; password_hash: string } | undefined;

    const passToStore = personalPassword.length >= 4 ? personalPassword : rawSecret;
    let adminUserId: number;

    if (existingAdmin) {
      if (personalPassword.length >= 4) {
        db.prepare(`UPDATE users SET password_hash = ?, role = 'admin' WHERE id = ?`).run(
          hashPassword(personalPassword),
          existingAdmin.id
        );
      } else {
        db.prepare(`UPDATE users SET role = 'admin' WHERE id = ?`).run(existingAdmin.id);
      }
      adminUserId = existingAdmin.id;
    } else {
      const ins = db
        .prepare(
          `INSERT INTO users (email, password_hash, full_name, company_name, phone, role, created_at)
           VALUES (?, ?, 'Greg', 'Atelier Vecteur', '', 'admin', ?)`
        )
        .run(OWNER_ADMIN_EMAIL, hashPassword(passToStore), now);
      adminUserId = Number(ins.lastInsertRowid);
    }

    const { token } = createSession(adminUserId);
    setSessionCookie(res, token);

    const user: UserProfile = {
      id: adminUserId,
      email: OWNER_ADMIN_EMAIL,
      fullName: 'Greg',
      companyName: 'Atelier Vecteur',
      phone: '',
      role: 'admin',
      createdAt: now,
    };

    res.json({ user, adminInitialized: true, stripeActivated: true });
    return;
  }

  // Otherwise check existing admin password
  const adminRow = db
    .prepare(
      `SELECT id, email, password_hash, full_name, company_name, phone, role, created_at
       FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1`
    )
    .get() as
    | {
        id: number;
        email: string;
        password_hash: string;
        full_name: string;
        company_name: string;
        phone: string;
        role: 'admin';
        created_at: string;
      }
    | undefined;

  if (!adminRow) {
    res.status(401).json({
      error:
        'Pour la 1ère ouverture, collez votre clé Stripe (rk_live_...) dans la première case : cela crée votre accès Patron et active les paiements d’un seul coup !',
    });
    return;
  }

  if (!verifyPassword(rawSecret, adminRow.password_hash)) {
    res.status(401).json({
      error:
        'Mot de passe incorrect. Astuce : vous pouvez aussi coller directement votre clé Stripe (rk_live_...) pour entrer et choisir un nouveau mot de passe !',
    });
    return;
  }

  const { token } = createSession(adminRow.id);
  setSessionCookie(res, token);

  res.json({
    user: {
      id: adminRow.id,
      email: adminRow.email,
      fullName: adminRow.full_name,
      companyName: adminRow.company_name,
      phone: adminRow.phone,
      role: 'admin',
      createdAt: adminRow.created_at,
    },
    adminInitialized: true,
  });
});

authRouter.post('/login', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Veuillez saisir votre adresse e-mail et votre mot de passe.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT id, email, password_hash, full_name, company_name, phone, role, created_at
       FROM users WHERE email = ?`
    )
    .get(email) as
    | {
        id: number;
        email: string;
        password_hash: string;
        full_name: string;
        company_name: string;
        phone: string;
        role: 'client' | 'admin';
        created_at: string;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Identifiants incorrects. Vérifiez votre e-mail et votre mot de passe.' });
    return;
  }

  const { token } = createSession(row.id);
  setSessionCookie(res, token);

  const user: UserProfile = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    companyName: row.company_name,
    phone: row.phone,
    role: row.role,
    createdAt: row.created_at,
  };

  res.json({ user });
});

authRouter.post('/logout', (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  clearSessionCookie(res, typeof token === 'string' ? token : undefined);
  res.json({ ok: true });
});

authRouter.put('/profile', requireAuth, (req, res) => {
  const user = req.user!;
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : user.fullName;
  const companyName = typeof req.body?.companyName === 'string' ? req.body.companyName.trim() : user.companyName;
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : user.phone;
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Le nom complet doit contenir au moins 2 caractères.' });
    return;
  }

  if (newPassword) {
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' });
      return;
    }
    const row = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(user.id) as
      | { password_hash: string }
      | undefined;
    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Le mot de passe actuel est incorrect.' });
      return;
    }
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(hashPassword(newPassword), user.id);
  }

  db.prepare(`UPDATE users SET full_name = ?, company_name = ?, phone = ? WHERE id = ?`).run(
    fullName,
    companyName,
    phone,
    user.id
  );

  logUserActivity(user.id, 'profile_updated', 'Mise à jour des informations personnelles');

  res.json({
    user: {
      ...user,
      fullName,
      companyName,
      phone,
    },
  });
});
