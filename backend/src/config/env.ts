import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/state_academy'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-access-secret-change-me-please'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-refresh-secret-change-me-please'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().default(14),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  COOKIE_SAMESITE: z.enum(['strict', 'lax', 'none']).default('lax'),
  LAW_UPDATE_CRON: z.string().default('0 3 * * *'),
  LAW_UPDATE_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),
  EXAM_EXPIRY_CRON: z.string().default('* * * * *'),
  /** Сервер асахад МТ агуулгын хувилбар өөрчлөгдсөн бол автоматаар upsert хийнэ. */
  AUTO_SEED_IT: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  ADMIN_NAME: z.string().default('Систем админ'),
  RATE_LIMIT_MAX: z.coerce.number().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().default(20),
  FETCH_USER_AGENT: z
    .string()
    .default('StateAcademyBot/1.0 (+educational; contact: admin@state-academy.local)'),
  /** ElevenLabs TTS — Ariunaa (calm & trustworthy) */
  ELEVENLABS_API_KEY: z.string().min(10).optional(),
  ELEVENLABS_VOICE_ID: z.string().default('18uJLPsGganM22ae3bs8'),
  ELEVENLABS_MODEL_ID: z.string().default('eleven_v4')
});

const source = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''));
source.MONGODB_URI ??= source.MONGO_URI ?? source.DATABASE_URL;
const parsed = schema.safeParse(source);
if (!parsed.success) {
  console.error('Орчны хувьсагч буруу байна:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

if (raw.NODE_ENV === 'production' && raw.JWT_ACCESS_SECRET.startsWith('dev-')) {
  console.error('Production орчинд JWT_ACCESS_SECRET, JWT_REFRESH_SECRET-ийг заавал тохируулна уу.');
  process.exit(1);
}

const isHosted = raw.NODE_ENV === 'production' || Boolean(process.env.RENDER);
if (isHosted && /127\.0\.0\.1|localhost/.test(raw.MONGODB_URI)) {
  console.error(
    'MONGODB_URI тохируулагдаагүй байна (одоогийн утга: localhost). Хостинг дээр Environment хэсэгт MongoDB Atlas-ын холболтын мөрийг MONGODB_URI нэрээр нэмнэ үү.'
  );
  process.exit(1);
}

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  corsOrigins: raw.CORS_ORIGINS.split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  COOKIE_SAMESITE: process.env.COOKIE_SAMESITE ? raw.COOKIE_SAMESITE : isHosted ? ('none' as const) : raw.COOKIE_SAMESITE,
  cookieSecure: raw.COOKIE_SECURE ?? isHosted
};
