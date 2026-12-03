/** Developer tools. Heavy libraries (YAML, SQL, Markdown, beautifiers, cron) load only when used. */
import type { CalcResult, Opts, TextResult } from '../types';
import { HTTP_STATUS, MIME, GITIGNORE } from '../data/dev-ref.ts';

type F = (s: string, o: Opts) => TextResult | Promise<TextResult>;
const enc = new TextEncoder();
const dec = new TextDecoder();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const pre = (s: string) => `<pre>${esc(s)}</pre>`;

/* ---------- Bytes ---------- */
export const toB64 = (bytes: Uint8Array) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
export function fromB64(s: string): Uint8Array {
  let t = s.trim().replace(/^data:[^,]*,/, '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (t.length % 4) t += '='.repeat(4 - (t.length % 4));
  const bin = atob(t);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

/* ---------- MD5 (not in Web Crypto) ---------- */
export function md5(data: Uint8Array): string {
  const K = new Uint32Array(64).map((_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32));
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const len = data.length, padLen = ((len + 8) >> 6) + 1 << 6;
  const buf = new Uint8Array(padLen); buf.set(data); buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, (len * 8) >>> 0, true); view.setUint32(padLen - 4, Math.floor(len / 0x20000000), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let off = 0; off < padLen; off += 64) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let Fv: number, g: number;
      if (i < 16) { Fv = (B & C) | (~B & D); g = i; }
      else if (i < 32) { Fv = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { Fv = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { Fv = C ^ (B | ~D); g = (7 * i) % 16; }
      const tmp = D; D = C; C = B;
      const x = (A + Fv + K[i] + view.getUint32(off + g * 4, true)) >>> 0;
      const s = S[(i >> 4) * 4 + (i % 4)];
      B = (B + ((x << s) | (x >>> (32 - s)))) >>> 0; A = tmp;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const out = new DataView(new ArrayBuffer(16));
  [a0, b0, c0, d0].forEach((v, i) => out.setUint32(i * 4, v, true));
  return hex(new Uint8Array(out.buffer));
}
const SHA: Record<string, string> = { 'SHA-1': 'SHA-1', 'SHA-256': 'SHA-256', 'SHA-384': 'SHA-384', 'SHA-512': 'SHA-512' };
export async function digest(algo: string, data: Uint8Array, key?: string): Promise<string> {
  if (algo === 'MD5') return md5(data);
  if (key) {
    const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: SHA[algo] }, false, ['sign']);
    return hex(new Uint8Array(await crypto.subtle.sign('HMAC', k, data as BufferSource)));
  }
  return hex(new Uint8Array(await crypto.subtle.digest(SHA[algo], data as BufferSource)));
}

/* ---------- JWT ---------- */
const b64url = (b: Uint8Array) => toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const HS: Record<string, string> = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };
async function hmac(alg: string, secret: string, data: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: HS[alg] }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data))));
}
const when = (sec: number) => { const d = new Date(sec * 1000); const diff = Math.round((sec * 1000 - Date.now()) / 60000); const rel = Math.abs(diff) < 60 ? `${Math.abs(diff)} min` : Math.abs(diff) < 2880 ? `${Math.round(Math.abs(diff) / 60)} h` : `${Math.round(Math.abs(diff) / 1440)} days`; return `${d.toISOString().replace('.000', '')} (${diff >= 0 ? 'in ' + rel : rel + ' ago'})`; };

/* ---------- JSON helpers ---------- */
const parseJson = (s: string) => { try { return { v: JSON.parse(s) }; } catch (e) { return { err: `Invalid JSON: ${(e as Error).message}` }; } };
const sortDeep = (v: any): any => (Array.isArray(v) ? v.map(sortDeep) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortDeep(v[k])])) : v);
const indentOf = (o: Opts) => (o.indent === 'tab' ? '\t' : Number(o.indent ?? 2));
export function flatten(v: any, prefix = '', out: Record<string, any> = {}, sep = '.') {
  if (v && typeof v === 'object' && Object.keys(v).length) for (const [k, x] of Object.entries(v)) flatten(x, prefix ? `${prefix}${Array.isArray(v) ? `[${k}]` : sep + k}` : Array.isArray(v) ? `[${k}]` : k, out, sep);
  else out[prefix] = v;
  return out;
}
export function unflatten(o: Record<string, any>) {
  const root: any = {};
  for (const [path, val] of Object.entries(o)) {
    const keys = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
    let cur = root;
    keys.forEach((k, i) => { if (i === keys.length - 1) cur[k] = val; else cur = cur[k] ??= /^\d+$/.test(keys[i + 1]) ? [] : {}; });
  }
  return root;
}
function tsType(v: any, name: string, out: string[], seen: Map<string, string>): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) {
    if (!v.length) return 'unknown[]';
    const types = [...new Set(v.map((x) => tsType(x, name.replace(/s$/, '') || 'Item', out, seen)))];
    return types.length === 1 ? `${types[0]}[]` : `(${types.join(' | ')})[]`;
  }
  if (typeof v === 'object') {
    const iname = name.replace(/(^|[^A-Za-z0-9])([a-z])/g, (_m, _p, c) => c.toUpperCase()).replace(/[^A-Za-z0-9]/g, '') || 'Root';
    const body = Object.entries(v).map(([k, x]) => `  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}${x === null ? '?' : ''}: ${tsType(x, k, out, seen)};`).join('\n');
    const key = body;
    if (seen.has(key)) return seen.get(key)!;
    seen.set(key, iname);
    out.push(`export interface ${iname} {\n${body}\n}`);
    return iname;
  }
  return typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'boolean' : 'string';
}
export function csvParse(s: string, delim = ','): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x !== ''));
}
export const guessDelim = (s: string) => { const first = s.split('\n')[0]; const counts: [string, number][] = [',', '\t', ';', '|'].map((d) => [d, first.split(d).length - 1]); return counts.sort((a, b) => b[1] - a[1])[0][0]; };
const csvCell = (x: any) => { const s = x === undefined || x === null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const sqlVal = (x: any) => (x === null || x === undefined || x === '' ? 'NULL' : typeof x === 'number' || typeof x === 'boolean' || /^-?\d+(\.\d+)?$/.test(String(x)) ? String(x) : `'${String(typeof x === 'object' ? JSON.stringify(x) : x).replace(/'/g, "''")}'`);
const sqlId = (s: string) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(s) ? s : `"${s.replace(/"/g, '""')}"`);
function inserts(table: string, cols: string[], rows: any[][], batch: boolean) {
  const head = `INSERT INTO ${sqlId(table || 'my_table')} (${cols.map(sqlId).join(', ')}) VALUES`;
  return batch ? `${head}\n${rows.map((r) => `  (${r.map(sqlVal).join(', ')})`).join(',\n')};` : rows.map((r) => `${head} (${r.map(sqlVal).join(', ')});`).join('\n');
}

