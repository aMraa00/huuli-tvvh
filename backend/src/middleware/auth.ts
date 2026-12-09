import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { forbidden, unauthorized } from '../utils/http.js';
import type { Role } from '../models/User.js';
import { User } from '../models/index.js';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      guestKey?: string;
    }
  }
}

export interface AccessPayload {
  sub: string;
  email: string;
  role: Role;
  typ: 'access';
}

export function signAccessToken(user: AuthUser): string {
  const payload: AccessPayload = { sub: user.id, email: user.email, role: user.role, typ: 'access' };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'], issuer: 'state-academy' });
}

function readToken(req: Request): string | null {
  const h = req.headers.authorization;
  if (h && h.startsWith('Bearer ')) return h.slice(7);
  return null;
}

function verify(token: string): AuthUser | null {
  try {
    const p = jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: 'state-academy' }) as AccessPayload;
    if (p.typ !== 'access') return null;
    return { id: p.sub, email: p.email, role: p.role };
  } catch {
    return null;
  }
}

const GUEST_KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;

/** Нэвтэрсэн бол req.user, үгүй бол X-Guest-Key толгойг req.guestKey болгоно. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (token) {
    const u = verify(token);
    if (u) req.user = u;
  }
  const gk = req.headers['x-guest-key'];
  if (!req.user && typeof gk === 'string' && GUEST_KEY_RE.test(gk)) req.guestKey = gk;
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) return next(unauthorized());
  const u = verify(token);
  if (!u) return next(unauthorized('Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү.'));
  req.user = u;
  next();
}

/** Эрхийг токеноос гадна өгөгдлийн сангаас дахин шалгана (эрх хасагдсан, хаагдсан хэрэглэгч). */
export function requireRole(...roles: Role[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.user) return next(unauthorized());
      const fresh = await User.findById(req.user.id).select('role isActive').lean();
      if (!fresh || !fresh.isActive) return next(unauthorized('Хэрэглэгчийн эрх идэвхгүй байна'));
      if (!roles.includes(fresh.role as Role)) return next(forbidden());
      req.user.role = fresh.role as Role;
      next();
    } catch (e) {
      next(e);
    }
  };
}
