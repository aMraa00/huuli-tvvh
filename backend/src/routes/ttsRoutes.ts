import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/http.js';
import { env } from '../config/env.js';
import { ARIUNAA_VOICE_ID, synthesizeMongolian, TTS_VOICES } from '../services/ttsService.js';

export const ttsRoutes = Router();

const ttsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 100000 : 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Унших хүсэлт хэт олон байна. Түр хүлээнэ үү.' } }
});

const bodySchema = z.object({
  text: z.string().trim().min(1).max(5000),
  voice: z.enum(['ariunaa', 'yesui', 'bataa']).default('ariunaa'),
  rate: z.number().min(0.5).max(2).default(0.95)
});

ttsRoutes.get('/voices', (_req, res) => {
  res.json({
    items: [
      {
        id: 'ariunaa',
        name: 'Ariunaa',
        label: 'Calm & trustworthy',
        gender: 'female',
        locale: 'mn',
        engine: 'elevenlabs',
        voiceId: env.ELEVENLABS_VOICE_ID || ARIUNAA_VOICE_ID,
        available: !!env.ELEVENLABS_API_KEY
      },
      { id: 'yesui', name: 'Есүй', gender: 'female', locale: 'mn-MN', engine: TTS_VOICES.yesui, available: true },
      { id: 'bataa', name: 'Батаа', gender: 'male', locale: 'mn-MN', engine: TTS_VOICES.bataa, available: true }
    ],
    default: 'ariunaa',
    note: 'Үндсэн хоолой: ElevenLabs Ariunaa (18uJLPsGganM22ae3bs8).'
  });
});

ttsRoutes.post(
  '/',
  ttsLimiter,
  validate(bodySchema),
  asyncHandler(async (req, res) => {
    const { text, voice, rate } = req.body as z.infer<typeof bodySchema>;
    const { audio, engine, fallbackReason } = await synthesizeMongolian(text, { voice, rate });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-TTS-Voice', voice);
    res.setHeader('X-TTS-Engine', engine);
    if (fallbackReason) res.setHeader('X-TTS-Fallback', encodeURIComponent(fallbackReason));
    res.setHeader('Content-Length', String(audio.length));
    res.send(audio);
  })
);
