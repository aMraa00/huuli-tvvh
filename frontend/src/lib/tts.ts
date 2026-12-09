import { API_BASE } from './config';
import { articleSpeech, expandDottedNumbersForSpeech } from './mnSpeech';

export type TtsVoice = 'ariunaa' | 'yesui' | 'bataa';

let player: HTMLAudioElement | null = null;
let playerUnlocked = false;
let silentUrl: string | null = null;
let currentUrl: string | null = null;
let abortCtrl: AbortController | null = null;

/**
 * Утасны браузер (Chrome Android, iOS Safari) хэрэглэгчийн дарсан мөчөөс хойш
 * fetch-ийн дараа шинэ Audio-г play() хийхийг хориглодог. Тиймээс нэг л Audio
 * элементийг дарсан мөчид чимээгүй дуугаар «нээж», бүх хэсгийг түүгээр тоглуулна.
 */
function getPlayer(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.preload = 'auto';
    player.setAttribute('playsinline', '');
  }
  return player;
}

function silentWavUrl(): string {
  if (silentUrl) return silentUrl;
  const samples = 800;
  const view = new DataView(new ArrayBuffer(44 + samples * 2));
  const ascii = (offset: number, s: string) => [...s].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, samples * 2, true);
  silentUrl = URL.createObjectURL(new Blob([view], { type: 'audio/wav' }));
  return silentUrl;
}

/** Товч дарах үйлдлийн дотор синхроноор дуудагдах ёстой. */
export function unlockAudio() {
  if (playerUnlocked || typeof Audio === 'undefined') return;
  const audio = getPlayer();
  audio.src = silentWavUrl();
  audio
    .play()
    .then(() => {
      playerUnlocked = true;
    })
    .catch(() => undefined);
}

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && typeof Audio !== 'undefined' && typeof fetch !== 'undefined';
}

/**
 * Хуулийн текстийг албаны уншилгад бэлтгэнэ.
 * "."-ийг дуудахгүй — өгүүлбэрийн төгсгөлд пауза/дроп үлдээнэ.
 */
export function prepareForSpeech(raw: string, preface?: string): string {
  let t = raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/[–—]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  if (preface?.trim()) {
    const p = preface.trim().replace(/(\d+[¹²³⁴⁵⁶⁷⁸⁹⁰]*)\s*(?:дугаар|дүгээр)\s*зүйл/giu, (_, n: string) => articleSpeech(n));
    t = `${/зүйл$/u.test(p) ? p : articleSpeech(p)}. ${t}`;
  }
  t = t.replace(/(\d+[¹²³⁴⁵⁶⁷⁸⁹⁰]*)\s*(?:дугаар|дүгээр)\s*зүйл/giu, (_, n: string) => articleSpeech(n));
  t = expandDottedNumbersForSpeech(t);
  // Хиймэл эллипсис бүү нэм — ElevenLabs/Edge өөрөө байгалийн дроп хийнэ
  t = t.replace(/…+/g, '.').replace(/\s*([.;!?])\s*/g, '$1 ').replace(/\s+/g, ' ').trim();
  return t;
}

type SpeechPiece = string | null | undefined | SpeechPiece[];

function htmlToSentences(html: string): string[] {
  return html
    .replace(/<\/(p|li|h[1-6]|div|tr|blockquote)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, 'ба')
    .replace(/&[a-z]+;/gi, ' ')
    .split('\n');
}

/** Гарчиг, жагсаалт, HTML хэсгүүдийг албаны дроптой (цэгтэй) нэг уншлага болгоно. */
export function speechSentences(pieces: SpeechPiece[]): string {
  const out: string[] = [];
  const walk = (p: SpeechPiece) => {
    if (!p) return;
    if (Array.isArray(p)) return p.forEach(walk);
    for (const line of htmlToSentences(p)) {
      const s = line.replace(/\s+/g, ' ').trim();
      if (s) out.push(/[.!?;:]$/.test(s) ? s : `${s}.`);
    }
  };
  pieces.forEach(walk);
  return out.join(' ');
}

/**
 * Нийлэгжүүлэх хугацаа текстийн урттай пропорциональ тул эхний хэсгийг жижиг байлгаж
 * хурдан эхлүүлнэ; дараагийнх нь өмнөхийг тоглож байх хооронд татагдана.
 * Сервер нэг хүсэлтэд ~4500 тэмдэгт хүлээн авна.
 */
