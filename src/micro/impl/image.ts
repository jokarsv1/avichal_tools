/**
 * Image tools. Each takes the decoded image (ImageBitmap), the options and the original file, and returns a canvas
 * to preview/download (plus optional rows, notes or extra files). Everything runs on the user's device.
 */
import type { Opts } from '../types';
import { decodeImage } from '../../lib/image.ts';
import { SOCIAL_SIZES } from '../data/social.ts';

type Out = { canvas?: HTMLCanvasElement; previewOnly?: boolean; type?: string; quality?: number; name?: string; rows?: [string, string][]; note?: string; html?: string; files?: { name: string; blob: Blob }[]; error?: string };
type ImgFn = (bmp: ImageBitmap, o: Opts, file: File) => Out | Promise<Out>;
type FileFn = (files: File[], o: Opts) => Out | Promise<Out>;

const N = (v: unknown, d = 0) => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '')); return Number.isFinite(x) ? x : d; };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const base = (f: File) => (f.name || 'image').replace(/\.[^.]+$/, '');
const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${(n / 1024).toFixed(1)} KB`);
/** Keep JPEG/WebP photos in their format (smaller), everything else as PNG. */
const keep = (f: File) => (f.type === 'image/jpeg' || f.type === 'image/webp' ? f.type : /\.(heic|heif)$/i.test(f.name) ? 'image/jpeg' : 'image/png');
const MAX = 4096;

export function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
const ctx2 = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!;
/** Draw the image onto a canvas, scaling very large photos down to MAX px for pixel-level work. */
function draw(bmp: ImageBitmap, max = MAX) {
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = canvas(bmp.width * k, bmp.height * k);
  ctx2(c).drawImage(bmp, 0, 0, c.width, c.height);
  return { c, scaled: k < 1 };
}
const scaledNote = (s: boolean) => (s ? `Large image: processed at ${MAX}px on the longest side.` : '');

/* ---------- Pixel helpers ---------- */
function boxPass(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number, horiz: boolean) {
  const n = horiz ? w : h, lines = horiz ? h : w, step = horiz ? 4 : w * 4;
  const acc = new Float64Array(n + 1);
  for (let line = 0; line < lines; line++) {
    const b0 = horiz ? line * w * 4 : line * 4;
    for (let ch = 0; ch < 4; ch++) {
      for (let i = 0; i < n; i++) acc[i + 1] = acc[i] + src[b0 + i * step + ch];
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n - 1, i + r); dst[b0 + i * step + ch] = (acc[b + 1] - acc[a]) / (b - a + 1); }
    }
  }
}
/** Approximate Gaussian blur: three box blurs, horizontal then vertical. */
export function blurPixels(px: Uint8ClampedArray, w: number, h: number, radius: number): Uint8ClampedArray {
  if (radius < 1) return px.slice();
  const r = Math.max(1, Math.round(radius / 1.8));
  let a = px.slice(), b = new Uint8ClampedArray(px.length);
  for (let i = 0; i < 3; i++) { boxPass(a, b, w, h, r, true); boxPass(b, a, w, h, r, false); }
  return a;
}
const gray = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
function map(bmp: ImageBitmap, f: (d: Uint8ClampedArray, w: number, h: number) => void, file: File, extra: Partial<Out> = {}): Out {
  const { c, scaled } = draw(bmp);
  const x = ctx2(c), id = x.getImageData(0, 0, c.width, c.height);
  f(id.data, c.width, c.height);
  x.putImageData(id, 0, 0);
  return { canvas: c, type: keep(file), note: scaledNote(scaled), ...extra };
}
/** Brightness, contrast, saturation (−100…100), warmth, plus optional grey/sepia/invert. */
export function adjust(d: Uint8ClampedArray, o: { brightness?: number; contrast?: number; saturation?: number; warmth?: number }) {
  const br = (o.brightness ?? 0) * 2.55, ct = (o.contrast ?? 0) / 100, sat = 1 + (o.saturation ?? 0) / 100, warm = (o.warmth ?? 0) * 0.6;
  const cf = ct >= 0 ? 1 / Math.max(0.01, 1 - ct) : 1 + ct;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    r = (r - 128) * cf + 128 + br; g = (g - 128) * cf + 128 + br; b = (b - 128) * cf + 128 + br;
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = l + (r - l) * sat + warm; g = l + (g - l) * sat; b = l + (b - l) * sat - warm;
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
}

/* ---------- EXIF ---------- */
const EXIF_TAGS: Record<number, string> = { 0x010f: 'Camera make', 0x0110: 'Camera model', 0x0112: 'Orientation', 0x0131: 'Software', 0x0132: 'Modified', 0x013b: 'Artist', 0x8298: 'Copyright', 0x9003: 'Taken', 0x829a: 'Exposure', 0x829d: 'Aperture', 0x8827: 'ISO', 0x920a: 'Focal length', 0xa405: 'Focal length (35 mm)', 0x9209: 'Flash', 0xa434: 'Lens', 0xa002: 'Width (EXIF)', 0xa003: 'Height (EXIF)', 0x9010: 'Time zone', 0xa430: 'Owner', 0xa431: 'Camera serial number' };
export function readExif(bytes: Uint8Array): { tags: Record<string, string>; gps?: { lat: number; lon: number; alt?: number } } | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let p = 2;
  while (p + 4 < bytes.length && bytes[p] === 0xff) {
    const marker = bytes[p + 1], len = (bytes[p + 2] << 8) | bytes[p + 3];
    if (marker === 0xe1 && String.fromCharCode(...bytes.subarray(p + 4, p + 8)) === 'Exif') return parseTiff(bytes.subarray(p + 10, p + 2 + len));
    if (marker === 0xda) break;
    p += 2 + len;
  }
  return null;
}
function parseTiff(t: Uint8Array) {
  const dv = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const le = dv.getUint16(0) === 0x4949;
  const u16 = (o: number) => dv.getUint16(o, le), u32 = (o: number) => dv.getUint32(o, le), s32 = (o: number) => dv.getInt32(o, le);
  const SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const read = (e: number) => {
    const type = u16(e + 2), n = u32(e + 4), size = (SIZE[type] ?? 1) * n, off = size > 4 ? u32(e + 8) : e + 8;
    if (off + size > t.length) return null;
    const vals: number[] = [];
    if (type === 2) return String.fromCharCode(...t.subarray(off, off + n)).replace(/\0+$/, '').trim();
    for (let i = 0; i < Math.min(n, 8); i++) {
      if (type === 3) vals.push(u16(off + i * 2));
      else if (type === 4) vals.push(u32(off + i * 4));
      else if (type === 9) vals.push(s32(off + i * 4));
      else if (type === 5) vals.push(u32(off + i * 8) / (u32(off + i * 8 + 4) || 1));
      else if (type === 10) vals.push(s32(off + i * 8) / (s32(off + i * 8 + 4) || 1));
      else vals.push(t[off + i]);
    }
    return vals;
  };
  const ifd = (o: number) => { const out = new Map<number, string | number[] | null>(); if (o + 2 > t.length) return out; const n = u16(o); for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; if (e + 12 > t.length) break; out.set(u16(e), read(e)); } return out; };
  const ifd0 = ifd(u32(4));
  const all = new Map(ifd0);
  const ex = ifd0.get(0x8769); if (Array.isArray(ex)) for (const [k, v] of ifd(ex[0])) all.set(k, v);
  const tags: Record<string, string> = {};
  for (const [k, v] of all) {
    const name = EXIF_TAGS[k]; if (!name || v == null) continue;
    let s = Array.isArray(v) ? v[0] : v;
    if (k === 0x829a && typeof s === 'number') s = s < 1 ? `1/${Math.round(1 / s)} s` : `${s} s`;
    else if (k === 0x829d && typeof s === 'number') s = `f/${s.toFixed(1)}`;
    else if ((k === 0x920a || k === 0xa405) && typeof s === 'number') s = `${Math.round(s * 10) / 10} mm`;
    else if (k === 0x9209 && typeof s === 'number') s = s & 1 ? 'Fired' : 'Did not fire';
    else if (k === 0x0112 && typeof s === 'number') s = ['', 'Normal', 'Flipped', 'Rotated 180°', 'Flipped vertically', 'Rotated & flipped', 'Rotated 90° clockwise', 'Rotated & flipped', 'Rotated 90° anticlockwise'][s] ?? String(s);
    tags[name] = String(s);
  }
  let gps: { lat: number; lon: number; alt?: number } | undefined;
  const gp = ifd0.get(0x8825);
  if (Array.isArray(gp)) {
    const g = ifd(gp[0]);
    const dms = (v: unknown) => (Array.isArray(v) && v.length >= 3 ? v[0] + v[1] / 60 + v[2] / 3600 : NaN);
    const lat = dms(g.get(2)) * (g.get(1) === 'S' ? -1 : 1), lon = dms(g.get(4)) * (g.get(3) === 'W' ? -1 : 1);
    const alt = g.get(6);
    if (Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon)) gps = { lat, lon, alt: Array.isArray(alt) ? alt[0] : undefined };
  }
  return { tags, gps };
}
/** Remove metadata without re-encoding: JPEG APP1/APP13/COM segments, PNG text/eXIf/time chunks. */
export function stripMeta(bytes: Uint8Array, type: string): { bytes: Uint8Array; removed: string[] } | null {
  const removed: string[] = [];
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    const parts: Uint8Array[] = [bytes.subarray(0, 2)];
    let p = 2;
    while (p + 4 <= bytes.length && bytes[p] === 0xff) {
      const m = bytes[p + 1];
      if (m === 0xda) { parts.push(bytes.subarray(p)); break; }
      const len = (bytes[p + 2] << 8) | bytes[p + 3];
      const seg = bytes.subarray(p, p + 2 + len);
      const id = String.fromCharCode(...bytes.subarray(p + 4, p + 9));
      if (m === 0xe1) removed.push(id.startsWith('Exif') ? 'EXIF (camera, date, GPS)' : 'XMP');
      else if (m === 0xed) removed.push('IPTC / Photoshop');
      else if (m === 0xfe) removed.push('Comment');
      else parts.push(seg);
      p += 2 + len;
    }
    const out = new Uint8Array(parts.reduce((t, x) => t + x.length, 0));
    let o = 0; for (const x of parts) { out.set(x, o); o += x.length; }
    return { bytes: out, removed };
  }
  if (type === 'image/png' && bytes[1] === 0x50) {
    const parts: Uint8Array[] = [bytes.subarray(0, 8)];
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let p = 8;
    while (p + 12 <= bytes.length) {
      const len = dv.getUint32(p), kind = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
      const chunk = bytes.subarray(p, p + 12 + len);
      if (['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME'].includes(kind)) removed.push(kind === 'eXIf' ? 'EXIF' : kind === 'tIME' ? 'Modified time' : 'Text notes');
      else parts.push(chunk);
      p += 12 + len;
    }
    const out = new Uint8Array(parts.reduce((t, x) => t + x.length, 0));
    let o = 0; for (const x of parts) { out.set(x, o); o += x.length; }
    return { bytes: out, removed: [...new Set(removed)] };
  }
  return null;
}

/* ---------- Palette (k-means on a thumbnail) ---------- */
export function palette(px: Uint8ClampedArray, k: number): { rgb: [number, number, number]; share: number }[] {
  const pts: number[][] = [];
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) pts.push([px[i], px[i + 1], px[i + 2]]);
  if (!pts.length) return [];
  // Spread the starting centres by repeatedly picking the point farthest from those chosen so far.
  let cs = [pts[Math.floor(pts.length / 2)].slice()];
  while (cs.length < k) { let best = pts[0], bd = -1; for (let i = 0; i < pts.length; i += 7) { const p = pts[i]; const d = Math.min(...cs.map((c) => (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2)); if (d > bd) { bd = d; best = p; } } cs.push(best.slice()); }
  const lab = new Int32Array(pts.length);
  for (let it = 0; it < 12; it++) {
    const sum = cs.map(() => [0, 0, 0, 0]);
    pts.forEach((p, i) => { let b = 0, bd = Infinity; cs.forEach((c, j) => { const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2; if (d < bd) { bd = d; b = j; } }); lab[i] = b; const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
    cs = sum.map((s, j) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cs[j]));
  }
  const counts = cs.map(() => 0); lab.forEach((l) => counts[l]++);
  return cs.map((c, i) => ({ rgb: c.map(Math.round) as [number, number, number], share: counts[i] / pts.length })).filter((c) => c.share > 0.004).sort((a, b) => b.share - a.share);
}
const hex = (c: number[]) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
const copyBlock = (text: string, label: string, rows = 6) => `<div class="mt-code"><textarea readonly rows="${rows}" spellcheck="false" style="width:100%;font-family:var(--mono);font-size:.82rem;padding-right:110px">${esc(text)}</textarea><button type="button" class="btn btn-sm" onclick="navigator.clipboard.writeText(this.previousElementSibling.value);this.textContent='✅ Copied'">📋 ${label}</button></div>`;

/* ---------- Text on images ---------- */
const FONTS: Record<string, string> = { sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', display: '"Bricolage Grotesque Variable", system-ui, sans-serif', serif: 'Georgia, "Times New Roman", serif', hand: 'Kalam, "Comic Sans MS", cursive', mono: 'ui-monospace, Menlo, Consolas, monospace', impact: 'Impact, "Arial Black", "Helvetica Neue", Arial, sans-serif' };
async function ready(font: string) { try { await document.fonts.load(font); } catch { /* use fallback */ } }
function wrap(x: CanvasRenderingContext2D, text: string, maxW: number) {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/)) { const t = line ? `${line} ${w}` : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    out.push(line);
  }
  return out;
}

/* ---------- Social sizes ---------- */
function fitInto(bmp: ImageBitmap, W: number, H: number, mode: string, bg: string) {
  const c = canvas(W, H), x = ctx2(c);
  const cover = Math.max(W / bmp.width, H / bmp.height), contain = Math.min(W / bmp.width, H / bmp.height);
  if (mode === 'cover') { const w = bmp.width * cover, h = bmp.height * cover; x.drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h); return c; }
  if (mode === 'blur') {
    const s = canvas(Math.ceil(W / 8), Math.ceil(H / 8)), sx = ctx2(s), w0 = bmp.width * cover / 8, h0 = bmp.height * cover / 8;
    sx.drawImage(bmp, (s.width - w0) / 2, (s.height - h0) / 2, w0, h0);
    const id = sx.getImageData(0, 0, s.width, s.height); id.data.set(blurPixels(id.data, s.width, s.height, 6)); sx.putImageData(id, 0, 0);
    x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, W, H);
  } else { x.fillStyle = bg || '#ffffff'; x.fillRect(0, 0, W, H); }
  const w = bmp.width * contain, h = bmp.height * contain;
  x.drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h);
  return c;
}

/* ---------- ICO ---------- */
async function ico(pngs: { size: number; blob: Blob }[]) {
  const datas = await Promise.all(pngs.map(async (p) => new Uint8Array(await p.blob.arrayBuffer())));
  const head = 6 + 16 * pngs.length, total = head + datas.reduce((t, d) => t + d.length, 0);
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint16(2, 1, true); dv.setUint16(4, pngs.length, true);
  let off = head;
  pngs.forEach((p, i) => { const e = 6 + i * 16; out[e] = p.size >= 256 ? 0 : p.size; out[e + 1] = p.size >= 256 ? 0 : p.size; dv.setUint16(e + 4, 1, true); dv.setUint16(e + 6, 32, true); dv.setUint32(e + 8, datas[i].length, true); dv.setUint32(e + 12, off, true); out.set(datas[i], off); off += datas[i].length; });
  return new Blob([out], { type: 'image/x-icon' });
}
const toBlob = (c: HTMLCanvasElement, type = 'image/png', q = 0.92) => new Promise<Blob>((res) => c.toBlob((b) => res(b!), type, q));

const I: Record<string, ImgFn> = {
  /* Filters */
  'grayscale-image': (b, o, f) => map(b, (d) => { const k = N(o.amount, 100) / 100; for (let i = 0; i < d.length; i += 4) { const g = gray(d, i); d[i] += (g - d[i]) * k; d[i + 1] += (g - d[i + 1]) * k; d[i + 2] += (g - d[i + 2]) * k; } }, f),
  'sepia-image': (b, o, f) => map(b, (d) => { const k = N(o.amount, 100) / 100; for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], bl = d[i + 2]; d[i] = r + (Math.min(255, r * 0.393 + g * 0.769 + bl * 0.189) - r) * k; d[i + 1] = g + (Math.min(255, r * 0.349 + g * 0.686 + bl * 0.168) - g) * k; d[i + 2] = bl + (Math.min(255, r * 0.272 + g * 0.534 + bl * 0.131) - bl) * k; } }, f),
  'invert-image': (b, _o, f) => map(b, (d) => { for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; } }, f),
  'blur-image': (b, o, f) => map(b, (d, w, h) => d.set(blurPixels(d, w, h, N(o.radius, 8) * Math.max(w, h) / 1000)), f),
  'sharpen-image': (b, o, f) => map(b, (d, w, h) => { const bl = blurPixels(d, w, h, N(o.radius, 2)), a = N(o.amount, 80) / 100; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = d[i + c] + (d[i + c] - bl[i + c]) * a * 1.5; }, f),
  'image-brightness-contrast': (b, o, f) => map(b, (d) => adjust(d, { brightness: N(o.brightness), contrast: N(o.contrast), saturation: N(o.saturation), warmth: N(o.warmth) }), f),
  'pixelate-image': (b, o, f) => { const { c } = draw(b); const s = Math.max(2, N(o.size, 12)) * Math.max(c.width, c.height) / 1000; const t = canvas(c.width / s, c.height / s); ctx2(t).drawImage(c, 0, 0, t.width, t.height); const x = ctx2(c); x.imageSmoothingEnabled = false; x.clearRect(0, 0, c.width, c.height); x.drawImage(t, 0, 0, c.width, c.height); return { canvas: c, type: keep(f) }; },
  'black-and-white-image': (b, o, f) => map(b, (d, w, h) => {
    const t = N(o.threshold, 128);
    if (!o.dither) { for (let i = 0; i < d.length; i += 4) { const v = gray(d, i) >= t ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; } return; }
    const g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) g[i] = gray(d, i * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, old = g[i], v = old >= t ? 255 : 0, e = old - v; g[i] = v; if (x + 1 < w) g[i + 1] += (e * 7) / 16; if (y + 1 < h) { if (x) g[i + w - 1] += (e * 3) / 16; g[i + w] += (e * 5) / 16; if (x + 1 < w) g[i + w + 1] += e / 16; } }
    for (let i = 0; i < w * h; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g[i];
  }, f, { type: 'image/png' }),
  'photo-to-sketch': (b, o, f) => map(b, (d, w, h) => {
    const g = new Uint8ClampedArray(d.length); for (let i = 0; i < d.length; i += 4) { const v = gray(d, i); g[i] = g[i + 1] = g[i + 2] = 255 - v; g[i + 3] = 255; }
    const bl = blurPixels(g, w, h, N(o.detail, 10) * Math.max(w, h) / 1000 + 1), dark = N(o.darkness, 50) / 50;
    for (let i = 0; i < d.length; i += 4) { const base = gray(d, i), inv = bl[i]; let v = inv >= 255 ? 255 : Math.min(255, (base * 255) / (255 - inv)); v = 255 * (v / 255) ** (1 + dark); d[i] = d[i + 1] = d[i + 2] = v; }
  }, f),
  'remove-white-background': (b, o, f) => map(b, (d, w, h) => {
    const tol = N(o.tolerance, 30), feather = 25, isBg = (i: number) => Math.min(d[i], d[i + 1], d[i + 2]) >= 255 - tol;
    const alphaFor = (i: number) => { const m = 255 - Math.min(d[i], d[i + 1], d[i + 2]); return m <= tol ? 0 : m >= tol + feather ? 255 : ((m - tol) / feather) * 255; };
    if (o.edges) {
      const seen = new Uint8Array(w * h), stack: number[] = [];
      for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
      while (stack.length) { const p = stack.pop()!; if (seen[p] || !isBg(p * 4) && alphaFor(p * 4) === 255) continue; seen[p] = 1; d[p * 4 + 3] = Math.min(d[p * 4 + 3], alphaFor(p * 4)); if (!isBg(p * 4)) continue; const x = p % w, y = (p / w) | 0; if (x) stack.push(p - 1); if (x < w - 1) stack.push(p + 1); if (y) stack.push(p - w); if (y < h - 1) stack.push(p + w); }
    } else for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.min(d[i + 3], alphaFor(i));
  }, f, { type: 'image/png', note: 'Saved as PNG so the background stays transparent.' }),

  /* Transforms */
  'flip-image': (b, o, f) => { const { c } = draw(b, 8192); const t = canvas(c.width, c.height), x = ctx2(t); const v = o.dir === 'vertical'; x.translate(v ? 0 : t.width, v ? t.height : 0); x.scale(v ? 1 : -1, v ? -1 : 1); x.drawImage(c, 0, 0); return { canvas: t, type: keep(f) }; },
  'rotate-image': (b, o, f) => {
    const { c } = draw(b, 8192);
    const deg = o.angle === 'custom' ? N(o.custom, 0) : N(o.angle, 90), r = (deg * Math.PI) / 180;
    const W = Math.abs(c.width * Math.cos(r)) + Math.abs(c.height * Math.sin(r)), H = Math.abs(c.width * Math.sin(r)) + Math.abs(c.height * Math.cos(r));
    const t = canvas(W, H), x = ctx2(t);
    const right = deg % 90 === 0;
    if (!right && !o.transparent) { x.fillStyle = String(o.bg || '#ffffff'); x.fillRect(0, 0, t.width, t.height); }
    x.translate(t.width / 2, t.height / 2); x.rotate(r); x.drawImage(c, -c.width / 2, -c.height / 2);
    return { canvas: t, type: !right && o.transparent ? 'image/png' : keep(f) };
  },
  'round-corners-image': (b, o, f) => { const { c } = draw(b, 8192); const t = canvas(c.width, c.height), x = ctx2(t); const r = (N(o.radius, 8) / 100) * Math.min(c.width, c.height); x.beginPath(); x.roundRect(0, 0, t.width, t.height, r); x.clip(); x.drawImage(c, 0, 0); return { canvas: t, type: 'image/png' }; },
  'circle-crop-image': (b, o, f) => { const s = Math.min(b.width, b.height), out = Math.min(s, N(o.size, 0) || s); const t = canvas(out, out), x = ctx2(t); x.beginPath(); x.arc(out / 2, out / 2, out / 2, 0, Math.PI * 2); x.clip(); if (o.bg && o.bgOn) { x.fillStyle = String(o.bg); x.fillRect(0, 0, out, out); } const zoom = 1 / Math.max(0.2, N(o.zoom, 100) / 100); const src = s * zoom; x.drawImage(b, (b.width - src) / 2, (b.height - src) / 2, src, src, 0, 0, out, out); if (N(o.ring, 0) > 0) { x.lineWidth = (N(o.ring, 0) / 100) * out; x.strokeStyle = String(o.ringColor || '#2541d6'); x.beginPath(); x.arc(out / 2, out / 2, out / 2 - x.lineWidth / 2, 0, Math.PI * 2); x.stroke(); } return { canvas: t, type: 'image/png', name: `${base(f)}-circle.png` }; },
  'add-border-to-image': (b, o, f) => { const { c } = draw(b, 8192); const w = Math.round((N(o.width, 3) / 100) * Math.max(c.width, c.height)); const t = canvas(c.width + 2 * w, c.height + 2 * w), x = ctx2(t); const r = (N(o.radius, 0) / 100) * Math.min(t.width, t.height); x.fillStyle = String(o.color || '#ffffff'); x.beginPath(); x.roundRect(0, 0, t.width, t.height, r); x.fill(); x.save(); x.beginPath(); x.roundRect(w, w, c.width, c.height, Math.max(0, r - w)); x.clip(); x.drawImage(c, w, w); x.restore(); return { canvas: t, type: r ? 'image/png' : keep(f) }; },

  /* Text */
  'add-text-to-image': async (b, o, f) => {
    const { c } = draw(b, 8192), x = ctx2(c);
    const size = (N(o.size, 8) / 100) * c.width, font = `${o.bold ? '700' : '400'} ${size}px ${FONTS[String(o.font)] ?? FONTS.sans}`;
    await ready(font); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
    const lines = wrap(x, String(o.text ?? ''), c.width * 0.9), lh = size * 1.2;
    const cx = (N(o.x, 50) / 100) * c.width, cy = (N(o.y, 50) / 100) * c.height - ((lines.length - 1) * lh) / 2;
    if (o.box) { const w = Math.max(...lines.map((l) => x.measureText(l).width)) + size, h = lines.length * lh + size * 0.4; x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.roundRect(cx - w / 2, cy - lh / 2 - size * 0.2, w, h, size * 0.25); x.fill(); }
    lines.forEach((l, i) => { if (o.stroke) { x.lineWidth = size / 8; x.strokeStyle = '#000'; x.lineJoin = 'round'; x.strokeText(l, cx, cy + i * lh); } x.fillStyle = String(o.color || '#ffffff'); x.fillText(l, cx, cy + i * lh); });
    return { canvas: c, type: keep(f) };
  },
  'add-watermark-to-image': async (b, o, f) => {
    const { c } = draw(b, 8192), x = ctx2(c);
    const text = String(o.text || '© SaralKit'), size = (N(o.size, 5) / 100) * c.width, font = `700 ${size}px ${FONTS.sans}`;
    await ready(font); x.font = font; x.globalAlpha = N(o.opacity, 35) / 100; x.fillStyle = String(o.color || '#ffffff'); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = size / 18;
    const pos = String(o.pos || 'tile'), m = size * 0.8;
    if (pos === 'tile') { x.textAlign = 'center'; x.textBaseline = 'middle'; const tw = x.measureText(text).width + size * 3, th = size * 4; x.translate(c.width / 2, c.height / 2); x.rotate(-Math.PI / 6); const R = Math.hypot(c.width, c.height); for (let yy = -R; yy < R; yy += th) for (let xx = -R + ((yy / th) % 2 ? tw / 2 : 0); xx < R; xx += tw) { x.strokeText(text, xx, yy); x.fillText(text, xx, yy); } }
    else { const [v, h] = pos.split('-'); x.textAlign = h === 'left' ? 'left' : h === 'right' ? 'right' : 'center'; x.textBaseline = v === 'top' ? 'top' : v === 'bottom' ? 'bottom' : 'middle'; const px = h === 'left' ? m : h === 'right' ? c.width - m : c.width / 2, py = v === 'top' ? m : v === 'bottom' ? c.height - m : c.height / 2; x.strokeText(text, px, py); x.fillText(text, px, py); }
    return { canvas: c, type: keep(f) };
  },
  'meme-generator': async (b, o, f) => {
    const { c } = draw(b, 2400), x = ctx2(c);
    const size = (N(o.size, 10) / 100) * c.width, font = `900 ${size}px ${FONTS.impact}`;
    await ready(font); x.font = font; x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = size / 7; x.lineJoin = 'round';
    const put = (t: string, top: boolean) => { const lines = wrap(x, o.caps === false ? t : t.toUpperCase(), c.width * 0.94); const lh = size * 1.05; lines.forEach((l, i) => { const y = top ? size * 0.15 + size + i * lh : c.height - size * 0.25 - (lines.length - 1 - i) * lh; x.strokeText(l, c.width / 2, y); x.fillText(l, c.width / 2, y); }); };
    if (String(o.top ?? '').trim()) put(String(o.top), true);
    if (String(o.bottom ?? '').trim()) put(String(o.bottom), false);
    return { canvas: c, type: 'image/jpeg', name: `${base(f)}-meme.jpg` };
  },

  /* Information and conversions */
  'image-to-base64': async (b, o, f) => {
    const bytes = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const b64 = btoa(s), mime = f.type || 'image/png', url = `data:${mime};base64,${b64}`;
    const fmt = String(o.format || 'data');
    const text = fmt === 'raw' ? b64 : fmt === 'css' ? `background-image: url("${url}");` : fmt === 'html' ? `<img src="${url}" alt="" width="${b.width}" height="${b.height}">` : fmt === 'md' ? `![image](${url})` : url;
    return { rows: [['Image', `${b.width} × ${b.height}px, ${mime}`], ['File size', kb(f.size)], ['Base64 length', `${text.length.toLocaleString('en-IN')} characters (${kb(text.length)})`]], html: copyBlock(text, 'Copy', 7), note: f.size > 100 * 1024 ? 'Tip: Base64 makes files about 33% bigger. Inline only small images (icons, under ~10 KB).' : '' };
  },
  'image-info': async (b, _o, f) => {
    const g = (a: number, c: number): number => (c ? g(c, a % c) : a), k = g(b.width, b.height);
    const { c } = draw(b, 512); const d = ctx2(c).getImageData(0, 0, c.width, c.height).data; let alpha = false; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { alpha = true; break; }
    const bytes = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
    let dpi = '';
    if (bytes[0] === 0xff && bytes[2] === 0xff && bytes[3] === 0xe0 && bytes[13] === 1) dpi = `${(bytes[14] << 8) | bytes[15]} × ${(bytes[16] << 8) | bytes[17]} DPI`;
    const ex = readExif(bytes);
    return { rows: [['Dimensions', `${b.width} × ${b.height} px`], ['Megapixels', `${((b.width * b.height) / 1e6).toFixed(2)} MP`], ['Aspect ratio', `${b.width / k}:${b.height / k}`], ['File size', kb(f.size)], ['Type', f.type || f.name.split('.').pop() || '?'], ['Transparency', alpha ? 'Yes' : 'No'], ['DPI', dpi || 'Not set'], ['Print size at 300 DPI', `${((b.width / 300) * 2.54).toFixed(1)} × ${((b.height / 300) * 2.54).toFixed(1)} cm`], ...(ex?.tags['Camera model'] ? [['Camera', `${ex.tags['Camera make'] ?? ''} ${ex.tags['Camera model']}`.trim()] as [string, string]] : []), ...(ex?.gps ? [['Location', 'Contains GPS location ⚠️'] as [string, string]] : [])] };
  },
  'exif-viewer': async (_b, _o, f) => {
    const ex = readExif(new Uint8Array(await f.slice(0, 262144).arrayBuffer()));
    if (!ex || (!Object.keys(ex.tags).length && !ex.gps)) return { rows: [['Metadata', 'No EXIF data found']], note: f.type === 'image/jpeg' ? 'This photo has no camera details: it may already have been cleaned (WhatsApp and most social apps strip EXIF).' : 'EXIF is read from JPEG photos. PNG, WebP and screenshots usually have none.' };
    const rows: [string, string][] = Object.entries(ex.tags);
    let html = '';
    if (ex.gps) { const { lat, lon } = ex.gps; rows.unshift(['📍 GPS location', `${lat.toFixed(6)}, ${lon.toFixed(6)}${ex.gps.alt != null ? ` · ${Math.round(ex.gps.alt)} m` : ''}`]); html = `<p><a href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}" target="_blank" rel="noopener nofollow">Open this location on a map ↗</a></p>`; }
    return { rows, html, note: ex.gps ? '⚠️ This photo reveals where it was taken. Remove it with the EXIF remover before sharing.' : '' };
  },
  'exif-remover': async (b, _o, f) => {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const ex = f.type === 'image/jpeg' ? readExif(bytes) : null;
    const rotated = ex && ex.tags.Orientation && ex.tags.Orientation !== 'Normal';
    const stripped = rotated ? null : stripMeta(bytes, f.type);
    if (stripped) {
      const blob = new Blob([stripped.bytes as BlobPart], { type: f.type });
      return { files: [{ name: `${base(f)}-clean.${f.type === 'image/png' ? 'png' : 'jpg'}`, blob }], rows: [['Removed', stripped.removed.length ? [...new Set(stripped.removed)].join(', ') : 'Nothing: no metadata found'], ['Before', kb(f.size)], ['After', kb(blob.size)], ['Quality', 'Untouched (no re-compression)']] };
    }
    const { c } = draw(b, 16384);
    return { canvas: c, type: f.type === 'image/png' ? 'image/png' : 'image/jpeg', quality: 0.95, name: `${base(f)}-clean.${f.type === 'image/png' ? 'png' : 'jpg'}`, rows: [['Removed', 'All metadata (image re-saved)']], note: rotated ? 'The photo was rotated by its EXIF tag, so it was re-saved upright at high quality.' : '' };
  },
  'image-color-palette': (b, o) => {
    const { c } = draw(b, 96); const d = ctx2(c).getImageData(0, 0, c.width, c.height).data;
    const p = palette(d, Math.min(12, Math.max(2, N(o.count, 6))));
    const cols = p.map((x) => hex(x.rgb));
    return { rows: p.map((x) => [hex(x.rgb), `${Math.round(x.share * 100)}% of the image`] as [string, string]), html: `<div class="mt-sws">${p.map((x) => { const h = hex(x.rgb), light = 0.299 * x.rgb[0] + 0.587 * x.rgb[1] + 0.114 * x.rgb[2] > 150; return `<button type="button" class="mt-sw" style="background:${h};color:${light ? '#111827' : '#fff'}" onclick="navigator.clipboard.writeText('${h}');this.dataset.done=1"><b>${Math.round(x.share * 100)}%</b><span>${h}</span></button>`; }).join('')}</div>` + copyBlock(`:root {\n${cols.map((h, i) => `  --palette-${i + 1}: ${h};`).join('\n')}\n}`, 'Copy CSS', 4) };
  },
  'svg-to-png': async (b, o, f) => {
    const scale = N(o.scale, 2);
    const url = URL.createObjectURL(f);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const w = (img.naturalWidth || b.width) * scale, h = (img.naturalHeight || b.height) * scale;
      const c = canvas(w, h), x = ctx2(c);
      if (o.bgOn) { x.fillStyle = String(o.bg || '#ffffff'); x.fillRect(0, 0, c.width, c.height); }
      x.drawImage(img, 0, 0, c.width, c.height);
      return { canvas: c, type: String(o.format || 'image/png'), name: `${base(f)}.${o.format === 'image/jpeg' ? 'jpg' : o.format === 'image/webp' ? 'webp' : 'png'}`, rows: [['Size', `${Math.round(w)} × ${Math.round(h)} px`]] };
    } finally { URL.revokeObjectURL(url); }
  },

  /* Making things */
  'favicon-generator': async (b, o, f) => {
    const pad = N(o.padding, 0) / 100, round = N(o.round, 0) / 100;
    const make = (s: number) => { const c = canvas(s, s), x = ctx2(c); if (o.bgOn) { x.fillStyle = String(o.bg || '#ffffff'); x.beginPath(); x.roundRect(0, 0, s, s, round * s); x.fill(); } const inner = s * (1 - 2 * pad), k = inner / Math.max(b.width, b.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, (s - b.width * k) / 2, (s - b.height * k) / 2, b.width * k, b.height * k); return c; };
    const sizes = [16, 32, 48, 180, 192, 512];
    const pngs = await Promise.all(sizes.map(async (s) => ({ size: s, blob: await toBlob(make(s)) })));
    const icoBlob = await ico(pngs.filter((p) => p.size <= 48));
    const name = (s: number) => (s === 180 ? 'apple-touch-icon.png' : s === 192 ? 'icon-192.png' : s === 512 ? 'icon-512.png' : `favicon-${s}x${s}.png`);
    const html = `<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">`;
    const manifest = JSON.stringify({ name: 'My site', short_name: 'Site', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }], theme_color: '#ffffff', background_color: '#ffffff', display: 'standalone' }, null, 2);
    return { canvas: make(256), previewOnly: true, files: [{ name: 'favicon.ico', blob: icoBlob }, ...pngs.filter((p) => p.size !== 16 && p.size !== 48).map((p) => ({ name: name(p.size), blob: p.blob })), { name: 'site.webmanifest', blob: new Blob([manifest], { type: 'application/manifest+json' }) }], html: copyBlock(html, 'Copy HTML', 4), note: 'Download all (ZIP), put the files in your site\'s root folder and paste the HTML into <head>.' };
  },
  'image-splitter': async (b, o, f) => {
    const rows = Math.min(10, Math.max(1, N(o.rows, 1))), cols = Math.min(10, Math.max(1, N(o.cols, 3)));
    let src: CanvasImageSource = b, W = b.width, H = b.height;
    if (o.square) { const tw = Math.min(W / cols, H / rows); const c = canvas(tw * cols, tw * rows); ctx2(c).drawImage(b, (W - c.width) / 2, (H - c.height) / 2, c.width, c.height, 0, 0, c.width, c.height); src = c; W = c.width; H = c.height; }
    const tw = W / cols, th = H / rows, type = keep(f), ext = type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png';
    const files: { name: string; blob: Blob }[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const t = canvas(tw, th); ctx2(t).drawImage(src, c * tw, r * th, tw, th, 0, 0, t.width, t.height); files.push({ name: `${base(f)}-${r * cols + c + 1}.${ext}`, blob: await toBlob(t, type, 0.95) }); }
    const prev = canvas(Math.min(900, W), Math.min(900, W) * (H / W)), px = ctx2(prev); px.drawImage(src as CanvasImageSource, 0, 0, prev.width, prev.height); px.strokeStyle = '#fff'; px.lineWidth = 3; for (let c = 1; c < cols; c++) { px.beginPath(); px.moveTo((c * prev.width) / cols, 0); px.lineTo((c * prev.width) / cols, prev.height); px.stroke(); } for (let r = 1; r < rows; r++) { px.beginPath(); px.moveTo(0, (r * prev.height) / rows); px.lineTo(prev.width, (r * prev.height) / rows); px.stroke(); }
    return { canvas: prev, previewOnly: true, files, note: `${rows * cols} pieces. For an Instagram grid, post them from the last piece to the first.` };
  },
};
for (const [slug, W, H, label] of SOCIAL_SIZES) {
  I[slug] = (b, o) => ({ canvas: fitInto(b, W, H, String(o.fit || 'blur'), String(o.bg || '#ffffff')), type: 'image/jpeg', quality: 0.92, name: `${slug.replace('-resizer', '')}-${W}x${H}.jpg`, rows: [[label, `${W} × ${H} px`]] });
}

