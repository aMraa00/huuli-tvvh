import type { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { forbidden } from '../utils/http.js';

/** NoSQL injection: "$" эхэлсэн болон "." агуулсан түлхүүрийг бүх оролтоос хасна. */
function scrub(value: unknown, depth = 0): unknown {
  if (depth > 20) return undefined;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = scrub(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function sanitizeInput(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') req.body = scrub(req.body);
  for (const key of Object.keys(req.query)) {
    const v = req.query[key];
    if (key.startsWith('$') || (v && typeof v === 'object' && !Array.isArray(v))) delete req.query[key];
  }
  if (req.params) req.params = scrub(req.params) as Request['params'];
  next();
}

export const CSRF_COOKIE = 'sa_csrf';
export const CSRF_HEADER = 'x-csrf-token';

export function newCsrfToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

/**
 * Double-submit cookie: refresh/logout зэрэг cookie-д тулгуурласан endpoint-д
 * X-CSRF-Token толгой нь sa_csrf cookie-той таарах ёстой.
 */
export function requireCsrf(req: Request, _res: Response, next: NextFunction) {
  const cookie = req.cookies?.[CSRF_COOKIE];
  const header = req.headers[CSRF_HEADER];
  if (!cookie || typeof header !== 'string' || cookie.length !== header.length) return next(forbidden('CSRF токен буруу байна'));
  if (!crypto.timingSafeEqual(Buffer.from(cookie), Buffer.from(header))) return next(forbidden('CSRF токен буруу байна'));
  next();
}

const limiterMessage = { error: { message: 'Хэт олон хүсэлт илгээлээ. Түр хүлээгээд дахин оролдоно уу.' } };

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 100000 : env.RATE_LIMIT_MAX * 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: limiterMessage
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 100000 : env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: limiterMessage
});
