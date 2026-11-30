import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db/database';
import type { UserProfile } from '../shared/types';

export const SESSION_COOKIE_NAME = 'av_session';
const SESSION_TTL_DAYS = 365;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createSession(userId: number): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresDate = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const expiresAt = expiresDate.toISOString();

  db.prepare(
    `INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`
  ).run(token, userId, expiresAt, new Date().toISOString());

  return { token, expiresAt };
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res: Response, token?: string): void {
  if (token) {
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

declare global {
  namespace Express {
    interface Request {
      user?: UserProfile;
    }
  }
}

export function attachUser(req: Request, _res: Response, next: NextFunction): void {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      next();
      return;
    }

    const now = new Date().toISOString();
    const row = db
      .prepare(
        `SELECT u.id, u.email, u.full_name, u.company_name, u.phone, u.role, u.created_at, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token) as
      | {
          id: number;
          email: string;
          full_name: string;
          company_name: string;
          phone: string;
          role: 'client' | 'admin';
          created_at: string;
          expires_at: string;
        }
      | undefined;

    if (!row || row.expires_at < now) {
      if (row) {
        db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
      }
      next();
      return;
    }

    req.user = {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      companyName: row.company_name,
      phone: row.phone,
      role: row.role,
      createdAt: row.created_at,
    };
    next();
  } catch {
    next();
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentification requise. Veuillez vous connecter.' });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }
  const owner = (process.env.ADMIN_EMAIL || 'greg.0110@icloud.com').trim().toLowerCase();
  if (req.user.role !== 'admin' || req.user.email.toLowerCase() !== owner || (process.env.ADMIN_PASSWORD || '').length < 12) {
    res.status(403).json({ error: 'Accès réservé à l’administrateur de la plateforme.' });
    return;
  }
  next();
}
