import { spawn } from 'node:child_process';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';

const SAMPLE_RATE = 24_000;
const FRAME_SEC = 0.01;

/** ElevenLabs Ariunaa бичлэгээс хэмжсэн дроп: өгүүлбэр ~0.48с, таслал ~0.26с. */
export const PACING = {
  sentencePause: 0.48,
  commaPause: 0.24,
  /** Үүнээс урт чимээгүйг өгүүлбэрийн төгсгөл гэж үзнэ. */
  sentenceThreshold: 0.32,
  /** Үүнээс богино завсрыг ярианы доторх гэж үзээд хөндөхгүй. */
  minPause: 0.12,
  edge: 0.04
};

function runFfmpeg(args: string[], input: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegInstaller.path, ['-hide_banner', '-loglevel', 'error', ...args], { windowsHide: true });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error('ffmpeg хугацаа хэтэрсэн'));
    }, 60_000);
    proc.stdout.on('data', (d: Buffer) => out.push(d));
    proc.stderr.on('data', (d: Buffer) => err.push(d));
    proc.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(Buffer.concat(out));
      else reject(new Error(`ffmpeg алдаа (${code}): ${Buffer.concat(err).toString().slice(0, 300)}`));
    });
    proc.stdin.on('error', () => undefined);
    proc.stdin.end(input);
  });
}

function decodeToPcm(mp3: Buffer): Promise<Buffer> {
  return runFfmpeg(['-i', 'pipe:0', '-f', 's16le', '-ac', '1', '-ar', String(SAMPLE_RATE), 'pipe:1'], mp3);
}

function encodeMp3(pcm: Buffer): Promise<Buffer> {
  return runFfmpeg(
    ['-f', 's16le', '-ac', '1', '-ar', String(SAMPLE_RATE), '-i', 'pipe:0', '-codec:a', 'libmp3lame', '-b:a', '96k', '-f', 'mp3', 'pipe:1'],
    pcm
  );
}

/**
 * PCM дээрх чимээгүй хэсгүүдийг бичлэгийн хэмнэлд оруулна:
 * эхлэл/төгсгөлийг тайрч, өгүүлбэрийн завсрыг ~0.48с, таслалыг ~0.24с болгоно.
 */
export function normalizePauses(pcm: Buffer): Buffer {
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));
  const frame = Math.round(SAMPLE_RATE * FRAME_SEC);
  const frames = Math.floor(samples.length / frame);
  if (frames < 10) return pcm;

  const rms = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let s = 0;
    for (let i = f * frame; i < (f + 1) * frame; i++) s += samples[i] * samples[i];
    rms[f] = Math.sqrt(s / frame);
  }
  const sorted = Array.from(rms).sort((a, b) => a - b);
  const peak = sorted[Math.floor(frames * 0.95)] || 1;
  const threshold = Math.max(peak * 0.06, sorted[Math.floor(frames * 0.05)] * 2, 120);

  const silent = Array.from(rms, (v) => v < threshold);
  const first = silent.indexOf(false);
  const last = silent.lastIndexOf(false);
  if (first < 0) return pcm;

  const pieces: Int16Array[] = [];
  const pad = (sec: number) => new Int16Array(Math.round(SAMPLE_RATE * sec));
  const slice = (fromFrame: number, toFrame: number) => samples.subarray(fromFrame * frame, toFrame * frame);

  pieces.push(pad(PACING.edge));
  let f = first;
  let speechStart = first;
  while (f <= last) {
    if (!silent[f]) {
      f++;
      continue;
    }
    let end = f;
    while (end <= last && silent[end]) end++;
    const dur = (end - f) * FRAME_SEC;
    if (dur < PACING.minPause) {
      f = end;
      continue;
    }
    // Үгийн сүүлийн сулралтыг таслахгүйн тулд 30мс үлдээнэ
    const keepTail = Math.min(end - f, 3);
    pieces.push(slice(speechStart, f + keepTail));
    pieces.push(pad(dur >= PACING.sentenceThreshold ? PACING.sentencePause : PACING.commaPause));
    speechStart = Math.max(f + keepTail, end - 2);
    f = end;
  }
  pieces.push(slice(speechStart, last + 1));
  pieces.push(pad(PACING.edge));

  const total = pieces.reduce((n, p) => n + p.length, 0);
  const out = new Int16Array(total);
  let o = 0;
  for (const p of pieces) {
    out.set(p, o);
    o += p.length;
  }
  return Buffer.from(out.buffer, out.byteOffset, out.byteLength);
}

/** MP3-уудыг нэг урсгал болгон нийлүүлж, дропыг бичлэгийн хэмнэлд оруулна. */
export async function paceMp3(parts: Buffer[]): Promise<Buffer> {
  const pcm = await Promise.all(parts.map(decodeToPcm));
  const paced = pcm.map(normalizePauses);
  const joined: Buffer[] = [];
  paced.forEach((p, i) => {
    joined.push(p);
    if (i < paced.length - 1) joined.push(Buffer.alloc(Math.round(SAMPLE_RATE * PACING.sentencePause) * 2));
  });
  return encodeMp3(Buffer.concat(joined));
}
