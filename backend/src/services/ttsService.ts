import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { paceMp3 } from './audioPacing.js';
import { env } from '../config/env.js';
import { badRequest } from '../utils/http.js';
import { articleSpeech, expandDottedNumbersForSpeech } from '../utils/mnSpeech.js';

/** ElevenLabs Ariunaa — calm & trustworthy (default). */
export const ARIUNAA_VOICE_ID = '18uJLPsGganM22ae3bs8';

export const TTS_VOICES = {
  ariunaa: ARIUNAA_VOICE_ID,
  yesui: 'mn-MN-YesuiNeural',
  bataa: 'mn-MN-BataaNeural'
} as const;

export type TtsVoiceKey = keyof typeof TTS_VOICES;

const MAX_CHARS = 4500;
const CHUNK_ELEVEN = 2200;
const CHUNK_EDGE = 1200;
/** Бичлэгтэй харьцуулж тааруулсан Edge хурд ба дууны өндөр. */
const EDGE_RATE_FACTOR = 0.94;
const EDGE_PITCH = '+0Hz';

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/**
 * Байгалийн албаны уншилга (ElevenLabs веб демотой ойр):
 * хиймэл "…" бүү оруул — энэ нь TTS-ийг AI/тасархай болгодог.
 * Зөвхөн цэг/зайн цэвэрлэгээ; дроп-ыг дуу хоолой өөрөө хийнэ.
 */
export function applyOfficialPacing(text: string): string {
  return text
    .replace(/…+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/\s*([.;!?])\s*/g, '$1 ')
    .replace(/\s+/g, ' ')
    .trim();
}

function forEdgeSpeech(chunk: string): string {
  return escapeXml(chunk);
}

/** Уншуулахад тохиромжтой цэвэр текст + албаны дроп. */
export function prepareSpeechText(raw: string): string {
  let t = raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, 'ба')
    .replace(/&lt;/gi, ' ')
    .replace(/&gt;/gi, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/[–—]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) throw badRequest('Уншуулах текст хоосон байна');
  // "8 дүгээр зүйл" / "8 дугаар зүйл" → "наймдугаар зүйл"
  t = t.replace(/(\d+[¹²³⁴⁵⁶⁷⁸⁹⁰]*)\s*(?:дугаар|дүгээр)\s*зүйл/giu, (_, n: string) => articleSpeech(n));
  // "3.1.1" → "гуравын нэгийн нэг"
  t = expandDottedNumbersForSpeech(t);
  t = applyOfficialPacing(t);
  if (t.length > MAX_CHARS) t = t.slice(0, MAX_CHARS);
  return t;
}

function splitChunks(text: string, maxLen: number): string[] {
  const parts = text.split(/(?<=[.;!?…。])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  let buf = '';
  for (const p of parts.length ? parts : [text]) {
    if ((buf + ' ' + p).trim().length <= maxLen) {
      buf = buf ? `${buf} ${p}` : p;
    } else {
      if (buf) out.push(buf);
      if (p.length <= maxLen) buf = p;
      else {
        for (let i = 0; i < p.length; i += maxLen) out.push(p.slice(i, i + maxLen));
        buf = '';
      }
    }
  }
  if (buf) out.push(buf);
  return out;
}
async function streamToBuffer(audioStream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('TTS хугацаа хэтэрсэн')), 60_000);
    audioStream.on('data', (d: Buffer) => chunks.push(Buffer.isBuffer(d) ? d : Buffer.from(d)));
    audioStream.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    audioStream.on('end', () => {
      clearTimeout(timer);
      resolve();
    });
    audioStream.on('close', () => {
      clearTimeout(timer);
      resolve();
    });
  });
  const buf = Buffer.concat(chunks);
  if (buf.length < 64) throw new Error('TTS хоосон аудио буцаалаа');
  return buf;
}

function isV4Model(modelId: string): boolean {
  return modelId === 'eleven_v4' || modelId === 'eleven_v4_turbo';
}

/**
 * Бичлэг дэх ElevenLabs UI-тай ижил (Ariunaa / Eleven v4):
 * Stability ~0.60 (Creative↔Robust дунд), Similarity өндөр ~0.85, Clone strength бага.
 */
function voiceSettingsForModel(modelId: string, rate: number): Record<string, number | boolean> {
  if (isV4Model(modelId)) {
    return {
      stability: 0.6,
      similarity_boost: 0.85,
      clone_strength: 0
    };
  }
  const speed = Math.min(1.15, Math.max(0.75, Math.round(rate * 100) / 100));
  return {
    stability: 0.6,
    similarity_boost: 0.85,
    style: 0.05,
    use_speaker_boost: true,
    speed
  };
}

