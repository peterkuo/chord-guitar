// Minimalist luthier guitar chord diagram icon for chord-guitar.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const r = Math.round(((bg >> 16) & 255) * (1 - a) + ((fg >> 16) & 255) * a);
  const g = Math.round(((bg >> 8) & 255) * (1 - a) + ((fg >> 8) & 255) * a);
  const b = Math.round((bg & 255) * (1 - a) + (fg & 255) * a);
  return (r << 16) | (g << 8) | b;
}

mkdirSync('icons', { recursive: true });

const BG = 0x2e5344;      // spruce pine green
const CREAM = 0xf6f3ec;   // warm paper cream
const ROOT = 0xc86a46;    // warm mahogany highlight dot

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const left = n * 0.25;
  const right = n * 0.75;
  const top = n * 0.23;
  const bottom = n * 0.78;
  const colStep = (right - left) / 3;
  const rowStep = (bottom - top) / 3;
  const stringThick = Math.max(1.2, n * 0.017);
  const fretThick = Math.max(1.2, n * 0.015);
  const nutThick = Math.max(2.6, n * 0.036);
  const dotR = n * 0.068;

  const dots = [
    { cx: left + colStep * 0, cy: top + rowStep * 2.5, color: ROOT },
    { cx: left + colStep * 1, cy: top + rowStep * 1.5, color: CREAM },
    { cx: left + colStep * 2, cy: top + rowStep * 0.5, color: CREAM },
    { cx: left + colStep * 3, cy: top + rowStep * 0.5, color: CREAM }
  ];

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let col = BG;

      if (py >= top - nutThick / 2 && py <= bottom + fretThick / 2) {
        for (let s = 0; s < 4; s++) {
          const sx = left + s * colStep;
          const d = Math.abs(px - sx) - stringThick / 2;
          if (d < 1) col = blend(col, CREAM, Math.max(0, 1 - Math.max(0, d)) * 0.88);
        }
      }
      if (px >= left - stringThick / 2 && px <= right + stringThick / 2) {
        for (let f = 0; f < 4; f++) {
          const fy = top + f * rowStep;
          const th = f === 0 ? nutThick : fretThick;
          const d = Math.abs(py - fy) - th / 2;
          if (d < 1) col = blend(col, CREAM, Math.max(0, 1 - Math.max(0, d)) * (f === 0 ? 1 : 0.72));
        }
      }
      for (const dot of dots) {
        const dist = Math.hypot(px - dot.cx, py - dot.cy) - dotR;
        if (dist < 1) {
          col = blend(col, dot.color, Math.max(0, 1 - Math.max(0, dist)));
        }
      }

      data.writeUIntBE(col, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
