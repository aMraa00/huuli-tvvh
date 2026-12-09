import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { RefreshToken, User } from '../models/index.js';
import { signAccessToken, type AuthUser } from '../middleware/auth.js';
import { CSRF_COOKIE, newCsrfToken } from '../middleware/security.js';
import { conflict, unauthorized } from '../utils/http.js';

export const REFRESH_COOKIE = 'sa_refresh';
const BCRYPT_ROUNDS = env.isTest ? 4 : 12;

const hashToken = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

function cookieBase() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAMESITE,
    path: '/api/auth'
  } as const;
}

/** CSRF token-ийг буцаана: frontend өөр домэйн дээр бол cookie-г уншиж чадахгүй тул хариунд мөн илгээнэ. */
export function setAuthCookies(res: Response, refreshToken: string): string {
  const maxAge = env.REFRESH_TOKEN_TTL_DAYS * 86400000;
  const csrf = newCsrfToken();
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieBase(), maxAge });
  res.cookie(CSRF_COOKIE, csrf, { httpOnly: false, secure: env.cookieSecure, sameSite: env.COOKIE_SAMESITE, path: '/', maxAge });
  return csrf;
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(REFRESH_COOKIE, cookieBase());
  res.clearCookie(CSRF_COOKIE, { path: '/' });
}

async function issueRefresh(userId: string, req: Request, family?: string) {
  const token = crypto.randomBytes(48).toString('base64url');
  await RefreshToken.create({
    userId,
    tokenHash: hashToken(token),
    family: family ?? crypto.randomUUID(),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86400000),
    userAgent: String(req.headers['user-agent'] ?? '').slice(0, 300),
    ip: req.ip
  });
  return token;
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, BCRYPT_ROUNDS);
}

export async function register(input: { fullName: string; email: string; password: string }, req: Request) {
  const email = input.email.trim().toLowerCase();
  if (await User.exists({ email })) throw conflict('Энэ имэйл хаягаар бүртгэл үүссэн байна');
  const user = await User.create({ fullName: input.fullName.trim(), email, passwordHash: await hashPassword(input.password) });
  return startSession(user.id, req);
}

export async function login(input: { email: string; password: string }, req: Request) {
  const user = await User.findOne({ email: input.email.trim().toLowerCase() }).select('+passwordHash');
  // Хэрэглэгч байхгүй үед ч bcrypt ажиллуулж хугацаагаар ялгагдахаас сэргийлнэ.
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? '$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva');
  if (!user || !ok) throw unauthorized('Имэйл эсвэл нууц үг буруу байна');
  if (!user.isActive) throw unauthorized('Таны бүртгэл идэвхгүй болсон байна');
  user.lastLoginAt = new Date();
  await user.save();
  return startSession(user.id, req);
}

async function startSession(userId: string, req: Request) {
  const user = await User.findById(userId).lean();
  if (!user) throw unauthorized();
  const authUser: AuthUser = { id: String(user._id), email: user.email, role: user.role };
  const refreshToken = await issueRefresh(authUser.id, req);
  return { accessToken: signAccessToken(authUser), refreshToken, user: publicUser(user) };
}

/** Refresh token rotation: хуучин токеныг хүчингүй болгож шинийг олгоно. Дахин ашиглалт илэрвэл бүх гэр бүлийг цуцална. */
export async function refresh(token: string | undefined, req: Request) {
  if (!token) throw unauthorized('Сешн дууссан');
  const doc = await RefreshToken.findOne({ tokenHash: hashToken(token) });
  if (!doc) throw unauthorized('Сешн дууссан');
  if (doc.revokedAt) {
    await RefreshToken.updateMany({ family: doc.family, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw unauthorized('Аюулгүй байдлын үүднээс сешн цуцлагдлаа. Дахин нэвтэрнэ үү.');
  }
  if (doc.expiresAt.getTime() < Date.now()) throw unauthorized('Сешн дууссан');
  const user = await User.findById(doc.userId).lean();
  if (!user || !user.isActive) throw unauthorized('Хэрэглэгч идэвхгүй байна');
  const next = await issueRefresh(String(user._id), req, doc.family);
  doc.revokedAt = new Date();
  doc.replacedByHash = hashToken(next);
  await doc.save();
  const authUser: AuthUser = { id: String(user._id), email: user.email, role: user.role };
  return { accessToken: signAccessToken(authUser), refreshToken: next, user: publicUser(user) };
}

export async function logout(token: string | undefined) {
  if (!token) return;
  const doc = await RefreshToken.findOne({ tokenHash: hashToken(token) });
  if (doc) await RefreshToken.updateMany({ family: doc.family, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function revokeAllForUser(userId: string) {
  await RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export function publicUser(u: Record<string, unknown>) {
  const { passwordHash: _p, __v: _v, ...rest } = u as Record<string, unknown> & { passwordHash?: unknown; __v?: unknown };
  return { ...rest, id: String(rest._id) };
}
