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
import { db, isAdminInitialized, logUserActivity } from '../db/database';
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

// Limit guessing attempts per client, including both login endpoints.
const loginAttempts = new Map<string, { count: number; until: number }>();
function limitLogin(req: import('express').Request, res: import('express').Response, next: import('express').NextFunction): void {
  const now = Date.now();
  for (const [key, entry] of loginAttempts) if (entry.until <= now) loginAttempts.delete(key);
  const ip = req.ip || 'unknown';
  const entry = loginAttempts.get(ip) || { count: 0, until: now + 15 * 60 * 1000 };
  if (entry.count >= 10) {
    res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' });
    return;
  }
  if (loginAttempts.size >= 10000 && !loginAttempts.has(ip)) {
    res.status(429).json({ error: 'Réessayez plus tard.' });
    return;
  }
  entry.count++;
  loginAttempts.set(ip, entry);
  next();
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

  if (email === OWNER_ADMIN_EMAIL) {
    res.status(403).json({ error: 'Adresse réservée au propriétaire.' });
    return;
  }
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

// Bootstrap is never exposed publicly: knowing the owner's email is not proof of ownership.
authRouter.post('/setup-admin', (_req, res) => {
  res.status(403).json({ error: 'Configurez ADMIN_PASSWORD dans les variables privées Render.' });
});

authRouter.post('/patron-access', limitLogin, (req, res) => {
  const password = typeof req.body?.secret === 'string' ? req.body.secret : '';
  const configuredPassword = process.env.ADMIN_PASSWORD || '';
  if (configuredPassword.length < 12) {
    res.status(503).json({ error: 'Accès non configuré : définissez ADMIN_PASSWORD dans Render (12 caractères minimum).' });
    return;
  }
  const row = db.prepare(`SELECT id, email, password_hash, full_name, company_name, phone, role, created_at
    FROM users WHERE email = ? AND role = 'admin'`).get(OWNER_ADMIN_EMAIL) as
    | { id: number; email: string; password_hash: string; full_name: string; company_name: string; phone: string; role: 'admin'; created_at: string }
    | undefined;
  if (!row || !password || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Mot de passe incorrect.' });
    return;
  }
  const { token } = createSession(row.id);
  setSessionCookie(res, token);
  res.json({ user: { id: row.id, email: row.email, fullName: row.full_name, companyName: row.company_name,
    phone: row.phone, role: 'admin', createdAt: row.created_at }, adminInitialized: true });
});

authRouter.post('/login', limitLogin, (req, res) => {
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

  if (!row || (row.role === 'admin' && (row.email !== OWNER_ADMIN_EMAIL || (process.env.ADMIN_PASSWORD || '').length < 12)) || !verifyPassword(password, row.password_hash)) {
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

  if (newPassword && user.role === 'admin') {
    res.status(403).json({ error: 'Modifiez ADMIN_PASSWORD directement dans Render.' });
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
    const currentToken = req.cookies?.[SESSION_COOKIE_NAME];
    db.prepare(`DELETE FROM sessions WHERE user_id = ? AND token != ?`).run(user.id, typeof currentToken === 'string' ? currentToken : '');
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