/* ---------- Several images in ---------- */
const F: Record<string, FileFn> = {
  'combine-images': async (files, o) => {
    const imgs = await Promise.all(files.slice(0, 30).map((f) => decodeImage(f)));
    if (!imgs.length) return { error: 'Choose two or more images.' };
    const gap = N(o.gap, 0), dir = String(o.dir || 'horizontal');
    let W: number, H: number;
    const c = (() => {
      if (dir === 'grid') {
        const cols = Math.max(1, N(o.cols, 2)), cell = Math.min(1600, Math.max(...imgs.map((i) => Math.max(i.width, i.height))));
        const rows = Math.ceil(imgs.length / cols); W = cols * cell + (cols - 1) * gap; H = rows * cell + (rows - 1) * gap;
        const k = Math.min(1, 8000 / Math.max(W, H)); const t = canvas(W * k, H * k), x = ctx2(t);
        x.fillStyle = String(o.bg || '#ffffff'); x.fillRect(0, 0, t.width, t.height);
        imgs.forEach((im, i) => { const s = (cell * k) / Math.max(im.width, im.height), w = im.width * s, h = im.height * s, cx = (i % cols) * (cell + gap) * k, cy = Math.floor(i / cols) * (cell + gap) * k; x.drawImage(im, cx + (cell * k - w) / 2, cy + (cell * k - h) / 2, w, h); });
        return t;
      }
      const hor = dir === 'horizontal';
      const side = hor ? Math.min(...imgs.map((i) => i.height)) : Math.min(...imgs.map((i) => i.width));
      const target = o.same === false ? 0 : Math.min(side, 3000);
      const sz = imgs.map((i) => { const s = target ? target / (hor ? i.height : i.width) : Math.min(1, 3000 / Math.max(i.width, i.height)); return [i.width * s, i.height * s]; });
      W = hor ? sz.reduce((t, s) => t + s[0], 0) + gap * (imgs.length - 1) : Math.max(...sz.map((s) => s[0]));
      H = hor ? Math.max(...sz.map((s) => s[1])) : sz.reduce((t, s) => t + s[1], 0) + gap * (imgs.length - 1);
      const k = Math.min(1, 16000 / Math.max(W, H)); const t = canvas(W * k, H * k), x = ctx2(t);
      x.fillStyle = String(o.bg || '#ffffff'); x.fillRect(0, 0, t.width, t.height);
      let p = 0; imgs.forEach((im, i) => { const [w, h] = sz[i]; if (hor) { x.drawImage(im, p * k, ((H - h) / 2) * k, w * k, h * k); p += w + gap; } else { x.drawImage(im, ((W - w) / 2) * k, p * k, w * k, h * k); p += h + gap; } });
      return t;
    })();
    return { canvas: c, type: 'image/jpeg', quality: 0.92, name: `combined-${imgs.length}.jpg`, rows: [['Result', `${c.width} × ${c.height} px from ${imgs.length} images`]] };
  },
  'images-to-gif': async (files, o) => {
    const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
    const imgs = await Promise.all(files.slice(0, 120).map((f) => decodeImage(f)));
    if (imgs.length < 2) return { error: 'Choose at least two images (they become the frames).' };
    const W = Math.round(Math.min(N(o.width, 480), Math.max(...imgs.map((i) => i.width)))), H = Math.round((W * imgs[0].height) / imgs[0].width);
    const gif = GIFEncoder(), c = canvas(W, H), x = ctx2(c), delay = Math.round(N(o.delay, 500));
    for (const im of imgs) { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); const k = Math.min(W / im.width, H / im.height); x.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); const d = x.getImageData(0, 0, W, H).data; const pal = quantize(d, 256); gif.writeFrame(applyPalette(d, pal), W, H, { palette: pal, delay, repeat: o.loop === false ? -1 : 0 }); }
    gif.finish();
    const blob = new Blob([gif.bytes()], { type: 'image/gif' });
    return { files: [{ name: 'animation.gif', blob }], html: `<img src="${URL.createObjectURL(blob)}" alt="Your GIF" style="max-width:100%;border-radius:12px;border:1.5px solid var(--line)">`, rows: [['Frames', String(imgs.length)], ['Size', `${W} × ${H} px, ${kb(blob.size)}`], ['Speed', `${(delay / 1000).toFixed(2)} s per frame`]] };
  },
};

