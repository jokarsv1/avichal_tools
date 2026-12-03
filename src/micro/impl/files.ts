/** File utilities: hashes, real file type, hex view, ZIP create/extract, compare. Files are read locally, never uploaded. */
import type { Opts } from '../types';
import { md5 } from './dev.ts';

type Out = { rows?: [string, string][]; html?: string; note?: string; files?: { name: string; blob: Blob }[]; error?: string; out?: string };
type FileFn = (files: File[], o: Opts) => Out | Promise<Out>;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const size = (n: number) => (n >= 1073741824 ? `${(n / 1073741824).toFixed(2)} GB` : n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} bytes`);
const hexOf = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/* ---------- Magic numbers ---------- */
type Sig = [string, string, string, number[], number?];
/** [label, extension, MIME, bytes, offset]. Order matters: more specific first. */
export const SIGS: Sig[] = [
  ['PDF document', 'pdf', 'application/pdf', [0x25, 0x50, 0x44, 0x46]],
  ['PNG image', 'png', 'image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ['JPEG image', 'jpg', 'image/jpeg', [0xff, 0xd8, 0xff]],
  ['GIF image', 'gif', 'image/gif', [0x47, 0x49, 0x46, 0x38]],
  ['WebP image', 'webp', 'image/webp', [0x57, 0x45, 0x42, 0x50], 8],
  ['WAV audio', 'wav', 'audio/wav', [0x57, 0x41, 0x56, 0x45], 8],
  ['AVI video', 'avi', 'video/x-msvideo', [0x41, 0x56, 0x49, 0x20], 8],
  ['HEIC photo', 'heic', 'image/heic', [0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63], 4],
  ['HEIC photo', 'heic', 'image/heic', [0x66, 0x74, 0x79, 0x70, 0x6d, 0x69, 0x66, 0x31], 4],
  ['AVIF image', 'avif', 'image/avif', [0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66], 4],
  ['QuickTime video', 'mov', 'video/quicktime', [0x66, 0x74, 0x79, 0x70, 0x71, 0x74], 4],
  ['M4A audio', 'm4a', 'audio/mp4', [0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41], 4],
  ['MP4 video', 'mp4', 'video/mp4', [0x66, 0x74, 0x79, 0x70], 4],
  ['BMP image', 'bmp', 'image/bmp', [0x42, 0x4d]],
  ['TIFF image', 'tif', 'image/tiff', [0x49, 0x49, 0x2a, 0x00]],
  ['TIFF image', 'tif', 'image/tiff', [0x4d, 0x4d, 0x00, 0x2a]],
  ['Icon', 'ico', 'image/x-icon', [0x00, 0x00, 0x01, 0x00]],
  ['MP3 audio', 'mp3', 'audio/mpeg', [0x49, 0x44, 0x33]],
  ['MP3 audio', 'mp3', 'audio/mpeg', [0xff, 0xfb]],
  ['MP3 audio', 'mp3', 'audio/mpeg', [0xff, 0xf3]],
  ['FLAC audio', 'flac', 'audio/flac', [0x66, 0x4c, 0x61, 0x43]],
  ['Ogg audio/video', 'ogg', 'audio/ogg', [0x4f, 0x67, 0x67, 0x53]],
  ['WebM / MKV video', 'webm', 'video/webm', [0x1a, 0x45, 0xdf, 0xa3]],
  ['Microsoft Office file (DOCX / XLSX / PPTX)', 'docx', 'application/vnd.openxmlformats-officedocument', [0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00]],
  ['ZIP archive (or DOCX, XLSX, APK, JAR)', 'zip', 'application/zip', [0x50, 0x4b, 0x03, 0x04]],
  ['Empty ZIP archive', 'zip', 'application/zip', [0x50, 0x4b, 0x05, 0x06]],
  ['RAR archive', 'rar', 'application/vnd.rar', [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]],
  ['7-Zip archive', '7z', 'application/x-7z-compressed', [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]],
  ['GZIP archive', 'gz', 'application/gzip', [0x1f, 0x8b]],
  ['Old Microsoft Office file (DOC / XLS / PPT)', 'doc', 'application/msword', [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]],
  ['Windows program (EXE / DLL)', 'exe', 'application/x-msdownload', [0x4d, 0x5a]],
  ['Linux program (ELF)', 'elf', 'application/x-elf', [0x7f, 0x45, 0x4c, 0x46]],
  ['SQLite database', 'sqlite', 'application/vnd.sqlite3', [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65]],
  ['WOFF2 font', 'woff2', 'font/woff2', [0x77, 0x4f, 0x46, 0x32]],
  ['WOFF font', 'woff', 'font/woff', [0x77, 0x4f, 0x46, 0x46]],
  ['TrueType font', 'ttf', 'font/ttf', [0x00, 0x01, 0x00, 0x00, 0x00]],
  ['OpenType font', 'otf', 'font/otf', [0x4f, 0x54, 0x54, 0x4f]],
  ['RTF document', 'rtf', 'application/rtf', [0x7b, 0x5c, 0x72, 0x74, 0x66]],
  ['PostScript / EPS', 'eps', 'application/postscript', [0x25, 0x21, 0x50, 0x53]],
];
export function detect(b: Uint8Array): { label: string; ext: string; mime: string } | null {
  for (const [label, ext, mime, sig, off = 0] of SIGS) if (sig.every((x, i) => b[off + i] === x)) return { label, ext, mime };
  const head = new TextDecoder().decode(b.subarray(0, 512)).trimStart().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return { label: 'SVG image', ext: 'svg', mime: 'image/svg+xml' };
  if (head.startsWith('<!doctype html') || head.startsWith('<html')) return { label: 'HTML page', ext: 'html', mime: 'text/html' };
  if (head.startsWith('<?xml')) return { label: 'XML document', ext: 'xml', mime: 'application/xml' };
  if (/^[[{]/.test(head)) { try { JSON.parse(new TextDecoder().decode(b)); return { label: 'JSON data', ext: 'json', mime: 'application/json' }; } catch { /* not JSON */ } }
  let printable = 0; const n = Math.min(b.length, 4096); for (let i = 0; i < n; i++) { const c = b[i]; if (c === 9 || c === 10 || c === 13 || (c >= 32 && c < 127) || c >= 128) printable++; }
  if (n && printable / n > 0.97 && !b.subarray(0, n).includes(0)) return { label: 'Plain text', ext: 'txt', mime: 'text/plain' };
  return null;
}
const SAME_EXT: Record<string, string[]> = { jpg: ['jpg', 'jpeg', 'jfif'], tif: ['tif', 'tiff'], mp4: ['mp4', 'm4v'], docx: ['docx', 'xlsx', 'pptx', 'zip'], zip: ['zip', 'docx', 'xlsx', 'pptx', 'apk', 'jar', 'epub', 'odt'], doc: ['doc', 'xls', 'ppt', 'msg'], ogg: ['ogg', 'oga', 'ogv', 'opus'], webm: ['webm', 'mkv'], txt: ['txt', 'csv', 'tsv', 'md', 'log', 'js', 'ts', 'css', 'py', 'java', 'c', 'cpp', 'sql', 'yml', 'yaml', 'ini', 'srt', 'vtt'], exe: ['exe', 'dll'], heic: ['heic', 'heif'], mov: ['mov', 'qt'], eps: ['eps', 'ps'] };

const F: Record<string, FileFn> = {
  'file-hash-checker': async (files, o) => {
    const rows: [string, string][] = [];
    const want = String(o.expect ?? '').trim().toLowerCase().replace(/^[a-z0-9-]+[:=]\s*/, '');
    let matched = false;
    for (const f of files.slice(0, 20)) {
      if (f.size > 1.5 * 1073741824) { rows.push([f.name, 'Too big to hash in a browser tab (over 1.5 GB)']); continue; }
      const buf = await f.arrayBuffer();
      const algs: [string, string][] = [['SHA-256', hexOf(await crypto.subtle.digest('SHA-256', buf))]];
      if (o.sha1) algs.push(['SHA-1', hexOf(await crypto.subtle.digest('SHA-1', buf))]);
      if (o.sha512) algs.push(['SHA-512', hexOf(await crypto.subtle.digest('SHA-512', buf))]);
      if (o.md5) algs.push(['MD5', md5(new Uint8Array(buf))]);
      if (files.length > 1) rows.push([`📄 ${f.name}`, size(f.size)]);
      for (const [a, h] of algs) { const hit = !!want && h === want; matched ||= hit; rows.push([a, hit ? `${h} ✅` : h]); }
    }
    return { rows, note: want ? (matched ? '✅ Match: the file is exactly the one the hash describes.' : '❌ No match: the file is different (corrupt, changed, or a different version).') : 'Paste the expected hash from the download page to check the file.' };
  },
  'file-type-detector': async (files) => {
    const rows: [string, string][] = [];
    let warn = '';
    for (const f of files.slice(0, 50)) {
      const b = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
      const t = detect(b), ext = (f.name.match(/\.([^.]+)$/)?.[1] ?? '').toLowerCase();
      const ok = !t || !ext || (SAME_EXT[t.ext] ?? [t.ext]).includes(ext) || ext === t.ext;
      if (t && ext && !ok) warn = '⚠️ At least one file is not what its name says. Be careful opening files with a mismatched extension, especially programs.';
      rows.push([f.name, t ? `${t.label} (.${t.ext}, ${t.mime})${ok ? '' : ` — named .${ext}!`}` : 'Unknown type (no known signature)']);
      if (files.length === 1) rows.push(['Size', size(f.size)], ['First bytes', [...b.subarray(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join(' ')], ['Browser reported', f.type || 'nothing']);
    }
    return { rows, note: warn || 'The type is read from the file\'s first bytes (its "magic number"), not from its name.' };
  },
  'hex-viewer': async ([f], o) => {
    const start = Math.max(0, Math.floor(Number(o.offset) || 0)), len = Math.min(65536, Math.max(16, Math.floor(Number(o.length) || 1024)));
    const b = new Uint8Array(await f.slice(start, start + len).arrayBuffer());
    const lines: string[] = [];
    for (let i = 0; i < b.length; i += 16) {
      const row = b.subarray(i, i + 16);
      const hx = [...row].map((x) => x.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ');
      const asc = [...row].map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : '.')).join('');
      lines.push(`${(start + i).toString(16).padStart(8, '0')}  ${hx.slice(0, 23)}  ${hx.slice(24)}  |${asc}|`);
    }
    return { rows: [['File', `${f.name}, ${size(f.size)}`], ['Showing', `bytes ${start.toLocaleString('en-IN')} to ${(start + b.length - 1).toLocaleString('en-IN')}`]], html: `<pre class="mt-hex">${esc(lines.join('\n'))}</pre>` };
  },
  'zip-creator': async (files, o) => {
    const { zip } = await import('fflate');
    const entries: Record<string, [Uint8Array, { level: 0 | 6 | 9 }]> = {};
    const level = (Number(o.level) || 6) as 0 | 6 | 9;
    const seen = new Map<string, number>();
    for (const f of files) {
      let name = f.webkitRelativePath || f.name;
      const k = seen.get(name) ?? 0; seen.set(name, k + 1);
      if (k) name = name.replace(/(\.[^.]*)?$/, ` (${k})$1`);
      entries[name] = [new Uint8Array(await f.arrayBuffer()), { level }];
    }
    const out = await new Promise<Uint8Array>((res, rej) => zip(entries, (err, data) => (err ? rej(err) : res(data))));
    const total = files.reduce((t, f) => t + f.size, 0);
    const name = String(o.name || 'files').replace(/[\\/:*?"<>|]+/g, '-').replace(/\.zip$/i, '') + '.zip';
    return { files: [{ name, blob: new Blob([out as BlobPart], { type: 'application/zip' }) }], rows: [['Files', String(files.length)], ['Before', size(total)], ['ZIP size', `${size(out.length)} (${total ? Math.round((1 - out.length / total) * 100) : 0}% smaller)`]], note: 'Photos, videos and PDFs are already compressed, so they barely shrink. Text, CSV and Word files shrink a lot.' };
  },
  'zip-extractor': async ([f]) => {
    const { unzip } = await import('fflate');
    const data = new Uint8Array(await f.arrayBuffer());
    let entries: Record<string, Uint8Array>;
    try { entries = await new Promise((res, rej) => unzip(data, (err, d) => (err ? rej(err) : res(d)))); }
    catch { return { error: 'This ZIP could not be opened. It may be damaged, password-protected, or not a ZIP (RAR and 7z aren\'t supported).' }; }
    const list = Object.entries(entries).filter(([n, d]) => !n.endsWith('/') && !/(^|\/)(__MACOSX|\.DS_Store)/.test(n) && d.length >= 0);
    const total = list.reduce((t, [, d]) => t + d.length, 0);
    const files = list.slice(0, 300).map(([n, d]) => ({ name: n.split('/').pop() || n, blob: new Blob([d as BlobPart]) }));
    return { files, rows: [['Files inside', String(list.length)], ['Unzipped size', size(total)], ...list.slice(0, 40).map(([n, d]) => [`📄 ${n}`, size(d.length)] as [string, string]), ...(list.length > 40 ? [['…', `and ${list.length - 40} more`] as [string, string]] : [])], note: list.length > 300 ? 'Showing download buttons for the first 300 files.' : '' };
  },
  'compare-files': async (files) => {
    if (files.length !== 2) return { error: 'Choose exactly two files to compare.' };
    const [a, b] = await Promise.all(files.map((f) => f.arrayBuffer()));
    const [ha, hb] = await Promise.all([a, b].map((x) => crypto.subtle.digest('SHA-256', x).then(hexOf)));
    const same = ha === hb;
    let first = -1; if (!same) { const x = new Uint8Array(a), y = new Uint8Array(b); const n = Math.min(x.length, y.length); for (let i = 0; i < n; i++) if (x[i] !== y[i]) { first = i; break; } if (first < 0) first = n; }
    return { rows: [['Result', same ? '✅ Identical (byte for byte)' : '❌ Different'], [files[0].name, `${size(files[0].size)} · SHA-256 ${ha.slice(0, 16)}…`], [files[1].name, `${size(files[1].size)} · SHA-256 ${hb.slice(0, 16)}…`], ...(same ? [] : [['First difference at byte', first.toLocaleString('en-IN')] as [string, string]])] };
  },
  'file-to-base64': async ([f], o) => {
    if (f.size > 25 * 1048576) return { error: 'That file is over 25 MB. Base64 of big files is too large to be useful.' };
    const bytes = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const b64 = btoa(s), text = o.format === 'data' ? `data:${f.type || 'application/octet-stream'};base64,${b64}` : b64;
    return { rows: [['File', `${f.name}, ${size(f.size)}`], ['Base64 length', `${text.length.toLocaleString('en-IN')} characters`]], html: `<div class="mt-code"><textarea readonly rows="7" spellcheck="false" style="width:100%;font-family:var(--mono);font-size:.82rem;padding-right:110px">${esc(text)}</textarea><button type="button" class="btn btn-sm" onclick="navigator.clipboard.writeText(this.previousElementSibling.value);this.textContent='✅ Copied'">📋 Copy</button></div>` };
  },
};
const hashFiles = F['file-hash-checker'];
F['file-hash-checker'] = async (files, o) => {
  const r: any = await hashFiles(files, o);
  if (files.length === 2 && r.rows && !String(o.expect ?? '').trim()) {
    const sums = r.rows.filter(([k]: [string, string]) => k === 'SHA-256').map(([, v]: [string, string]) => v);
    if (sums.length === 2) r.note = sums[0] === sums[1] ? '✅ The two files are identical, byte for byte.' : '❌ The two files are different.';
  }
  return r;
};
export default F;
