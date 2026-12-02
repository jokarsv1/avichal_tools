/** Design tools: colour maths (sRGB, HSL, HSV, CMYK, OKLCH, WCAG contrast) and CSS generators with live previews. */
import type { CalcResult, Opts } from '../types';

export type RGB = [number, number, number];
type C = (o: Opts) => CalcResult;
const N = (v: unknown, d = 0) => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '')); return Number.isFinite(x) ? x : d; };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const r1 = (x: number, d = 1) => +x.toFixed(d);
const clamp = (x: number, a = 0, b = 255) => Math.min(b, Math.max(a, x));

/* ---------- Parsing ---------- */
export const NAMED: Record<string, string> = {
  black: '000000', white: 'ffffff', red: 'ff0000', lime: '00ff00', blue: '0000ff', yellow: 'ffff00', cyan: '00ffff', aqua: '00ffff', magenta: 'ff00ff', fuchsia: 'ff00ff',
  silver: 'c0c0c0', gray: '808080', grey: '808080', maroon: '800000', olive: '808000', green: '008000', purple: '800080', teal: '008080', navy: '000080',
  orange: 'ffa500', pink: 'ffc0cb', hotpink: 'ff69b4', deeppink: 'ff1493', crimson: 'dc143c', tomato: 'ff6347', coral: 'ff7f50', salmon: 'fa8072', gold: 'ffd700',
  khaki: 'f0e68c', beige: 'f5f5dc', ivory: 'fffff0', lavender: 'e6e6fa', violet: 'ee82ee', indigo: '4b0082', orchid: 'da70d6', plum: 'dda0dd', turquoise: '40e0d0',
  skyblue: '87ceeb', steelblue: '4682b4', royalblue: '4169e1', dodgerblue: '1e90ff', midnightblue: '191970', slategray: '708090', chocolate: 'd2691e', brown: 'a52a2a',
  tan: 'd2b48c', sienna: 'a0522d', peru: 'cd853f', mintcream: 'f5fffa', seagreen: '2e8b57', forestgreen: '228b22', limegreen: '32cd32', olivedrab: '6b8e23', darkgreen: '006400',
  rebeccapurple: '663399', saddlebrown: '8b4513', firebrick: 'b22222', darkorange: 'ff8c00', goldenrod: 'daa520', wheat: 'f5deb3', linen: 'faf0e6', snow: 'fffafa', whitesmoke: 'f5f5f5', gainsboro: 'dcdcdc', lightgray: 'd3d3d3', darkgray: 'a9a9a9', dimgray: '696969',
};
const hexToRgb = (h: string): RGB => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const pctOr = (s: string, max: number) => (s.endsWith('%') ? (parseFloat(s) / 100) * max : parseFloat(s));
export function parseColor(input: unknown): { rgb: RGB; a: number } | null {
  let s = String(input ?? '').trim().toLowerCase().replace(/;$/, '');
  if (!s) return null;
  if (NAMED[s]) return { rgb: hexToRgb(NAMED[s]), a: 1 };
  let m = s.match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
    return { rgb: hexToRgb(h), a: h.length === 8 ? r1(parseInt(h.slice(6), 16) / 255, 3) : 1 };
  }
  m = s.match(/^(?:rgba?\()?\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?\s*\)?$/);
  if (m) return { rgb: [m[1], m[2], m[3]].map((x) => clamp(Math.round(pctOr(x, 255)))) as RGB, a: m[4] ? clamp(pctOr(m[4], 1), 0, 1) : 1 };
  m = s.match(/^hsla?\(\s*(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) return { rgb: hslToRgb(+m[1], +m[2], +m[3]), a: m[4] ? clamp(pctOr(m[4], 1), 0, 1) : 1 };
  m = s.match(/^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+(-?[\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+%?))?\)$/);
  if (m) return { rgb: oklchToRgb(pctOr(m[1], 1), +m[2], +m[3]), a: m[4] ? clamp(pctOr(m[4], 1), 0, 1) : 1 };
  if (typeof document !== 'undefined') {
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.fillStyle = '#010203';
    ctx.fillStyle = s;
    const v = String(ctx.fillStyle);
    if (v !== '#010203' || s.replace(/\s/g, '') === '#010203') return parseColor(v);
  }
  return null;
}