/* ---------- Tiny formatters ---------- */
function formatXml(s: string, indent = '  ') {
  const tokens = s.replace(/>\s+</g, '><').trim().split(/(<[^>]+>)/).filter((t) => t.trim());
  let depth = 0; const out: string[] = [];
  for (const t of tokens) {
    if (/^<\//.test(t)) { depth = Math.max(0, depth - 1); out.push(indent.repeat(depth) + t); }
    else if (/^<[^!?][^>]*[^/]>$/.test(t) || /^<[A-Za-z][^>]*>$/.test(t) && !t.endsWith('/>')) { out.push(indent.repeat(depth) + t); depth++; }
    else out.push(indent.repeat(depth) + t.trim());
  }
  // Put short text nodes back on one line: <a>text</a>.
  return out.join('\n').replace(/(<([\w:.-]+)[^>]*>)\n\s*([^<\n]+)\n\s*(<\/\2>)/g, '$1$3$4');
}
function minifyCss(s: string) {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>~+])\s*/g, '$1').replace(/;}/g, '}').replace(/(^|[^\d])0\.(\d)/g, '$1.$2').trim();
}
function minifyHtml(s: string) {
  return s.replace(/<!--(?!\[if)[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
}

/* ---------- Cron ---------- */
function cronField(f: string, min: number, max: number, names?: string[]): Set<number> {
  const out = new Set<number>();
  for (let part of f.split(',')) {
    if (names) names.forEach((n, i) => { part = part.replace(new RegExp(n, 'i'), String(i + min)); });
    const [range, stepS] = part.split('/');
    const step = stepS ? Number(stepS) : 1;
    let [a, b] = range === '*' ? [min, max] : range.split('-').map(Number) as [number, number?] as any;
    if (b === undefined) b = stepS ? max : a;
    if (![a, b, step].every(Number.isFinite) || a < min || b > max || step < 1) throw new Error(`Bad cron field "${f}"`);
    for (let v = a; v <= b; v += step) out.add(v);
  }
  return out;
}
export function nextCronRuns(expr: string, count = 5, from = new Date()): Date[] {
  const p = expr.trim().split(/\s+/);
  if (p.length !== 5) throw new Error('Use 5 fields: minute hour day-of-month month day-of-week.');
  const [mi, ho, dom, mo, dow] = [cronField(p[0], 0, 59), cronField(p[1], 0, 23), cronField(p[2], 1, 31), cronField(p[3], 1, 12, ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']), cronField(p[4].replace(/7/g, '0'), 0, 6, ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'])];
  const domAny = p[2] === '*', dowAny = p[4] === '*';
  const out: Date[] = [];
  const d = new Date(from); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1);
  for (let i = 0; i < 600000 && out.length < count; i++) {
    const dayOk = domAny && dowAny ? true : domAny ? dow.has(d.getDay()) : dowAny ? dom.has(d.getDate()) : dom.has(d.getDate()) || dow.has(d.getDay());
    if (mo.has(d.getMonth() + 1) && dayOk && ho.has(d.getHours()) && mi.has(d.getMinutes())) out.push(new Date(d));
    d.setMinutes(d.getMinutes() + 1);
  }
  return out;
}

/* ---------- curl → code ---------- */
function shellSplit(cmd: string): string[] {
  const s = cmd.replace(/\\\r?\n/g, ' ');
  const out: string[] = []; let cur = '', q: string | null = null, has = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i]; else cur += c; }
    else if (c === "'" || c === '"') { q = c; has = true; }
    else if (c === '\\' && i + 1 < s.length) cur += s[++i];
    else if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ''; has = false; }
    else cur += c;
  }
  if (cur || has) out.push(cur);
  return out;
}
export function parseCurl(cmd: string) {
  const t = shellSplit(cmd.trim());
  if (t[0] !== 'curl') throw new Error('Paste a command that starts with curl.');
  let url = '', method = '', data: string | null = null; const headers: [string, string][] = []; let user = ''; const form: [string, string][] = [];
  for (let i = 1; i < t.length; i++) {
    const a = t[i], next = () => t[++i] ?? '';
    if (a === '-X' || a === '--request') method = next().toUpperCase();
    else if (a === '-H' || a === '--header') { const h = next(); const k = h.indexOf(':'); if (k > 0) headers.push([h.slice(0, k).trim(), h.slice(k + 1).trim()]); }
    else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--json'].includes(a)) { const v = next(); data = data ? `${data}&${v}` : v; if (a === '--json') { headers.push(['Content-Type', 'application/json']); headers.push(['Accept', 'application/json']); } }
    else if (a === '--data-urlencode') { const v = next(); data = (data ? data + '&' : '') + v.replace(/=(.*)$/, (_m, x) => '=' + encodeURIComponent(x)); }
    else if (a === '-u' || a === '--user') user = next();
    else if (a === '-F' || a === '--form') { const v = next(); const k = v.indexOf('='); form.push([v.slice(0, k), v.slice(k + 1)]); }
    else if (a === '--url') url = next();
    else if (a === '-A' || a === '--user-agent') headers.push(['User-Agent', next()]);
    else if (a === '-b' || a === '--cookie') headers.push(['Cookie', next()]);
    else if (a === '-e' || a === '--referer') headers.push(['Referer', next()]);
    else if (/^-/.test(a)) { if (['-o', '--output', '-w', '--write-out', '-m', '--max-time', '--connect-timeout', '-x', '--proxy'].includes(a)) i++; }
    else if (!url) url = a;
  }
  if (!url) throw new Error('No URL found in the command.');
  if (user) headers.push(['Authorization', `Basic ${btoa(user)}`]);
  if (!method) method = data !== null || form.length ? 'POST' : 'GET';
  return { url, method, headers, data, form };
}

