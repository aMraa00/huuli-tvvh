/** Backend API-ийн хаяг. Хоосон бол ижил домэйн дээрх /api (Vite proxy эсвэл Vercel rewrite). */
export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api';

export const APP_NAME = 'STATE ACADEMY';
