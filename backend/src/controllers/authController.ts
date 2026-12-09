import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import * as auth from '../services/authService.js';
import { User } from '../models/index.js';
import { badRequest, notFound, unauthorized } from '../utils/http.js';
import { effectiveStreak } from '../services/activityService.js';

function respond(res: Response, s: { accessToken: string; refreshToken: string; user: unknown }, status = 200) {
  const csrfToken = auth.setAuthCookies(res, s.refreshToken);
  res.status(status).json({ accessToken: s.accessToken, csrfToken, user: s.user });
}

export async function register(req: Request, res: Response) {
  respond(res, await auth.register(req.body, req), 201);
}

export async function login(req: Request, res: Response) {
  respond(res, await auth.login(req.body, req));
}

export async function refresh(req: Request, res: Response) {
  try {
    respond(res, await auth.refresh(req.cookies?.[auth.REFRESH_COOKIE], req));
  } catch (e) {
    auth.clearAuthCookies(res);
    throw e;
  }
}

export async function logout(req: Request, res: Response) {
  await auth.logout(req.cookies?.[auth.REFRESH_COOKIE]);
  auth.clearAuthCookies(res);
  res.json({ ok: true });
}

export async function me(req: Request, res: Response) {
  const user = await User.findById(req.user!.id).lean();
  if (!user) throw notFound('Хэрэглэгч олдсонгүй');
  res.json({ user: { ...auth.publicUser(user), currentStreak: effectiveStreak(user) } });
}

export async function updateMe(req: Request, res: Response) {
  const user = await User.findById(req.user!.id);
  if (!user) throw notFound('Хэрэглэгч олдсонгүй');
  const { fullName, avatar, dailyGoal, preferences } = req.body;
  if (fullName !== undefined) user.fullName = fullName;
  if (avatar !== undefined) user.avatar = avatar;
  if (dailyGoal) user.set('dailyGoal', { ...user.toObject().dailyGoal, ...dailyGoal });
  if (preferences) user.set('preferences', { ...user.toObject().preferences, ...preferences });
  await user.save();
  res.json({ user: auth.publicUser(user.toObject()) });
}

export async function changePassword(req: Request, res: Response) {
  const user = await User.findById(req.user!.id).select('+passwordHash');
  if (!user) throw unauthorized();
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) throw badRequest('Одоогийн нууц үг буруу байна');
  user.passwordHash = await auth.hashPassword(req.body.newPassword);
  await user.save();
  await auth.revokeAllForUser(String(user._id));
  auth.clearAuthCookies(res);
  res.json({ ok: true, message: 'Нууц үг солигдлоо. Дахин нэвтэрнэ үү.' });
}