/* ---------- User agent ---------- */
export function parseUA(ua: string): [string, string][] {
  const m = (re: RegExp) => ua.match(re);
  let browser = 'Unknown', bv = '';
  for (const [name, re] of [['Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/], ['Opera', /OPR\/([\d.]+)/], ['Samsung Internet', /SamsungBrowser\/([\d.]+)/], ['UC Browser', /UCBrowser\/([\d.]+)/], ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/], ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/], ['Safari', /Version\/([\d.]+).*Safari/]] as [string, RegExp][]) { const x = m(re); if (x) { browser = name; bv = x[1]; break; } }
  let os = 'Unknown';
  const android = m(/Android ([\d.]+)/), ios = m(/(?:iPhone|CPU) OS ([\d_]+)/), win = m(/Windows NT ([\d.]+)/), mac = m(/Mac OS X ([\d_.]+)/);
  if (android) os = `Android ${android[1]}`; else if (ios) os = `iOS ${ios[1].replace(/_/g, '.')}`; else if (win) os = `Windows ${({ '10.0': '10/11', '6.3': '8.1', '6.2': '8', '6.1': '7' } as Record<string, string>)[win[1]] ?? win[1]}`; else if (mac) os = `macOS ${mac[1].replace(/_/g, '.')}`; else if (/CrOS/.test(ua)) os = 'ChromeOS'; else if (/Linux/.test(ua)) os = 'Linux';
  const device = /iPad|Tablet/.test(ua) ? 'Tablet' : /Mobi|iPhone|Android.*Mobile/.test(ua) ? 'Phone' : /bot|crawl|spider/i.test(ua) ? 'Bot' : 'Desktop';
  const model = m(/Android [\d.]+; ([^;)]+?)(?: Build|\))/)?.[1] ?? (/iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : '');
  const engine = /Gecko\/\d/.test(ua) && /Firefox/.test(ua) ? 'Gecko' : /AppleWebKit/.test(ua) ? (/(Chrome|Edg|OPR)/.test(ua) ? 'Blink' : 'WebKit') : 'Unknown';
  return [['Browser', `${browser} ${bv}`.trim()], ['Operating system', os], ['Device type', device], ...(model ? [['Device model', model] as [string, string]] : []), ['Engine', engine], ['Bot', /bot|crawl|spider|slurp/i.test(ua) ? 'Yes' : 'No']];
}

/* ---------- IPv4 ---------- */
const ipToInt = (ip: string) => { const p = ip.trim().split('.').map(Number); if (p.length !== 4 || p.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) throw new Error(`"${ip}" isn't a valid IPv4 address.`); return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3]; };
const intToIp = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
export function subnet(input: string): CalcResult {
  const [ip, cidrS] = input.trim().split('/');
  const cidr = cidrS === undefined ? 24 : Number(cidrS);
  if (!Number.isInteger(cidr) || cidr < 0 || cidr > 32) return { error: 'The prefix must be between /0 and /32.' };
  const n = ipToInt(ip);
  const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  const net = (n & mask) >>> 0, bc = (net | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - cidr), usable = cidr >= 31 ? total : total - 2;
  const first = n >>> 24, cls = first < 128 ? 'A' : first < 192 ? 'B' : first < 224 ? 'C' : first < 240 ? 'D (multicast)' : 'E';
  const priv = (n >>> 24 === 10) || (n >>> 20 === 0xac1) || (n >>> 16 === 0xc0a8) ? 'Private' : (n >>> 24 === 127) ? 'Loopback' : (n >>> 16 === 0xa9fe) ? 'Link-local' : (n >>> 22 === 0x191) ? 'Carrier-grade NAT (100.64/10)' : 'Public';
  return {
    big: ['Usable hosts', usable.toLocaleString('en-IN')],
    rows: [['Network address', `${intToIp(net)}/${cidr}`], ['Subnet mask', intToIp(mask)], ['Wildcard mask', intToIp(~mask >>> 0)], ['Broadcast address', intToIp(bc)], ['First host', intToIp(cidr >= 31 ? net : net + 1)], ['Last host', intToIp(cidr >= 31 ? bc : bc - 1)], ['Total addresses', total.toLocaleString('en-IN')], ['Class', cls], ['Type', priv], ['IP in binary', [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].map((x) => x.toString(2).padStart(8, '0')).join('.')], ['IP as integer', String(n)]],
  };
}

