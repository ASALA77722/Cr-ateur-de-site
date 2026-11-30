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

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existing) {
    res.status(409).json({ error: 'Un compte existe déjà avec cette adresse e-mail. Connectez-vous.' });
    return;
  }

  const now = new Date().toISOString();
  const passwordHash = hashPassword(password);
  const insertResult = db
    .prepare(
      `INSERT INTO users (email, password_hash, full_name, company_name, phone, role, created_at)
       VALUES (?, ?, ?, ?, ?, 'client', ?)`
    )
    .run(email, passwordHash, fullName, companyName, phone, now);

  const userId = Number(insertResult.lastInsertRowid);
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
