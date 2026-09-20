// Generates original Transport Manager brand PNG assets (navy badge + white
// truck + orange stripe) using only Node built-ins (no deps).
// Run from project root: node Scripts/generate-assets.mjs
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'assets');

// Brand colors (match src/theme/theme.ts)
const NAVY = [0x1b, 0x2e, 0x5a];
const NAVY_DARK = [0x12, 0x20, 0x3f];
const ORANGE = [0xf9, 0x73, 0x16];
const WHITE = [0xff, 0xff, 0xff];

// ---- Minimal PNG encoder (no deps) ----
function crc32(buf) {
  let table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function adler32(d) {
  let a = 1, b = 0;
  for (let i = 0; i < d.length; i++) { a = (a + d[i]) % 65521; b = (b + a) % 65521; }
  return ((b << 16) | a) >>> 0;
}
function deflateRaw(data) {
  // 'store' (uncompressed) blocks; valid zlib.
  const blocks = [];
  let pos = 0;
  while (pos < data.length) {
    const n = Math.min(65535, data.length - pos);
    const last = pos + n >= data.length;
    const hdr = Buffer.alloc(5);
    hdr[0] = last ? 1 : 0; // BFINAL, BTYPE=0
    hdr.writeUInt16LE(n, 1);
    hdr.writeUInt16LE(~n & 0xffff, 3);
    blocks.push(hdr, data.subarray(pos, pos + n));
    pos += n;
  }
  const inner = Buffer.concat(blocks);
  const chk = Buffer.alloc(4);
  chk.writeUInt32BE(adler32(data), 0);
  return Buffer.concat([inner, chk]);
}
function encodePng(w, h, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < w; x++) {
      const si = (y * w + x) * 4, di = y * stride + 1 + x * 4;
      raw[di] = rgba[si];
      raw[di + 1] = rgba[si + 1];
      raw[di + 2] = rgba[si + 2];
      raw[di + 3] = rgba[si + 3];
    }
  }
  const idat = Buffer.concat([Buffer.from([0x78, 0x9c]), deflateRaw(raw)]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---- RGBA canvas ----
function canvas(w, h, bg) {
  const d = new Uint8Array(w * h * 4);
  if (bg) for (let i = 0; i < w * h; i++) { const o = i * 4; d[o] = bg[0]; d[o + 1] = bg[1]; d[o + 2] = bg[2]; d[o + 3] = 255; }
  return { w, h, d };
}
function setPx(c, x, y, color) {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return;
  const o = (Math.round(y) * c.w + Math.round(x)) * 4;
  c.d[o] = color[0]; c.d[o + 1] = color[1]; c.d[o + 2] = color[2]; c.d[o + 3] = typeof color[3] === 'number' ? color[3] : 255;
}
function fillRect(c, x, y, w, h, color) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPx(c, i, j, color);
}
function fillCircle(c, cx, cy, r, color) {
  for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++)
    if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r) setPx(c, i, j, color);
}
function fillRoundRect(c, x, y, w, h, r, color) {
  for (let j = Math.floor(y); j < Math.ceil(y + h); j++) {
    for (let i = Math.floor(x); i < Math.ceil(x + w); i++) {
      // distance to nearest corner center
      const cx = Math.max(x + r, Math.min(i, x + w - r));
      const cy = Math.max(y + r, Math.min(j, y + h - r));
      if (i < x + r || i > x + w - r || j < y + r || j > y + h - r) {
        const d = Math.sqrt((i - cx) ** 2 + (j - cy) ** 2);
        if (d > r) continue;
      }
      setPx(c, i, j, color);
    }
  }
}
// ---- Brand mark drawings ----
// The badge: navy rounded square + white truck + orange underline stripe.
function drawBadge(c, size) {
  const s = size;
  const cx = s / 2;
  // badge
  fillRoundRect(c, s * 0.04, s * 0.04, s * 0.92, s * 0.92, s * 0.26, NAVY_DARK);
  // cargo box (left)
  fillRoundRect(c, cx - s * 0.40, s * 0.26, s * 0.46, s * 0.30, s * 0.03, WHITE);
  // cab (right)
  fillRoundRect(c, cx - s * 0.02, s * 0.26, s * 0.44, s * 0.30, s * 0.03, WHITE);
  // wheels
  fillCircle(c, cx - s * 0.26, s * 0.66, s * 0.075, NAVY_DARK);
  fillCircle(c, cx - s * 0.26, s * 0.66, s * 0.033, WHITE);
  fillCircle(c, cx + s * 0.22, s * 0.66, s * 0.075, NAVY_DARK);
  fillCircle(c, cx + s * 0.22, s * 0.66, s * 0.033, WHITE);
  // orange accent stripe
  fillRoundRect(c, cx - s * 0.26, s * 0.78, s * 0.52, s * 0.055, s * 0.02, ORANGE);
}

// Full icon: navy background fills whole square (fills Android corners).
function renderAppIcon(size) {
  const c = canvas(size, size, NAVY);
  drawBadge(c, size);
  return c.d;
}
// Adaptive icon: transparent background, badge centered with safe padding.
function renderAdaptive(size) {
  const c = canvas(size, size, null);
  drawBadge(c, size * 0.82);
  return c.d;
}
// Monochrome (themed adaptive): white badge + navy truck silhouette.
function renderMonochrome(size) {
  const c = canvas(size, size, null);
  fillRoundRect(c, 0, 0, size, size, size * 0.26, WHITE);
  const s = size, cx = s / 2;
  fillRoundRect(c, cx - s * 0.28, s * 0.28, s * 0.56, s * 0.34, s * 0.03, NAVY_DARK);
  fillRoundRect(c, cx - s * 0.02, s * 0.28, s * 0.34, s * 0.34, s * 0.03, NAVY_DARK);
  fillCircle(c, cx - s * 0.2, s * 0.68, s * 0.09, NAVY_DARK);
  fillCircle(c, cx + s * 0.2, s * 0.68, s * 0.09, NAVY_DARK);
  return c.d;
}
// Splash: navy full-bleed square, badge + wordmark bars.
function renderSplash(size) {
  const c = canvas(size, size, NAVY_DARK);
  drawBadge(c, size);
  // placeholder wordmark block (badge + bars read cleanly at small scale)
  fillRoundRect(c, size * 0.16, size * 0.84, size * 0.42, size * 0.02, size * 0.01, WHITE);
  fillRoundRect(c, size * 0.16, size * 0.88, size * 0.3, size * 0.02, size * 0.01, ORANGE);
  return c.d;
}
// Favicon: solid navy badge.
function renderFavicon(size) {
  const c = canvas(size, size, NAVY);
  drawBadge(c, size);
  return c.d;
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const targets = [
    ['icon.png', renderAppIcon(1024)],
    ['adaptive-icon.png', renderAdaptive(1024)],
    ['android-icon-monochrome.png', renderMonochrome(1024)],
    ['splash-icon.png', renderSplash(1024)],
    ['favicon.png', renderFavicon(96)],
  ];
  for (const [name, rgba] of targets) {
    const n = name === 'favicon.png' ? 96 : 1024;
    await fs.writeFile(path.join(OUT, name), encodePng(n, n, rgba));
  }
  console.log('Generated brand assets in', OUT);
}

main().catch((e) => { console.error(e); process.exit(1); });