const PART_SIZES = [160, 700, 2000, 3500];
/** Сервер хэсэг бүрийн захын чимээгүйг тайрдаг тул хэсэг хооронд өгүүлбэрийн дроп нэмнэ. */
const PART_GAP_MS = 420;

export function splitSpeechParts(text: string): string[] {
  const sentences = text.split(/(?<=[.;!?])\s+/).filter(Boolean);
  const parts: string[] = [];
  const limit = () => PART_SIZES[Math.min(parts.length, PART_SIZES.length - 1)];
  let buf = '';
  for (const s of sentences) {
    if (buf && buf.length + s.length + 1 > limit()) {
      parts.push(buf);
      buf = '';
    }
    const max = PART_SIZES[PART_SIZES.length - 1];
    if (s.length > max) {
      for (let i = 0; i < s.length; i += max) parts.push(s.slice(i, i + max));
      continue;
    }
    buf = buf ? `${buf} ${s}` : s;
  }
  if (buf) parts.push(buf);
  return parts;
}

export function stopSpeaking() {
  abortCtrl?.abort();
  abortCtrl = null;
  if (player) {
    player.onended = null;
    player.onerror = null;
    player.pause();
  }
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
}

/**
 * Үндсэн: ElevenLabs Ariunaa (calm & trustworthy).
 * Сервер MP3 буцааж, Audio-оор тоглуулна.
 */
export function speak(
  text: string,
  rate = 0.95,
  onEnd?: () => void,
  opts?: { voice?: TtsVoice; preface?: string; onError?: (message: string) => void; onInfo?: (message: string) => void }
): () => void {
  stopSpeaking();
  unlockAudio();
  const payload = prepareForSpeech(text, opts?.preface);
  if (!payload) {
    onEnd?.();
    return () => undefined;
  }

  const ctrl = new AbortController();
  abortCtrl = ctrl;
  let cancelled = false;
  let infoShown = false;
  const parts = splitSpeechParts(payload);

  const fetchPart = async (part: string): Promise<Blob> => {
    const res = await fetch(`${API_BASE}/tts`, {
      method: 'POST',
      credentials: 'include',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: part,
        voice: opts?.voice ?? 'ariunaa',
        rate: Math.min(2, Math.max(0.5, rate))
      })
    });
    if (!res.ok) {
      let msg = 'Унших боломжгүй байна';
      try {
        msg = ((await res.json()) as { error?: { message?: string } }).error?.message ?? msg;
      } catch {
        /* ignore */
      }
      throw new Error(msg);
    }
    const fallback = res.headers.get('X-TTS-Fallback');
    if (fallback && !infoShown) {
      infoShown = true;
      try {
        opts?.onInfo?.(decodeURIComponent(fallback));
      } catch {
        opts?.onInfo?.(fallback);
      }
    }
    return res.blob();
  };

  const playBlob = (blob: Blob) =>
    new Promise<void>((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      currentUrl = url;
      const audio = getPlayer();
      audio.src = url;
      const cleanup = () => {
        audio.onended = null;
        audio.onerror = null;
        URL.revokeObjectURL(url);
        if (currentUrl === url) currentUrl = null;
      };
      audio.onended = () => {
        cleanup();
        resolve();
      };
      audio.onerror = () => {
        cleanup();
        reject(new Error('Аудио тоглуулахад алдаа гарлаа'));
      };
      audio.play().catch((e) => {
        cleanup();
        reject(
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? new Error('Браузер дууг автоматаар тоглуулахыг хориглолоо. «Унших» товчийг дахин дарна уу.')
            : e
        );
      });
    });

  void (async () => {
    try {
      let next: Promise<Blob> | null = fetchPart(parts[0]);
      for (let i = 0; i < parts.length; i++) {
        const blob: Blob = await next!;
        if (cancelled) return;
        // Тоглуулж байх хооронд дараагийн хэсгийг урьдчилан татна
        next = i + 1 < parts.length ? fetchPart(parts[i + 1]) : null;
        next?.catch(() => undefined);
        await playBlob(blob);
        if (cancelled) return;
        if (next) await new Promise((r) => setTimeout(r, PART_GAP_MS));
        if (cancelled) return;
      }
      stopSpeaking();
      onEnd?.();
    } catch (e) {
      if (cancelled || (e instanceof DOMException && e.name === 'AbortError')) return;
      stopSpeaking();
      opts?.onError?.(e instanceof Error ? e.message : 'Унших үед алдаа гарлаа');
      onEnd?.();
    }
  })();

  return () => {
    cancelled = true;
    stopSpeaking();
  };
}