/* ---------- Conversions ---------- */
export const toHex = (c: RGB) => '#' + c.map((x) => Math.round(clamp(x)).toString(16).padStart(2, '0')).join('');
export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, r1(l * 100)];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round((h * 60 + 360) % 360), r1(s * 100), r1(l * 100)];
}
export function hslToRgb(h: number, s: number, l: number): RGB {
  s /= 100; l /= 100; h = ((h % 360) + 360) % 360;
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
function rgbToHsv([r, g, b]: RGB) { r /= 255; g /= 255; b /= 255; const max = Math.max(r, g, b), d = max - Math.min(r, g, b); const h = rgbToHsl([r * 255, g * 255, b * 255])[0]; return [h, r1(max ? (d / max) * 100 : 0), r1(max * 100)]; }
function rgbToCmyk([r, g, b]: RGB) { const k = 1 - Math.max(r, g, b) / 255; if (k >= 1) return [0, 0, 0, 100]; return [r, g, b].map((x) => Math.round(((1 - x / 255 - k) / (1 - k)) * 100)).concat(Math.round(k * 100)); }
const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const unlin = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export function rgbToOklch(c: RGB): [number, number, number] {
  const [r, g, b] = c.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}
function oklchRaw(L: number, C: number, H: number): RGB {
  const A = C * Math.cos((H * Math.PI) / 180), B = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [unlin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), unlin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), unlin(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
/** OKLCH to sRGB, reducing chroma until the colour fits the sRGB gamut. */
export function oklchToRgb(L: number, C: number, H: number): RGB {
  let c = C, x = oklchRaw(L, c, H);
  while (c > 0 && x.some((v) => v < -0.5 || v > 255.5)) { c -= 0.002; x = oklchRaw(L, c, H); }
  return x.map((v) => Math.round(clamp(v))) as RGB;
}
export const luminance = (c: RGB) => { const [r, g, b] = c.map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: RGB, b: RGB) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function nearestName(c: RGB) { let best = '', d = Infinity; for (const [n, h] of Object.entries(NAMED)) { const x = hexToRgb(h); const dd = (x[0] - c[0]) ** 2 * 0.3 + (x[1] - c[1]) ** 2 * 0.59 + (x[2] - c[2]) ** 2 * 0.11; if (dd < d) { d = dd; best = n; } } return d === 0 ? best : `close to ${best}`; }
const textOn = (c: RGB) => (contrast(c, [255, 255, 255]) >= contrast(c, [17, 24, 39]) ? '#ffffff' : '#111827');

/* ---------- Bits of HTML ---------- */
export const code = (css: string, label = 'Copy CSS') => `<div class="mt-code"><pre>${esc(css)}</pre><button type="button" class="btn btn-sm" onclick="navigator.clipboard.writeText(this.previousElementSibling.textContent);this.textContent='✅ Copied'">📋 ${label}</button></div>`;
const swatch = (hex: string, label = '', big = false) => `<button type="button" class="mt-sw${big ? ' big' : ''}" style="background:${hex};color:${textOn(hexToRgb(hex.slice(1)))}" title="Copy ${hex}" onclick="navigator.clipboard.writeText('${hex}');this.dataset.done=1"><b>${esc(label)}</b><span>${hex}</span></button>`;
const swatches = (items: [string, string][]) => `<div class="mt-sws">${items.map(([h, l]) => swatch(h, l)).join('')}</div><p class="hint">Tap a colour to copy it.</p>`;
const bad = (what = 'a colour'): CalcResult => ({ error: `That doesn't look like ${what}. Try #2541d6, rgb(37, 65, 214), hsl(230 70% 49%) or a name like teal.` });

function describe(o: Opts, key = 'c'): CalcResult {
  const p = parseColor(o[key]);
  if (!p) return bad();
  const { rgb, a } = p;
  const hex = toHex(rgb), [h, s, l] = rgbToHsl(rgb), [hh, hs, hv] = rgbToHsv(rgb), cmyk = rgbToCmyk(rgb), [L, C, H] = rgbToOklch(rgb);
  const cw = contrast(rgb, [255, 255, 255]), cb = contrast(rgb, [0, 0, 0]);
  const alpha = a < 1 ? Math.round(a * 255).toString(16).padStart(2, '0') : '';
  return {
    big: ['HEX', hex + alpha],
    rows: [
      ['RGB', a < 1 ? `rgba(${rgb.join(', ')}, ${a})` : `rgb(${rgb.join(', ')})`],
      ['HSL', a < 1 ? `hsla(${h}, ${s}%, ${l}%, ${a})` : `hsl(${h}, ${s}%, ${l}%)`],
      ['HSV / HSB', `${hh}°, ${hs}%, ${hv}%`],
      ['CMYK', cmyk.map((x) => x + '%').join(', ')],
      ['OKLCH', `oklch(${r1(L * 100)}% ${r1(C, 3)} ${r1(H)})`],
      ['Name', nearestName(rgb)],
      ['Contrast on white / black', `${r1(cw, 2)}:1 / ${r1(cb, 2)}:1`],
    ],
    html: `<div class="mt-prev" style="background:${hex};color:${textOn(rgb)};height:120px;display:grid;place-items:center;font:700 1.4rem var(--font-display)">${hex}</div>`,
  };
}

const SCALE = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
export function shades(rgb: RGB): [number, string][] {
  const [, C, H] = rgbToOklch(rgb);
  const Ls = [0.975, 0.94, 0.885, 0.81, 0.72, 0.635, 0.55, 0.47, 0.395, 0.33, 0.24];
  const cs = [0.12, 0.25, 0.48, 0.75, 0.92, 1, 0.96, 0.86, 0.74, 0.62, 0.48];
  return SCALE.map((k, i) => [k, toHex(oklchToRgb(Ls[i], C * cs[i], H))]);
}

const D: Record<string, C> = {
  'color-converter': (o) => describe(o),
  'color-picker': (o) => describe(o),
  'hex-to-rgb': (o) => describe(o),
  'rgb-to-hex': (o) => describe(o),

  'color-palette-generator': (o) => {
    const p = parseColor(o.c); if (!p) return bad();
    const [h, s, l] = rgbToHsl(p.rgb);
    const hues: Record<string, number[]> = { complementary: [0, 180], analogous: [-30, 0, 30], triadic: [0, 120, 240], 'split-complementary': [0, 150, 210], tetradic: [0, 90, 180, 270] };
    let cols: [string, string][];
    if (o.scheme === 'monochromatic') cols = [20, 35, l, 65, 82].map((x, i) => [toHex(hslToRgb(h, s, x)), ['Darkest', 'Dark', 'Base', 'Light', 'Lightest'][i]]);
    else cols = (hues[String(o.scheme)] ?? hues.analogous).map((d, i) => [toHex(hslToRgb(h + d, s, l)), d === 0 ? 'Base' : `${d > 0 ? '+' : ''}${d}°`]);
    if (o.scheme !== 'monochromatic' && o.extra) cols = cols.flatMap(([hex, lab]) => { const c = rgbToHsl(hexToRgb(hex.slice(1))); return [[hex, lab], [toHex(hslToRgb(c[0], c[1], Math.min(92, c[2] + 28))), `${lab} light`]] as [string, string][]; });
    return { big: ['Palette', `${cols.length} colours`], html: swatches(cols) + code(`:root {\n${cols.map(([hex], i) => `  --color-${i + 1}: ${hex};`).join('\n')}\n}`) };
  },

  'color-shades-generator': (o) => {
    const p = parseColor(o.c); if (!p) return bad();
    const sc = shades(p.rgb), name = String(o.name || 'brand').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'brand';
    const base = toHex(p.rgb);
    const [L] = rgbToOklch(p.rgb);
    const closest = sc.reduce((b, [k, h]) => (Math.abs(rgbToOklch(hexToRgb(h.slice(1)))[0] - L) < Math.abs(rgbToOklch(hexToRgb(b[1].slice(1)))[0] - L) ? [k, h] : b));
    return { big: ['Your colour sits at', `${name}-${closest[0]}`], html: swatches(sc.map(([k, h]) => [h, String(k)])) + code(`/* CSS variables */\n:root {\n${sc.map(([k, h]) => `  --${name}-${k}: ${h};`).join('\n')}\n}\n\n/* tailwind.config.js → theme.extend.colors */\n${name}: {\n${sc.map(([k, h]) => `  ${k}: '${h}',`).join('\n')}\n}`, 'Copy code'), note: `Built in OKLCH so every step looks evenly spaced. Your exact colour (${base}) can replace step ${closest[0]}.` };
  },

  'contrast-checker': (o) => {
    const f = parseColor(o.fg), b = parseColor(o.bg); if (!f || !b) return bad('two colours');
    const r = contrast(f.rgb, b.rgb);
    const pass = (x: number) => (r >= x ? '✅ Pass' : '❌ Fail');
    const rows: [string, string][] = [['Normal text, AA (4.5:1)', pass(4.5)], ['Large text, AA (3:1)', pass(3)], ['Normal text, AAA (7:1)', pass(7)], ['Large text, AAA (4.5:1)', pass(4.5)], ['Buttons, icons, borders (3:1)', pass(3)]];
    if (r < 4.5) {
      const [L, C, H] = rgbToOklch(f.rgb), bgL = luminance(b.rgb);
      const dir = bgL > 0.18 ? -1 : 1;
      let x = L, fix = f.rgb;
      for (let i = 0; i < 200 && contrast(fix, b.rgb) < 4.5; i++) { x = Math.min(1, Math.max(0, x + dir * 0.005)); fix = oklchToRgb(x, C, H); }
      if (contrast(fix, b.rgb) >= 4.5) rows.push(['Closest text colour that passes AA', toHex(fix)]);
    }
    const fh = toHex(f.rgb), bh = toHex(b.rgb);
    return { big: ['Contrast ratio', `${r1(r, 2)}:1`], rows, html: `<div class="mt-prev" style="background:${bh};color:${fh};padding:18px 20px"><p style="margin:0 0 6px;font-size:1.6rem;font-weight:700">Large heading text</p><p style="margin:0">Normal body text at 16px. The quick brown fox jumps over the lazy dog.</p><p style="margin:10px 0 0"><span style="display:inline-block;border:2px solid ${fh};border-radius:10px;padding:6px 12px;font-weight:600">Button</span></p></div>` };
  },

  'gradient-generator': (o) => {
    const cs = [o.c1, o.c2, o.use3 ? o.c3 : null].filter((x) => x != null).map(parseColor);
    if (cs.some((c) => !c)) return bad();
    const hex = cs.map((c) => toHex(c!.rgb));
    const a = Math.round(N(o.angle, 135));
    const stops = hex.join(', ');
    const g = o.type === 'radial' ? `radial-gradient(circle, ${stops})` : o.type === 'conic' ? `conic-gradient(from ${a}deg, ${stops}${hex.length ? ', ' + hex[0] : ''})` : `linear-gradient(${a}deg, ${stops})`;
    const css = `background: ${hex[0]};\nbackground: ${g};`;
    return { big: ['Gradient', o.type === 'radial' ? 'Radial' : o.type === 'conic' ? `Conic from ${a}°` : `Linear ${a}°`], html: `<div class="mt-prev" style="height:220px;background:${g}"></div>` + code(css) + (o.text ? code(`background: ${g};\n-webkit-background-clip: text;\nbackground-clip: text;\ncolor: transparent;`, 'Copy gradient text CSS') : '') };
  },

  'box-shadow-generator': (o) => {
    const p = parseColor(o.color) ?? { rgb: [0, 0, 0] as RGB, a: 1 };
    const x = N(o.x), y = N(o.y, 10), b = N(o.blur, 30), s = N(o.spread, -5), op = N(o.opacity, 20) / 100;
    const col = `rgba(${p.rgb.join(', ')}, ${r1(op, 2)})`;
    const sh = `${o.inset ? 'inset ' : ''}${x}px ${y}px ${b}px ${s}px ${col}`;
    const layered = o.layered ? `0 1px 2px rgba(${p.rgb.join(', ')}, ${r1(op * 0.6, 2)}), ${sh}` : sh;
    return { big: ['box-shadow', `${x} ${y} ${b} ${s}`], html: `<div class="mt-prev mt-stage"><div style="width:min(240px,70%);height:140px;border-radius:${N(o.radius, 16)}px;background:#fff;box-shadow:${layered}"></div></div>` + code(`box-shadow: ${layered};`) };
  },

  'border-radius-generator': (o) => {
    const u = o.unit === '%' ? '%' : 'px';
    const v = ['tl', 'tr', 'br', 'bl'].map((k) => N(o[k], 24));
    const val = v.every((x) => x === v[0]) ? `${v[0]}${u}` : v.map((x) => x + u).join(' ');
    return { big: ['border-radius', val], html: `<div class="mt-prev mt-stage"><div style="width:min(260px,75%);height:170px;background:linear-gradient(135deg,#7c5cff,#2541d6);border-radius:${val}"></div></div>` + code(`border-radius: ${val};`) };
  },

  'glassmorphism-generator': (o) => {
    const p = parseColor(o.color) ?? { rgb: [255, 255, 255] as RGB, a: 1 };
    const blur = N(o.blur, 12), op = N(o.opacity, 25) / 100, sat = N(o.saturate, 180);
    const css = `background: rgba(${p.rgb.join(', ')}, ${r1(op, 2)});\nbackdrop-filter: blur(${blur}px) saturate(${sat}%);\n-webkit-backdrop-filter: blur(${blur}px) saturate(${sat}%);\nborder-radius: ${N(o.radius, 16)}px;${o.border ? `\nborder: 1px solid rgba(255, 255, 255, 0.3);` : ''}\nbox-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);`;
    return { big: ['Glass', `blur ${blur}px · ${Math.round(op * 100)}%`], html: `<div class="mt-prev" style="height:240px;display:grid;place-items:center;background:radial-gradient(circle at 20% 30%,#ff7ab6 0 18%,transparent 19%),radial-gradient(circle at 78% 65%,#ffd36b 0 16%,transparent 17%),radial-gradient(circle at 60% 20%,#59d6ff 0 12%,transparent 13%),linear-gradient(135deg,#5b3cff,#2541d6)"><div style="${css.replace(/\n/g, '')};width:min(280px,78%);height:150px;display:grid;place-items:center;color:#fff;font-weight:700">Glass card</div></div>` + code(css) };
  },

  'neumorphism-generator': (o) => {
    const p = parseColor(o.color) ?? { rgb: [224, 229, 236] as RGB, a: 1 };
    const [h, s, l] = rgbToHsl(p.rgb);
    const k = N(o.intensity, 15);
    const dark = toHex(hslToRgb(h, s, Math.max(0, l - k))), light = toHex(hslToRgb(h, s, Math.min(100, l + k))), base = toHex(p.rgb);
    const d = N(o.distance, 12), b = N(o.blur, 24), r = N(o.radius, 30);
    const shape = String(o.shape || 'flat');
    const bg = shape === 'concave' ? `linear-gradient(145deg, ${toHex(hslToRgb(h, s, Math.max(0, l - 4)))}, ${toHex(hslToRgb(h, s, Math.min(100, l + 4)))})` : shape === 'convex' ? `linear-gradient(145deg, ${toHex(hslToRgb(h, s, Math.min(100, l + 4)))}, ${toHex(hslToRgb(h, s, Math.max(0, l - 4)))})` : base;
    const shadow = shape === 'pressed' ? `inset ${d}px ${d}px ${b}px ${dark},\n            inset -${d}px -${d}px ${b}px ${light}` : `${d}px ${d}px ${b}px ${dark},\n            -${d}px -${d}px ${b}px ${light}`;
    const css = `border-radius: ${r}px;\nbackground: ${bg};\nbox-shadow: ${shadow};`;
    return { big: ['Neumorphism', shape[0].toUpperCase() + shape.slice(1)], html: `<div class="mt-prev" style="height:260px;display:grid;place-items:center;background:${base}"><div style="width:160px;height:160px;${css.replace(/\n\s*/g, ' ')}"></div></div>` + code(css), note: l < 20 || l > 92 ? 'Neumorphism needs a mid-tone background; very dark or very light colours leave no room for both shadows.' : '' };
  },

  'px-to-rem-converter': (o) => {
    const base = N(o.base, 16) || 16, v = N(o.value, NaN);
    if (!Number.isFinite(v)) return { error: 'Enter a value.' };
    const px = o.from === 'rem' ? v * base : v;
    const fmt = (x: number) => +x.toFixed(4);
    return { big: [o.from === 'rem' ? `${v}rem` : `${v}px`, o.from === 'rem' ? `${fmt(px)}px` : `${fmt(px / base)}rem`], rows: [['px', `${fmt(px)}px`], ['rem / em', `${fmt(px / base)}rem`], ['pt (print)', `${fmt(px * 0.75)}pt`], ['% of root font', `${fmt((px / base) * 100)}%`], ['vw at 1440px wide', `${fmt((px / 1440) * 100)}vw`], ...[10, 12, 14, 18, 20, 24, 32, 48, 64].map((x) => [`${x}px`, `${fmt(x / base)}rem`] as [string, string])] };
  },

  'css-clamp-generator': (o) => {
    const base = N(o.base, 16) || 16, min = N(o.min, 16), max = N(o.max, 24), vmin = N(o.vmin, 375), vmax = N(o.vmax, 1440);
    if (vmax <= vmin) return { error: 'The maximum screen width must be bigger than the minimum.' };
    const slope = (max - min) / (vmax - vmin), icpt = min - slope * vmin;
    const rem = (x: number) => `${+(x / base).toFixed(4)}rem`;
    const val = `clamp(${rem(Math.min(min, max))}, ${rem(icpt)} + ${+(slope * 100).toFixed(4)}vw, ${rem(Math.max(min, max))})`;
    return { big: ['Fluid size', `${min}px → ${max}px`], rows: [[`At ${vmin}px screens`, `${min}px`], [`At ${Math.round((vmin + vmax) / 2)}px screens`, `${+((min + max) / 2).toFixed(2)}px`], [`At ${vmax}px screens`, `${max}px`]], html: code(`font-size: ${val};`) };
  },

  'type-scale-generator': (o) => {
    const base = N(o.base, 16), ratio = N(o.ratio, 1.25), up = Math.min(10, Math.max(1, N(o.up, 6))), down = Math.min(4, Math.max(0, N(o.down, 2)));
    const steps = Array.from({ length: up + down + 1 }, (_, i) => up - i).map((k) => ({ k, px: base * ratio ** k }));
    const label = (k: number) => (k === 0 ? 'base' : k > 0 ? `+${k}` : `${k}`);
    const sample = String(o.sample || 'The quick brown fox');
    return { big: ['Scale', `${base}px × ${ratio}`], html: `<div class="mt-scale">${steps.map(({ k, px }) => `<div><small>${label(k)} · ${+px.toFixed(2)}px</small><p style="font-size:${+px.toFixed(2)}px">${esc(sample)}</p></div>`).join('')}</div>` + code(`:root {\n${steps.map(({ k, px }) => `  --step-${k < 0 ? 'n' + -k : k}: ${+(px / 16).toFixed(4)}rem; /* ${+px.toFixed(2)}px */`).join('\n')}\n}`) };
  },

  'aspect-ratio-calculator': (o) => {
    const w = N(o.w, NaN), h = N(o.h, NaN), nw = N(o.nw, NaN), nh = N(o.nh, NaN);
    if (!(w > 0 && h > 0)) return { error: 'Enter a width and height.' };
    const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
    const k = Number.isInteger(w) && Number.isInteger(h) ? g(w, h) : 1;
    const KNOWN: [number, string][] = [[16 / 9, '16:9 (YouTube, TV)'], [9 / 16, '9:16 (Reels, Shorts, Stories)'], [4 / 3, '4:3'], [3 / 4, '3:4'], [1, '1:1 (square)'], [4 / 5, '4:5 (Instagram portrait)'], [3 / 2, '3:2 (DSLR photo)'], [21 / 9, '21:9 (ultrawide)'], [1.91, '1.91:1 (link preview)'], [2 / 3, '2:3']];
    const near = KNOWN.find(([r]) => Math.abs(r - w / h) < 0.01);
    const rows: [string, string][] = [['Decimal', `${+(w / h).toFixed(4)}:1`], ['Orientation', w > h ? 'Landscape' : w < h ? 'Portrait' : 'Square'], ['Megapixels', `${+((w * h) / 1e6).toFixed(2)} MP`], ['Common name', near ? near[1] : '–'], ['CSS', `aspect-ratio: ${w / k} / ${h / k};`]];
    if (nw > 0) rows.unshift([`Height for width ${nw}`, `${+((nw * h) / w).toFixed(2)}`]);
    if (nh > 0) rows.unshift([`Width for height ${nh}`, `${+((nh * w) / h).toFixed(2)}`]);
    return { big: ['Aspect ratio', `${w / k}:${h / k}`], rows, html: `<div class="mt-stage mt-prev"><div style="width:${w >= h ? 220 : Math.round((220 * w) / h)}px;height:${h >= w ? 220 : Math.round((220 * h) / w)}px;border:2px solid var(--pen);border-radius:6px;display:grid;place-items:center;font-weight:700;color:var(--pen)">${w / k}:${h / k}</div></div>` };
  },
};
export default D;
