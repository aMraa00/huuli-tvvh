/**
 * PWA дүрс (PNG) үүсгэнэ — гадны сан шаардлагагүй.
 * Хар хөх дэвсгэр, алтлаг цагираг, нээлттэй ном.
 *   node scripts/generate-icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');
const NAVY = [20, 45, 78];
const GOLD = [212, 175, 55];
const WHITE = [248, 250, 252];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      // 4x супер семпл — ирмэг гөлгөр
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < 2; sy++)
        for (let sx = 0; sx < 2; sx++) {
          const [pr, pg, pb, pa] = pixel((x + (sx + 0.5) / 2) / size, (y + (sy + 0.5) / 2) / size);
          r += pr * pa; g += pg * pa; b += pb * pa; a += pa;
        }
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = a ? Math.round(r / a) : 0;
      raw[o + 1] = a ? Math.round(g / a) : 0;
      raw[o + 2] = a ? Math.round(b / a) : 0;
      raw[o + 3] = Math.round((a / 4) * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** u,v ∈ [0,1]. scale < 1 бол maskable-д зориулж агуулгыг багасгана. */
function emblem(scale, rounded) {
  return (u, v) => {
    const x = (u - 0.5) / scale;
    const y = (v - 0.5) / scale;
    if (rounded) {
      const r = 0.18, h = 0.5 - r;
      const dx = Math.max(Math.abs(u - 0.5) - h, 0), dy = Math.max(Math.abs(v - 0.5) - h, 0);
      if (dx * dx + dy * dy > r * r) return [0, 0, 0, 0];
    }
    const d = Math.hypot(x, y);
    if (d > 0.36 && d < 0.41) return [...GOLD, 1];
    // Нээлттэй ном: хоёр хуудас
    const inPage = (side) => {
      const px = side * x;
      if (px < 0.015 || px > 0.24) return false;
      const top = -0.13 + 0.05 * (px / 0.24);
      const bottom = 0.13 + 0.03 * (px / 0.24);
      return y > top && y < bottom;
    };
    if (inPage(1) || inPage(-1)) {
      for (const ly of [-0.06, 0, 0.06]) {
        const px = Math.abs(x);
        const line = ly + 0.04 * (px / 0.24);
        if (px > 0.05 && px < 0.2 && Math.abs(y - line) < 0.008) return [...NAVY, 1];
      }
      return [...WHITE, 1];
    }
    if (Math.abs(x) < 0.015 && y > -0.12 && y < 0.17) return [...GOLD, 1];
    return [...NAVY, 1];
  };
}

fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'icons/icon-192.png'), png(192, emblem(1, true)));
fs.writeFileSync(path.join(OUT, 'icons/icon-512.png'), png(512, emblem(1, true)));
fs.writeFileSync(path.join(OUT, 'icons/icon-maskable-512.png'), png(512, emblem(0.72, false)));
fs.writeFileSync(path.join(OUT, 'apple-touch-icon.png'), png(180, emblem(0.85, false)));
console.log('✓ Дүрс үүсгэлээ:', OUT);