async function synthesizeElevenLabs(text: string, rate: number): Promise<Buffer> {
  const apiKey = env.ELEVENLABS_API_KEY;
  if (!apiKey) throw badRequest('ELEVENLABS_API_KEY тохируулаагүй байна');

  const voiceId = env.ELEVENLABS_VOICE_ID || ARIUNAA_VOICE_ID;
  const modelId = env.ELEVENLABS_MODEL_ID || 'eleven_v4';
  const chunks = splitChunks(text, CHUNK_ELEVEN);
  const buffers: Buffer[] = [];

  for (const chunk of chunks) {
    let res: Response;
    try {
      // Веб UI: Language=Auto, Output=MP3 44.1kHz 128kbps — language_code бүү шахаа.
      const body: Record<string, unknown> = {
        text: chunk,
        model_id: modelId,
        voice_settings: voiceSettingsForModel(modelId, rate)
      };

      res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg'
        },
        body: JSON.stringify(body)
      });
    } catch (e) {
      const err = e as Error & { cause?: { code?: string; message?: string } };
      const cause = `${err.cause?.code ?? ''} ${err.cause?.message ?? ''} ${err.message ?? ''}`;
      if (/UNABLE_TO_VERIFY|CERT|certificate|fetch failed/i.test(cause)) {
        throw badRequest('TLS сертификат шалгалт амжилтгүй. Backend-ийг `npm run dev` (node --use-system-ca) ашиглан дахин асаана уу.');
      }
      throw badRequest(`ElevenLabs холболт амжилтгүй: ${err.message || 'үл мэдэгдэх алдаа'}`);
    }

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const err = (await res.json()) as { detail?: { message?: string } | string; message?: string };
        if (typeof err.detail === 'string') detail = err.detail;
        else if (err.detail && typeof err.detail === 'object' && err.detail.message) detail = err.detail.message;
        else if (err.message) detail = err.message;
      } catch {
        /* ignore */
      }
      throw badRequest(`ElevenLabs уншилт амжилтгүй: ${detail}`);
    }

    const ab = await res.arrayBuffer();
    const buf = Buffer.from(ab);
    if (buf.length < 64) throw badRequest('ElevenLabs хоосон аудио буцаалаа');
    buffers.push(buf);
  }

  return Buffer.concat(buffers);
}

async function synthesizeEdge(text: string, voiceKey: 'yesui' | 'bataa', rate: number): Promise<Buffer> {
  const voice = TTS_VOICES[voiceKey];
  // Том хэсгээр уншуулбал интонаци өгүүлбэр хооронд тасрахгүй; дропыг дараа нь paceMp3 тааруулна.
  const chunks = splitChunks(text, CHUNK_EDGE);
  const edgeRate = String(Math.min(1.1, Math.max(0.8, rate * EDGE_RATE_FACTOR)));
  const synthOne = async (chunk: string) => {
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 15_000, synthesisTimeoutMs: 60_000 });
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(forEdgeSpeech(chunk), { rate: edgeRate, pitch: EDGE_PITCH });
    return streamToBuffer(audioStream as NodeJS.ReadableStream);
  };
  const raw = await Promise.all(chunks.map(synthOne));
  try {
    return await paceMp3(raw);
  } catch {
    return Buffer.concat(raw);
  }
}

export type TtsResult = { audio: Buffer; engine: 'elevenlabs' | 'edge'; fallbackReason?: string };

/**
 * Үндсэн: ElevenLabs Ariunaa (18uJLPsGganM22ae3bs8) + eleven_v4.
 * Free plan library voice / түлхүүр алдаатай үед Edge Есүй рүү автоматаар унана — унших ажиллана.
 */
export async function synthesizeMongolian(raw: string, opts: { voice?: TtsVoiceKey; rate?: number } = {}): Promise<TtsResult> {
  const text = prepareSpeechText(raw);
  const rate = opts.rate ?? 0.95;
  const voice = opts.voice ?? 'ariunaa';

  if (voice === 'yesui' || voice === 'bataa') {
    return { audio: await synthesizeEdge(text, voice, rate), engine: 'edge' };
  }

  if (!env.ELEVENLABS_API_KEY) {
    return {
      audio: await synthesizeEdge(text, 'yesui', rate),
      engine: 'edge',
      fallbackReason: 'ELEVENLABS_API_KEY байхгүй тул Есүй (Edge) ашиглалаа'
    };
  }

  try {
    return { audio: await synthesizeElevenLabs(text, rate), engine: 'elevenlabs' };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Free plan library voice, quota, auth — уншихыг бүрэн зогсоохгүй
    if (/library voices|subscription|quota|unauthorized|invalid.?api|credit|payment|free users|paid_plan/i.test(msg)) {
      return {
        audio: await synthesizeEdge(text, 'yesui', rate),
        engine: 'edge',
        fallbackReason:
          'Ariunaa API нь төлбөртэй багцад л ажиллана. Одоо Есүйг бичлэгийн ритмтэй (~0.5с дроп) уншуулж байна.'
      };
    }
    throw e;
  }
}
