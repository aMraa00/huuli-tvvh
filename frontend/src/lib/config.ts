/** Backend API-ийн хаяг. Хоосон бол ижил домэйн дээрх /api (Vite proxy эсвэл Vercel rewrite). */
function resolveApiBase(raw: string | undefined): string {
  const url = raw?.trim().replace(/\/+$/, '');
  if (!url) return '/api';
  return /\/api$/.test(url) ? url : `${url}/api`;
}

export const API_BASE = resolveApiBase(import.meta.env.VITE_API_URL as string | undefined);

export const APP_NAME = 'STATE ACADEMY';
