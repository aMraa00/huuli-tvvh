import { inject } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';

let app: Express | undefined;

export async function getApp(): Promise<Express> {
  if (app) return app;
  process.env.MONGODB_URI = inject('mongoUri');
  const { connectDB } = await import('../src/config/db.js');
  const { createApp } = await import('../src/app.js');
  await connectDB(inject('mongoUri'));
  app = createApp();
  return app;
}

export async function closeApp() {
  const { disconnectDB } = await import('../src/config/db.js');
  await disconnectDB();
  app = undefined;
}

let seq = 0;
export async function registerUser(a: Express, overrides: Partial<{ email: string; password: string; fullName: string }> = {}) {
  const email = overrides.email ?? `user${Date.now()}_${seq++}@example.mn`;
  const res = await request(a)
    .post('/api/auth/register')
    .send({ fullName: overrides.fullName ?? 'Тест Хэрэглэгч', email, password: overrides.password ?? 'Test12345' });
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  return { res, email, token: res.body.accessToken as string, cookies };
}

export async function makeAdmin(a: Express) {
  const { User } = await import('../src/models/index.js');
  const u = await registerUser(a);
  await User.updateOne({ email: u.email }, { $set: { role: 'admin' } });
  return u;
}

export const guestKey = () => `test_guest_${Date.now()}_${seq++}_abcdef`;

export function hasKeyDeep(obj: unknown, keys: string[]): boolean {
  if (!obj || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) return obj.some((x) => hasKeyDeep(x, keys));
  return Object.entries(obj).some(([k, v]) => keys.includes(k) || hasKeyDeep(v, keys));
}