/* ---------- Semver ---------- */
const parseSemver = (v: string) => { const m = v.trim().replace(/^v/, '').match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/); if (!m) throw new Error(`"${v}" isn't a valid semantic version (like 1.4.2).`); return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ?? '', build: m[5] ?? '' }; };
function cmpSemver(a: string, b: string) {
  const x = parseSemver(a), y = parseSemver(b);
  for (const k of ['major', 'minor', 'patch'] as const) if (x[k] !== y[k]) return x[k] > y[k] ? 1 : -1;
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1; if (!y.pre) return -1;
  const pa = x.pre.split('.'), pb = y.pre.split('.');
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if (pa[i] === undefined) return -1; if (pb[i] === undefined) return 1;
    const na = /^\d+$/.test(pa[i]), nb = /^\d+$/.test(pb[i]);
    if (na && nb && +pa[i] !== +pb[i]) return +pa[i] > +pb[i] ? 1 : -1;
    if (na !== nb) return na ? -1 : 1;
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

/* ---------- The tools ---------- */
const T: Record<string, F> = {
  'base64-encode': (s, o) => { const b = toB64(enc.encode(s)); const v = o.urlSafe ? b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b; return o.wrap ? v.replace(/(.{76})/g, '$1\n') : v; },
  'base64-decode': (s) => { if (!s.trim()) return ''; let bytes: Uint8Array; try { bytes = fromB64(s); } catch { return { error: 'That isn\'t valid Base64. Check for missing characters or stray symbols.' }; } try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return { out: hex(bytes).replace(/(..)/g, '$1 ').trim(), note: `Decoded ${bytes.length} bytes of binary data (shown as hex). Use the Base64 to file tool to download it.` }; } },
  'url-encode': (s, o) => (o.mode === 'full' ? encodeURI(s) : o.mode === 'form' ? encodeURIComponent(s).replace(/%20/g, '+') : encodeURIComponent(s)),
  'url-decode': (s) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return { error: 'This text has a broken % sequence (like %E2%82 without the last byte).' }; } },
  'html-encode': (s, o) => { let x = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); if (o.nonAscii) x = x.replace(/[^\x00-\x7e]/gu, (c) => `&#${c.codePointAt(0)};`); return x; },
  'html-decode': (s) => {
    const N: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', euro: '€', pound: '£', yen: '¥', cent: '¢', deg: '°', times: '×', divide: '÷', middot: '·', bull: '•', laquo: '«', raquo: '»', para: '¶', sect: '§', larr: '←', rarr: '→', uarr: '↑', darr: '↓', hearts: '♥', check: '✓' };
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : N[e.toLowerCase()] ?? m));
  },
  'json-escape': (s, o) => { if (o.mode === 'unescape') { try { return JSON.parse(/^".*"$/s.test(s.trim()) ? s.trim() : `"${s}"`); } catch { return { error: 'This isn\'t a valid escaped JSON string.' }; } } const j = JSON.stringify(s); return o.quotes ? j : j.slice(1, -1); },
  'unicode-escape': (s, o) => (o.mode === 'unescape' ? s.replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})|&#x([0-9a-f]+);|&#(\d+);/gi, (_m, a, b, c, d) => String.fromCodePoint(parseInt(a ?? b ?? c, 16) || +d)).replace(/\\u([dD][89abAB][0-9a-fA-F]{2})\\u([dD][c-fC-F][0-9a-fA-F]{2})/g, (_m, h, l) => String.fromCharCode(parseInt(h, 16), parseInt(l, 16))) : [...s].map((c) => { const cp = c.codePointAt(0)!; if (cp < 128 && !o.all) return c; return o.style === 'es6' ? `\\u{${cp.toString(16)}}` : o.style === 'html' ? `&#x${cp.toString(16)};` : cp > 0xffff ? c.split('').map((u) => `\\u${u.charCodeAt(0).toString(16).padStart(4, '0')}`).join('') : `\\u${cp.toString(16).padStart(4, '0')}`; }).join('')),
  'hex-encode-decode': (s, o) => { const isHex = o.mode === 'decode' || (o.mode !== 'encode' && /^(0x)?[0-9a-f\s:]+$/i.test(s.trim()) && s.replace(/0x|[\s:]/gi, '').length % 2 === 0 && s.trim() !== ''); if (isHex) { const h = s.replace(/0x|[\s:]/gi, ''); try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16))); } catch { return { error: 'Those bytes aren\'t valid UTF-8 text.' }; } } const h = hex(enc.encode(s)); return o.spaced ? h.replace(/(..)/g, '$1 ').trim() : h; },
  'hash-generator': async (s, o) => { const data = enc.encode(s); const key = String(o.key ?? ''); const algos = key ? ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] : ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']; const rows: [string, string][] = []; for (const a of algos) { const h = await digest(a, data, key || undefined); rows.push([key ? `HMAC-${a}` : a, o.upper ? h.toUpperCase() : h]); } return { list: rows }; },
  'jwt-decoder': async (s, o) => {
    const t = s.trim().replace(/^Bearer\s+/i, '');
    const parts = t.split('.');
    if (parts.length < 2) return { error: 'A JWT has three parts separated by dots: header.payload.signature.' };
    let head: any, pay: any;
    try { head = JSON.parse(dec.decode(fromB64(parts[0]))); pay = JSON.parse(dec.decode(fromB64(parts[1]))); } catch { return { error: 'The header or payload isn\'t valid Base64URL-encoded JSON.' }; }
    const times = ['exp', 'iat', 'nbf', 'auth_time'].filter((k) => typeof pay[k] === 'number').map((k) => `<li><b>${k}</b>: ${esc(when(pay[k]))}</li>`).join('');
    let status = typeof pay.exp === 'number' ? (pay.exp * 1000 < Date.now() ? '<p class="status err">⚠️ This token has expired.</p>' : '<p class="status ok">✓ Not expired.</p>') : '';
    if (o.secret && HS[head.alg]) status += (await hmac(head.alg, String(o.secret), `${parts[0]}.${parts[1]}`)) === parts[2] ? '<p class="status ok">✓ Signature verified with this secret.</p>' : '<p class="status err">✗ Signature does not match this secret.</p>';
    return { html: `${status}<h3>Header</h3>${pre(JSON.stringify(head, null, 2))}<h3>Payload</h3>${pre(JSON.stringify(pay, null, 2))}${times ? `<h3>Dates</h3><ul>${times}</ul>` : ''}` };
  },
  'unix-timestamp-converter': (s, o) => {
    const v = s.trim();
    let d: Date;
    if (!v || v.toLowerCase() === 'now') d = new Date();
    else if (/^-?\d+(\.\d+)?$/.test(v)) { const n = Number(v); d = new Date(Math.abs(n) > 1e14 ? n / 1000 : Math.abs(n) > 1e11 ? n : n * 1000); }
    else d = new Date(v);
    if (Number.isNaN(d.getTime())) return { error: 'Type a Unix timestamp (seconds or milliseconds) or a date like 2026-12-02 18:30.' };
    const tz = String(o.tz || 'Asia/Kolkata');
    const fmt = (zone: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeStyle: 'long', timeZone: zone }).format(d);
    const diff = (d.getTime() - Date.now()) / 1000, a = Math.abs(diff);
    const rel = a < 60 ? 'just now' : `${a < 3600 ? Math.round(a / 60) + ' minutes' : a < 86400 ? Math.round(a / 3600) + ' hours' : Math.round(a / 86400) + ' days'} ${diff > 0 ? 'from now' : 'ago'}`;
    return { rows: [['Unix seconds', String(Math.floor(d.getTime() / 1000))], ['Unix milliseconds', String(d.getTime())], ['ISO 8601 (UTC)', d.toISOString()], [`Time in ${tz}`, fmt(tz)], ['UTC', fmt('UTC')], ['Relative', rel], ['Day of year', String(Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000))]] };
  },
  'json-minifier': (s) => { const r = parseJson(s); return r.err ? { error: r.err } : { out: JSON.stringify(r.v), note: `${s.length.toLocaleString('en-IN')} → ${JSON.stringify(r.v).length.toLocaleString('en-IN')} characters.` }; },
  'json-validator': (s) => { if (!s.trim()) return { note: 'Paste JSON to check it.' }; const r = parseJson(s); if (r.err) return { rows: [['Valid', '✗ No'], ['Problem', r.err]] }; const v = r.v; const count = (x: any): number => (x && typeof x === 'object' ? 1 + Object.values(x).reduce((t: number, y) => t + count(y), 0) : 1); const depth = (x: any): number => (x && typeof x === 'object' ? 1 + Math.max(0, ...Object.values(x).map(depth)) : 0); return { rows: [['Valid', '✓ Yes'], ['Type', Array.isArray(v) ? `Array of ${v.length}` : v === null ? 'null' : typeof v], ['Values', String(count(v))], ['Nesting depth', String(depth(v))], ['Size', `${new TextEncoder().encode(s).length.toLocaleString('en-IN')} bytes`]] }; },
  'json-sort-keys': (s, o) => { const r = parseJson(s); return r.err ? { error: r.err } : JSON.stringify(sortDeep(r.v), null, indentOf(o)); },
  'json-flatten': (s, o) => { const r = parseJson(s); if (r.err) return { error: r.err }; return JSON.stringify(o.mode === 'unflatten' ? unflatten(r.v) : flatten(r.v, '', {}, String(o.sep || '.')), null, 2); },
  'json-to-typescript': (s, o) => { const r = parseJson(s); if (r.err) return { error: r.err }; const out: string[] = []; const root = tsType(Array.isArray(r.v) ? r.v[0] ?? {} : r.v, String(o.name || 'Root'), out, new Map()); return Array.isArray(r.v) ? `${out.join('\n\n')}\n\nexport type ${String(o.name || 'Root')}List = ${root}[];` : out.join('\n\n'); },
  'json-to-csv': (s, o) => { const r = parseJson(s); if (r.err) return { error: r.err }; const rows = (Array.isArray(r.v) ? r.v : [r.v]).map((x: any) => (x && typeof x === 'object' && !Array.isArray(x) ? (o.flat ? flatten(x) : x) : { value: x })); const keys = [...new Set(rows.flatMap((x: any) => Object.keys(x)))]; const d = o.delim === 'tab' ? '\t' : o.delim === 'semicolon' ? ';' : ','; return { out: [keys.map(csvCell).join(d), ...rows.map((x: any) => keys.map((k) => csvCell(x[k])).join(d))].join('\n'), note: `${rows.length} rows × ${keys.length} columns.` }; },
  'csv-to-json': (s, o) => { const d = o.delim === 'auto' || !o.delim ? guessDelim(s) : o.delim === 'tab' ? '\t' : o.delim === 'semicolon' ? ';' : ','; const rows = csvParse(s, d); if (!rows.length) return ''; const conv = (x: string) => (o.types && /^-?\d+(\.\d+)?$/.test(x) ? Number(x) : o.types && /^(true|false)$/i.test(x) ? x.toLowerCase() === 'true' : o.types && x === '' ? null : x); const data = o.header === false ? rows.map((r) => r.map(conv)) : rows.slice(1).map((r) => Object.fromEntries(rows[0].map((h, i) => [h || `column${i + 1}`, conv(r[i] ?? '')]))); return { out: JSON.stringify(data, null, 2), note: `${data.length} rows.` }; },
  'json-to-yaml': async (s, o) => { const r = parseJson(s); if (r.err) return { error: r.err }; const yaml: any = await import('js-yaml'); return yaml.dump(r.v, { indent: Number(o.indent) || 2, lineWidth: -1, noRefs: true }); },
  'yaml-to-json': async (s, o) => { const yaml: any = await import('js-yaml'); try { const docs = yaml.loadAll(s); return JSON.stringify(docs.length === 1 ? docs[0] : docs, null, indentOf(o)); } catch (e) { return { error: `Invalid YAML: ${(e as Error).message.split('\n')[0]}` }; } },
  'yaml-validator': async (s) => { const yaml: any = await import('js-yaml'); try { const docs = yaml.loadAll(s); return { out: docs.map((d: any) => yaml.dump(d, { lineWidth: -1 })).join('---\n'), note: `✓ Valid YAML (${docs.length} document${docs.length === 1 ? '' : 's'}). Shown formatted.` }; } catch (e) { return { error: `Invalid YAML: ${(e as Error).message}` }; } },
  'xml-formatter': (s, o) => { if (o.minify) return s.replace(/>\s+</g, '><').trim(); if (typeof DOMParser !== 'undefined') { const doc = new DOMParser().parseFromString(s, 'application/xml'); const err = doc.querySelector('parsererror'); if (err) return { error: `Invalid XML: ${(err.textContent || '').split('\n').slice(0, 2).join(' ')}` }; } return formatXml(s, o.indent === 'tab' ? '\t' : ' '.repeat(Number(o.indent) || 2)); },
  'sql-formatter': async (s, o) => { const { format } = await import('sql-formatter'); try { return format(s, { language: String(o.dialect || 'sql') as any, keywordCase: (o.upper === false ? 'preserve' : 'upper') as any, tabWidth: Number(o.indent) || 2 }); } catch (e) { return { error: `Couldn't format this SQL: ${(e as Error).message.split('\n')[0]}` }; } },
  'sql-minifier': (s) => s.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([,();=<>])\s*/g, '$1').trim(),
  'sql-in-clause-generator': (s, o) => { const items = s.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean); const uniq = o.unique ? [...new Set(items)] : items; const q = o.quote === 'none' ? '' : o.quote === 'double' ? '"' : "'"; const vals = uniq.map((x) => (q && !(o.quote === 'auto' && /^-?\d+(\.\d+)?$/.test(x)) ? q + x.replace(new RegExp(q, 'g'), q + q) + q : x)); return { out: `${o.column ? `${o.column} ` : ''}IN (${vals.join(', ')})`, note: `${vals.length} values.` }; },
  'html-formatter': async (s, o) => { const b: any = await import('js-beautify'); return (b.html ?? b.default.html)(s, { indent_size: Number(o.indent) || 2, wrap_line_length: 0, preserve_newlines: false }); },
  'html-minifier': (s) => { const out = minifyHtml(s); return { out, note: `${s.length.toLocaleString('en-IN')} → ${out.length.toLocaleString('en-IN')} characters (${Math.round((1 - out.length / Math.max(1, s.length)) * 100)}% smaller).` }; },
  'css-formatter': async (s, o) => { const b: any = await import('js-beautify'); return (b.css ?? b.default.css)(s, { indent_size: Number(o.indent) || 2 }); },
  'css-minifier': (s) => { const out = minifyCss(s); return { out, note: `${s.length.toLocaleString('en-IN')} → ${out.length.toLocaleString('en-IN')} characters (${Math.round((1 - out.length / Math.max(1, s.length)) * 100)}% smaller).` }; },
  'javascript-formatter': async (s, o) => { const b: any = await import('js-beautify'); return (b.js ?? b.default.js)(s, { indent_size: Number(o.indent) || 2, space_in_empty_paren: false }); },
  'markdown-to-html': async (s, o) => { const { marked } = await import('marked'); const html = await marked.parse(s, { gfm: true, breaks: !!o.breaks }); return { out: html, html: undefined }; },
  'html-to-markdown': async (s) => { const T2: any = (await import('turndown')).default; const td = new T2({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' }); return td.turndown(s); },
  'cron-expression-explainer': async (s) => {
    const expr = s.trim().split('\n')[0];
    const cs: any = await import('cronstrue');
    let text = '';
    try { text = (cs.default ?? cs).toString(expr, { use24HourTimeFormat: false, verbose: true }); } catch (e) { return { error: String((e as Error).message || e) }; }
    let runs: Date[] = [];
    try { runs = nextCronRuns(expr, 6); } catch (e) { return { rows: [['Meaning', text], ['Next runs', String((e as Error).message)]] }; }
    return { rows: [['Meaning', text], ...runs.map((d, i) => [i ? '' : 'Next runs (your time)', d.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })] as [string, string])] };
  },
  'url-parser': (s) => { let u: URL; try { u = new URL(s.trim()); } catch { return { error: 'Paste a full URL including https://' }; } const params = [...u.searchParams].map(([k, v]) => [`?${k}`, v] as [string, string]); return { rows: [['Protocol', u.protocol.replace(':', '')], ['Host', u.hostname], ['Port', u.port || '(default)'], ['Path', decodeURIComponent(u.pathname)], ...(u.username ? [['Username', u.username] as [string, string]] : []), ['Query parameters', String(params.length)], ...params, ['Fragment', u.hash ? decodeURIComponent(u.hash.slice(1)) : '(none)'], ['Origin', u.origin]] }; },
  'user-agent-parser': (s) => (s.trim() ? { rows: parseUA(s.trim()) } : { note: 'Paste a user agent string.' }),
  'regex-escape': (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'),
  'git-branch-name-generator': (s, o) => lines(s).filter((l) => l.trim()).map((l) => { const slug = l.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, Number(o.words) || 6).join('-'); return `${o.type === 'none' ? '' : `${o.type}/`}${o.ticket ? `${String(o.ticket).trim().toUpperCase()}-` : ''}${slug}`; }).join('\n'),
  'curl-to-code': (s, o) => {
    let c; try { c = parseCurl(s); } catch (e) { return { error: (e as Error).message }; }
    const H = Object.fromEntries(c.headers);
    const json = c.data && /json/i.test(H['Content-Type'] ?? H['content-type'] ?? '') ? (() => { try { return JSON.parse(c.data!); } catch { return null; } })() : null;
    if (o.lang === 'python') return `import requests\n\nresponse = requests.${c.method.toLowerCase()}(\n    ${JSON.stringify(c.url)},${c.headers.length ? `\n    headers=${JSON.stringify(H, null, 4).replace(/\n/g, '\n    ')},` : ''}${json ? `\n    json=${JSON.stringify(json, null, 4).replace(/\n/g, '\n    ').replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnull\b/g, 'None')},` : c.data ? `\n    data=${JSON.stringify(c.data)},` : ''}${c.form.length ? `\n    files=${JSON.stringify(Object.fromEntries(c.form))},` : ''}\n)\nprint(response.status_code)\nprint(response.text)`;
    if (o.lang === 'axios') return `import axios from 'axios';\n\nconst response = await axios({\n  method: '${c.method.toLowerCase()}',\n  url: ${JSON.stringify(c.url)},${c.headers.length ? `\n  headers: ${JSON.stringify(H, null, 2).replace(/\n/g, '\n  ')},` : ''}${json ? `\n  data: ${JSON.stringify(json, null, 2).replace(/\n/g, '\n  ')},` : c.data ? `\n  data: ${JSON.stringify(c.data)},` : ''}\n});\nconsole.log(response.data);`;
    const body = c.form.length ? `\n  body: (() => { const f = new FormData(); ${c.form.map(([k, v]) => `f.append(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join(' ')} return f; })(),` : json ? `\n  body: JSON.stringify(${JSON.stringify(json, null, 2).replace(/\n/g, '\n  ')}),` : c.data ? `\n  body: ${JSON.stringify(c.data)},` : '';
    return `const response = await fetch(${JSON.stringify(c.url)}, {\n  method: '${c.method}',${c.headers.length ? `\n  headers: ${JSON.stringify(H, null, 2).replace(/\n/g, '\n  ')},` : ''}${body}\n});\nconst data = await response.text();\nconsole.log(response.status, data);`;
  },
  'mime-type-lookup': (s) => { const q = s.trim().toLowerCase().replace(/^\./, ''); if (!q) return { note: 'Type a file extension (pdf) or a MIME type (image/png).' }; const hits = MIME.filter(([ext, mime]) => ext === q || mime === q || (q.length > 2 && (mime.includes(q) || ext.startsWith(q)))).slice(0, 30); return hits.length ? { rows: hits.map(([e, m, d]) => [`.${e}`, `${m}${d ? ` · ${d}` : ''}`]) } : { note: 'Not in the list. Most unknown files are sent as application/octet-stream.' }; },
  'http-status-codes': (s) => { const q = s.trim().toLowerCase(); const hits = HTTP_STATUS.filter(([c, n, d]) => !q || String(c).startsWith(q) || n.toLowerCase().includes(q) || d.toLowerCase().includes(q)); return { html: hits.length ? `<div class="mt-codes">${hits.map(([c, n, d]) => `<p><b>${c} ${esc(n)}</b><br>${esc(d)}</p>`).join('')}</div><style>.mt-codes p{border-bottom:1px dashed var(--line);padding:6px 0;margin:0}</style>` : '<p>No status code matches.</p>' }; },
};
const lines = (s: string) => s.split(/\r?\n/);

/* ---------- Generators and calculators (called with options only) ---------- */
type G = (o: Opts) => TextResult | CalcResult | Promise<TextResult | CalcResult>;
const G: Record<string, G> = {
  'jwt-generator': async (o) => {
    const alg = String(o.alg || 'HS256');
    let payload: any; try { payload = JSON.parse(String(o.payload || '{}')); } catch (e) { return { error: `Payload isn't valid JSON: ${(e as Error).message}` }; }
    if (o.iat) payload.iat = Math.floor(Date.now() / 1000);
    if (Number(o.expH) > 0) payload.exp = Math.floor(Date.now() / 1000) + Number(o.expH) * 3600;
    const h = b64url(enc.encode(JSON.stringify({ alg, typ: 'JWT' }))), p = b64url(enc.encode(JSON.stringify(payload)));
    if (!String(o.secret || '')) return { error: 'Enter a secret to sign the token.' };
    return { out: `${h}.${p}.${await hmac(alg, String(o.secret), `${h}.${p}`)}`, note: 'Signed in your browser. Never use a real production secret on a shared computer.' };
  },
  'number-base-converter': (o) => {
    const base = Number(o.from) || 10;
    const raw = String(o.value ?? '').trim().replace(/^0[xob]/i, '').replace(/[_\s]/g, '');
    if (!raw) return { error: 'Enter a number.' };
    const digits = '0123456789abcdefghijklmnopqrstuvwxyz'.slice(0, base);
    if (![...raw.toLowerCase().replace(/^-/, '')].every((c) => digits.includes(c))) return { error: `"${raw}" isn't a valid base-${base} number.` };
    const neg = raw.startsWith('-');
    let n = 0n; for (const c of raw.toLowerCase().replace(/^-/, '')) n = n * BigInt(base) + BigInt(digits.indexOf(c));
    if (neg) n = -n;
    const group = (s: string, k: number) => s.replace(new RegExp(`\\B(?=(.{${k}})+$)`, 'g'), ' ');
    return { big: ['Decimal', n.toLocaleString('en-IN')], rows: [['Binary (base 2)', group(n.toString(2), 4)], ['Octal (base 8)', n.toString(8)], ['Decimal (base 10)', n.toString(10)], ['Hexadecimal (base 16)', n.toString(16).toUpperCase()], ['Base 36', n.toString(36)], ['Bits needed', String((neg ? -n : n).toString(2).length)]] };
  },
  'chmod-calculator': (o) => {
    const who = ['u', 'g', 'o'], perm = ['r', 'w', 'x'];
    const digits = who.map((w) => perm.reduce((t, p, i) => t + (o[`${w}${p}`] ? [4, 2, 1][i] : 0), 0));
    const sym = who.map((w) => perm.map((p) => (o[`${w}${p}`] ? p : '-')).join('')).join('');
    const oct = digits.join('');
    return { big: ['Octal', oct], rows: [['Symbolic', `-${sym}`], ['Command', `chmod ${oct} file`], ['Owner', describe(digits[0])], ['Group', describe(digits[1])], ['Others', describe(digits[2])]], note: oct === '777' ? '777 lets anyone change or run the file. 755 (folders, scripts) or 644 (files) is usually safer.' : '' };
  },
  'ip-subnet-calculator': (o) => { try { return subnet(String(o.ip || '')); } catch (e) { return { error: (e as Error).message }; } },
  'semver-compare': (o) => {
    try {
      const a = String(o.a || ''), b = String(o.b || '');
      const c = cmpSemver(a, b);
      const v = parseSemver(a);
      return { big: ['Result', c === 0 ? `${a} = ${b}` : c > 0 ? `${a} is newer` : `${b} is newer`], rows: [['Next patch of A', `${v.major}.${v.minor}.${v.patch + 1}`], ['Next minor of A', `${v.major}.${v.minor + 1}.0`], ['Next major of A', `${v.major + 1}.0.0`], ['A pre-release', v.pre || '(none)'], ['A build metadata', v.build || '(none)'], ['Caret range ^A allows', v.major ? `>=${a.replace(/^v/, '')} <${v.major + 1}.0.0` : `>=${a.replace(/^v/, '')} <0.${v.minor + 1}.0`], ['Tilde range ~A allows', `>=${a.replace(/^v/, '')} <${v.major}.${v.minor + 1}.0`]] };
    } catch (e) { return { error: (e as Error).message }; }
  },
  'gitignore-generator': (o) => {
    const picked = Object.keys(GITIGNORE).filter((k) => o[k]);
    if (!picked.length) return { out: '', note: 'Pick at least one language, framework or editor.' };
    return { out: picked.map((k) => `# ---- ${GITIGNORE[k][0]} ----\n${GITIGNORE[k][1]}`).join('\n\n') + '\n', note: `${picked.length} templates combined.` };
  },
  'conventional-commit-generator': (o) => {
    const desc = String(o.desc || '').trim();
    if (!desc) return { error: 'Describe the change in a few words.' };
    const head = `${o.type}${o.scope ? `(${String(o.scope).trim()})` : ''}${o.breaking ? '!' : ''}: ${desc.charAt(0).toLowerCase() + desc.slice(1).replace(/\.$/, '')}`;
    const body = String(o.body || '').trim();
    const foot = [o.breaking ? `BREAKING CHANGE: ${String(o.breakingNote || 'describe what breaks and how to migrate')}` : '', o.issue ? `${o.closes ? 'Closes' : 'Refs'} #${String(o.issue).replace(/^#/, '')}` : ''].filter(Boolean).join('\n');
    return { out: [head, body, foot].filter(Boolean).join('\n\n'), note: head.length > 72 ? `The first line is ${head.length} characters; aim for 72 or fewer.` : `First line: ${head.length} characters.` };
  },
};
function describe(d: number) { return [d & 4 && 'read', d & 2 && 'write', d & 1 && 'execute'].filter(Boolean).join(', ') || 'nothing'; }

