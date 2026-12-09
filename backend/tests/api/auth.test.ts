import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { closeApp, getApp, registerUser } from '../helpers.js';

let app: Express;
beforeAll(async () => {
  app = await getApp();
});
afterAll(closeApp);

const cookieValue = (cookies: string[], name: string) => cookies.find((c) => c.startsWith(`${name}=`))?.split(';')[0].split('=')[1] ?? '';

describe('Auth', () => {
  it('бүртгэл: access token + HttpOnly refresh cookie + CSRF cookie', async () => {
    const { res, cookies } = await registerUser(app);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user.passwordHash).toBeUndefined();
    const refresh = cookies.find((c) => c.startsWith('sa_refresh='));
    expect(refresh).toMatch(/HttpOnly/i);
    expect(refresh).toMatch(/Path=\/api\/auth/);
    expect(cookies.some((c) => c.startsWith('sa_csrf='))).toBe(true);
  });

  it('сул нууц үг, буруу имэйл татгалзана', async () => {
    const r1 = await request(app).post('/api/auth/register').send({ fullName: 'А Б', email: 'x@example.mn', password: 'abcdefgh' });
    expect(r1.status).toBe(400);
    const r2 = await request(app).post('/api/auth/register').send({ fullName: 'А Б', email: 'not-email', password: 'Abcdefg1' });
    expect(r2.status).toBe(400);
  });

  it('давхардсан имэйл 409', async () => {
    const { email } = await registerUser(app);
    const r = await request(app).post('/api/auth/register').send({ fullName: 'А Б', email, password: 'Test12345' });
    expect(r.status).toBe(409);
  });

  it('нэвтрэх: буруу нууц үг 401, зөв бол 200', async () => {
    const { email } = await registerUser(app);
    expect((await request(app).post('/api/auth/login').send({ email, password: 'Wrong12345' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'none@example.mn', password: 'Wrong12345' })).status).toBe(401);
    const ok = await request(app).post('/api/auth/login').send({ email: email.toUpperCase(), password: 'Test12345' });
    expect(ok.status).toBe(200);
  });

  it('NoSQL injection оролдлогыг татгалзана', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(r.status).toBe(400);
  });

  it('refresh: CSRF шаардана, rotation хийнэ, хуучин token-г дахин ашиглавал гэр бүлээр нь хүчингүй болгоно', async () => {
    const { cookies } = await registerUser(app);
    const csrf = cookieValue(cookies, 'sa_csrf');
    const cookieHeader = cookies.map((c) => c.split(';')[0]).join('; ');

    expect((await request(app).post('/api/auth/refresh').set('Cookie', cookieHeader)).status).toBe(403);

    const r1 = await request(app).post('/api/auth/refresh').set('Cookie', cookieHeader).set('X-CSRF-Token', csrf);
    expect(r1.status).toBe(200);
    const newCookies = ([] as string[]).concat(r1.headers['set-cookie'] ?? []);
    expect(cookieValue(newCookies, 'sa_refresh')).not.toBe(cookieValue(cookies, 'sa_refresh'));

    // Хуучин refresh token-г дахин ашиглах → татгалзаж, шинэ token ч хүчингүй болно.
    const reuse = await request(app).post('/api/auth/refresh').set('Cookie', cookieHeader).set('X-CSRF-Token', csrf);
    expect(reuse.status).toBe(401);
    const newHeader = newCookies.map((c) => c.split(';')[0]).join('; ');
    const after = await request(app).post('/api/auth/refresh').set('Cookie', newHeader).set('X-CSRF-Token', cookieValue(newCookies, 'sa_csrf') || csrf);
    expect(after.status).toBe(401);
  });

  it('/me ба профайл засах', async () => {
    const { token } = await registerUser(app);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    const upd = await request(app).patch('/api/auth/me').set('Authorization', `Bearer ${token}`).send({ preferences: { fontSize: 22 } });
    expect(upd.status).toBe(200);
    expect(upd.body.user.preferences.fontSize).toBe(22);
    const bad = await request(app).patch('/api/auth/me').set('Authorization', `Bearer ${token}`).send({ preferences: { fontSize: 40 } });
    expect(bad.status).toBe(400);
  });

  it('эрхгүй хандалт', async () => {
    expect((await request(app).get('/api/user/dashboard')).status).toBe(401);
    expect((await request(app).get('/api/user/dashboard').set('Authorization', 'Bearer abc.def.ghi')).status).toBe(401);
    const { token } = await registerUser(app);
    expect((await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${token}`)).status).toBe(403);
  });
});