/* ---------- Merged tools ---------- */
const FILTERS: Record<string, string> = { grayscale: 'grayscale-image', bw: 'black-and-white-image', sepia: 'sepia-image', sketch: 'photo-to-sketch', invert: 'invert-image' };
I['photo-filters'] = (b, o, f) => I[FILTERS[String(o.filter)] ?? 'grayscale-image'](b, o, f);
const rotate = I['rotate-image'];
I['rotate-image'] = (b, o, f) => (o.angle === 'flipH' || o.angle === 'flipV' ? I['flip-image'](b, { dir: o.angle === 'flipV' ? 'vertical' : 'horizontal' }, f) : rotate(b, o, f));
// One page for "what's in this photo": size, type and DPI first, then camera, date and GPS.
const exif = I['exif-viewer'];
I['exif-viewer'] = async (b, o, f) => {
  const [info, ex] = await Promise.all([I['image-info'](b, o, f), exif(b, o, f)]);
  const seen = new Set((info.rows ?? []).map(([k]) => k));
  const extra = (ex.rows ?? []).filter(([k, v]) => !seen.has(k) && v !== 'No EXIF data found');
  return { ...ex, rows: [...(info.rows ?? []), ...extra], note: ex.note || (extra.length ? '' : 'No camera details (EXIF) in this image. WhatsApp and most social apps strip them.') };
};
export default { ...I, ...F };