/* ---------- Merged tools: encode and decode on one page, formatters that also minify ---------- */
const looksB64 = (s: string) => { const t = s.replace(/\s+/g, '').replace(/^data:[^,]*,/, ''); if (t.length < 8 || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(t)) return false; try { new TextDecoder('utf-8', { fatal: true }).decode(fromB64(t)); return true; } catch { return false; } };
const both = (enc: string, dec: string, detect: (s: string) => boolean, what: string): F => {
  const encode = T[enc], decode = T[dec];
  return async (s, o) => {
  const d = o.dir === 'decode' || (o.dir !== 'encode' && detect(s));
  const r = await (d ? decode : encode)(s, o);
  if (o.dir === 'encode' || o.dir === 'decode' || !s.trim()) return r;
  const note = d ? `Looks like ${what}, so it was decoded. Pick “Encode” to encode it instead.` : '';
  return typeof r === 'string' ? { out: r, note } : { ...r, note: r.note ?? note };
  };
};
T['base64-encode'] = both('base64-encode', 'base64-decode', looksB64, 'Base64');
T['url-encode'] = both('url-encode', 'url-decode', (s) => /%[0-9a-f]{2}/i.test(s) && !/\s/.test(s.trim()), 'URL-encoded text');
T['html-encode'] = both('html-encode', 'html-decode', (s) => /&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(s) && !/[<>]/.test(s), 'HTML entities');
for (const [fmt, min] of [['sql-formatter', 'sql-minifier'], ['html-formatter', 'html-minifier'], ['css-formatter', 'css-minifier']] as const) {
  const pretty = T[fmt];
  T[fmt] = (s, o) => (o.minify ? T[min](s, o) : pretty(s, o));
}

export default { ...T, ...G } as Record<string, any>;
