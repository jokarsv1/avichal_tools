/** CSV / JSON / XML data tools and a regex tester. Pure text in, text or HTML out. */
import type { Opts, TextResult } from '../types';
import { csvParse, guessDelim } from './dev.ts';

type Fn = (s: string, o: Opts) => TextResult | Promise<TextResult>;
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const delimOf = (s: string, o: Opts) => (o.delim === 'tab' ? '\t' : o.delim === 'semicolon' ? ';' : o.delim === 'comma' ? ',' : o.delim === 'pipe' ? '|' : guessDelim(s));
/** Parse and square up: every row gets as many cells as the widest row. */
export function table(s: string, o: Opts = {}): string[][] {
  const rows = csvParse(s.replace(/^﻿/, ''), delimOf(s, o)).filter((r) => r.some((c) => c.trim() !== ''));
  const w = Math.max(0, ...rows.map((r) => r.length));
  return rows.map((r) => (r.length < w ? [...r, ...Array(w - r.length).fill('')] : r));
}
export function toCsv(rows: string[][], d = ','): string {
  const q = (c: string) => (c.includes(d) || /["\r\n]/.test(c) || /^\s|\s$/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
  return rows.map((r) => r.map(q).join(d)).join('\n');
}
const isNum = (x: string) => /^-?\d+(\.\d+)?$/.test(x.trim());
/** Pick a SQL type that fits every non-empty value in the column. */
export function sqlType(vals: string[]): string {
  const v = vals.map((x) => x.trim()).filter(Boolean);
  if (!v.length) return 'TEXT';
  if (v.every((x) => /^-?\d{1,18}$/.test(x))) return v.some((x) => Math.abs(Number(x)) > 2147483647) ? 'BIGINT' : 'INTEGER';
  if (v.every(isNum)) return 'DECIMAL(18,4)';
  if (v.every((x) => /^(true|false)$/i.test(x))) return 'BOOLEAN';
  if (v.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))) return 'DATE';
  if (v.every((x) => /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?/.test(x))) return 'TIMESTAMP';
  const max = Math.max(...v.map((x) => x.length));
  return max <= 255 ? `VARCHAR(${Math.max(16, 2 ** Math.ceil(Math.log2(max)))})` : 'TEXT';
}
const ident = (s: string, i: number, dialect: string) => {
  const n = s.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || `column_${i + 1}`;
  const safe = /^\d/.test(n) ? `c_${n}` : n;
  return dialect === 'mysql' ? `\`${safe}\`` : dialect === 'sqlserver' ? `[${safe}]` : `"${safe}"`;
};

/* ---------- XML ---------- */
export function jsonToXml(v: unknown, name = 'root', ind = '  ', depth = 0): string {
  const pad = ind.repeat(depth);
  const tag = String(name).replace(/[^A-Za-z0-9_.-]/g, '_').replace(/^([^A-Za-z_])/, '_$1') || 'item';
  if (Array.isArray(v)) return v.map((x) => jsonToXml(x, tag, ind, depth)).join('\n');
  if (v && typeof v === 'object') {
    const entries = Object.entries(v as Record<string, unknown>);
    const attrs = entries.filter(([k]) => k.startsWith('@')).map(([k, x]) => ` ${k.slice(1)}="${esc(String(x))}"`).join('');
    const kids = entries.filter(([k]) => !k.startsWith('@') && k !== '#text');
    const text = (v as any)['#text'];
    if (!kids.length) return `${pad}<${tag}${attrs}${text == null ? '/>' : `>${esc(String(text))}</${tag}>`}`;
    return `${pad}<${tag}${attrs}>\n${kids.map(([k, x]) => jsonToXml(x, k, ind, depth + 1)).join('\n')}\n${pad}</${tag}>`;
  }
  if (v === null || v === undefined) return `${pad}<${tag}/>`;
  return `${pad}<${tag}>${esc(String(v))}</${tag}>`;
}
function xmlNode(el: Element, types: boolean): unknown {
  const out: Record<string, unknown> = {};
  for (const a of Array.from(el.attributes)) out[`@${a.name}`] = a.value;
  const kids = Array.from(el.children);
  const text = Array.from(el.childNodes).filter((n) => n.nodeType === 3 || n.nodeType === 4).map((n) => n.textContent).join('').trim();
  const conv = (t: string) => (types && isNum(t) ? Number(t) : types && /^(true|false)$/.test(t) ? t === 'true' : t);
  if (!kids.length && !el.attributes.length) return text === '' ? null : conv(text);
  for (const k of kids) {
    const val = xmlNode(k, types);
    if (k.tagName in out) { const cur = out[k.tagName]; out[k.tagName] = Array.isArray(cur) ? [...cur, val] : [cur, val]; }
    else out[k.tagName] = val;
  }
  if (text) out['#text'] = conv(text);
  return out;
}

/* ---------- JSON tree ---------- */
function tree(v: unknown, key: string | null, depth: number, open: number): string {
  const k = key === null ? '' : `<span class="jt-k">${esc(key)}</span>: `;
  if (v && typeof v === 'object') {
    const arr = Array.isArray(v), entries = Object.entries(v as object);
    const sum = arr ? `[${entries.length}]` : `{${entries.length}}`;
    if (!entries.length) return `<div class="jt-row">${k}<span class="jt-p">${arr ? '[]' : '{}'}</span></div>`;
    return `<details class="jt"${depth < open ? ' open' : ''}><summary>${k}<span class="jt-p">${sum}</span></summary>${entries.slice(0, 2000).map(([kk, vv]) => tree(vv, arr ? kk : kk, depth + 1, open)).join('')}${entries.length > 2000 ? `<div class="jt-row jt-p">… ${entries.length - 2000} more</div>` : ''}</details>`;
  }
  const cls = typeof v === 'string' ? 'jt-s' : typeof v === 'number' ? 'jt-n' : typeof v === 'boolean' ? 'jt-b' : 'jt-z';
  return `<div class="jt-row">${k}<span class="${cls}">${esc(typeof v === 'string' ? JSON.stringify(v) : String(v))}</span></div>`;
}
function pathsOf(v: unknown, p = '$', out: string[] = []): string[] {
  if (out.length > 400) return out;
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v as object)) pathsOf(x, Array.isArray(v) ? `${p}[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `${p}.${k}` : `${p}[${JSON.stringify(k)}]`, out);
  else out.push(`${p} = ${JSON.stringify(v)}`);
  return out;
}

const F: Record<string, Fn> = {
  'csv-viewer': (s, o) => {
    const rows = table(s, o);
    if (!rows.length) return { html: '' };
    const head = o.header === false ? null : rows[0], body = head ? rows.slice(1) : rows;
    const shown = body.slice(0, 2000);
    const numCol = (head ?? rows[0]).map((_, i) => body.length > 0 && body.every((r) => !r[i].trim() || isNum(r[i])));
    const th = head ? `<thead><tr><th>#</th>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : '';
    const tb = shown.map((r, i) => `<tr><td class="n">${i + 1}</td>${r.map((c, j) => `<td${numCol[j] ? ' class="n"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('');
    return { html: `<div class="mt-tbl-wrap"><table class="mt-tbl">${th}<tbody>${tb}</tbody></table></div>`, note: `${body.length.toLocaleString('en-IN')} rows × ${rows[0].length} columns${body.length > 2000 ? ' (showing the first 2,000)' : ''}.` };
  },
  'csv-cleaner': (s, o) => {
    let rows = csvParse(s.replace(/^﻿/, ''), delimOf(s, o));
    const before = rows.length;
    if (o.trim !== false) rows = rows.map((r) => r.map((c) => c.replace(/[ ​]/g, ' ').replace(/\s+/g, ' ').trim()));
    if (o.empty !== false) rows = rows.filter((r) => r.some((c) => c !== ''));
    if (o.emptyCols) { const keep = (rows[0] ?? []).map((_, i) => rows.slice(1).some((r) => (r[i] ?? '') !== '')); rows = rows.map((r) => r.filter((_, i) => keep[i] ?? true)); }
    let dups = 0;
    if (o.dedupe !== false) { const seen = new Set<string>(); rows = rows.filter((r) => { const k = JSON.stringify(o.ci ? r.map((c) => c.toLowerCase()) : r); if (seen.has(k)) { dups++; return false; } seen.add(k); return true; }); }
    if (o.headers && rows[0]) rows[0] = rows[0].map((h, i) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `column_${i + 1}`);
    const w = Math.max(0, ...rows.map((r) => r.length));
    rows = rows.map((r) => (r.length < w ? [...r, ...Array(w - r.length).fill('')] : r));
    const out = o.to === 'tab' ? '\t' : o.to === 'semicolon' ? ';' : ',';
    return { out: toCsv(rows, out), note: `${before - rows.length} rows removed (${dups} duplicates). ${rows.length} rows left.` };
  },
  'csv-to-sql': (s, o) => {
    const rows = table(s, o);
    if (rows.length < 2) return { out: '', note: 'Paste a CSV with a header row and at least one data row.' };
    const dia = String(o.dialect || 'postgres'), name = ident(String(o.table || 'my_table'), 0, dia);
    const cols = rows[0].map((h, i) => ident(h, i, dia)), body = rows.slice(1);
    const types = cols.map((_, i) => sqlType(body.map((r) => r[i])));
    const lit = (v: string, t: string) => (v.trim() === '' && o.nulls !== false ? 'NULL' : /INT|DECIMAL/.test(t) ? v.trim() : t === 'BOOLEAN' ? (dia === 'sqlserver' ? (/^true$/i.test(v) ? '1' : '0') : v.toUpperCase()) : `'${v.replace(/'/g, "''")}'`);
    const parts: string[] = [];
    if (o.create !== false) parts.push(`CREATE TABLE ${name} (\n${cols.map((c, i) => `  ${c} ${dia === 'sqlserver' && types[i] === 'BOOLEAN' ? 'BIT' : dia === 'sqlserver' && types[i] === 'TEXT' ? 'NVARCHAR(MAX)' : types[i]}`).join(',\n')}\n);`);
    const batch = Math.max(1, Number(o.batch) || 500);
    for (let i = 0; i < body.length; i += batch) parts.push(`INSERT INTO ${name} (${cols.join(', ')}) VALUES\n${body.slice(i, i + batch).map((r) => `  (${r.map((v, j) => lit(v, types[j])).join(', ')})`).join(',\n')};`);
    return { out: parts.join('\n\n'), note: `${body.length} rows, ${cols.length} columns. Types are guessed from the data; check them before running.` };
  },
  'csv-to-markdown-table': (s, o) => {
    const rows = table(s, o);
    if (!rows.length) return '';
    const cell = (c: string) => c.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
    const body = rows.slice(1);
    const align = rows[0].map((_, i) => (o.align === 'auto' ? (body.length && body.every((r) => !r[i].trim() || isNum(r[i])) ? 'right' : 'left') : String(o.align || 'left')));
    const w = rows[0].map((_, i) => (o.pretty === false ? 3 : Math.max(3, ...rows.map((r) => cell(r[i]).length))));
    const pad = (c: string, i: number) => (o.pretty === false ? c : align[i] === 'right' ? c.padStart(w[i]) : align[i] === 'center' ? c.padStart(Math.floor((w[i] + c.length) / 2)).padEnd(w[i]) : c.padEnd(w[i]));
    const line = (r: string[]) => `| ${r.map((c, i) => pad(cell(c), i)).join(' | ')} |`;
    const sep = `| ${w.map((n, i) => (align[i] === 'right' ? '-'.repeat(n - 1) + ':' : align[i] === 'center' ? ':' + '-'.repeat(n - 2) + ':' : '-'.repeat(n))).join(' | ')} |`;
    return [line(rows[0]), sep, ...body.map(line)].join('\n');
  },
  'csv-to-html-table': (s, o) => {
    const rows = table(s, o);
    if (!rows.length) return '';
    const i1 = o.indent === false ? '' : '  ', i2 = i1 + i1, nl = o.indent === false ? '' : '\n';
    const cls = String(o.cls || '').trim();
    const head = `${i1}<thead>${nl}${i2}<tr>${rows[0].map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${nl}${i1}</thead>`;
    const body = `${i1}<tbody>${nl}${rows.slice(1).map((r) => `${i2}<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join(nl)}${nl}${i1}</tbody>`;
    return `<table${cls ? ` class="${esc(cls)}"` : ''}>${nl}${head}${nl}${body}${nl}</table>`;
  },
  'tsv-to-csv': (s) => { const rows = csvParse(s.replace(/^﻿/, ''), '\t'); return { out: toCsv(rows, ','), note: `${rows.length} rows.` }; },
  'csv-to-tsv': (s, o) => { const rows = csvParse(s.replace(/^﻿/, ''), delimOf(s, o)); return { out: rows.map((r) => r.map((c) => c.replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n'), note: `${rows.length} rows. Paste straight into Excel or Google Sheets.` }; },
  'json-to-xml': (s, o) => {
    if (!s.trim()) return '';
    let v: unknown; try { v = JSON.parse(s); } catch (e) { return { error: `Invalid JSON: ${(e as Error).message}` }; }
    const root = String(o.root || 'root'), ind = o.indent === 'tab' ? '\t' : ' '.repeat(Number(o.indent) || 2);
    const body = Array.isArray(v) ? `<${root}>\n${v.map((x) => jsonToXml(x, String(o.item || 'item'), ind, 1)).join('\n')}\n</${root}>` : jsonToXml(v, root, ind);
    return (o.decl === false ? '' : '<?xml version="1.0" encoding="UTF-8"?>\n') + body;
  },
  'xml-to-json': (s, o) => {
    if (!s.trim()) return '';
    const doc = new DOMParser().parseFromString(s, 'application/xml');
    const err = doc.querySelector('parsererror');
    if (err) return { error: `Invalid XML: ${(err.textContent || '').split('\n').find((l) => l.trim()) ?? 'check the tags'}` };
    const r = doc.documentElement;
    return JSON.stringify(o.keepRoot === false ? xmlNode(r, o.types !== false) : { [r.tagName]: xmlNode(r, o.types !== false) }, null, Number(o.indent) || 2);
  },
  'json-viewer': (s, o) => {
    if (!s.trim()) return { html: '' };
    let v: unknown; try { v = JSON.parse(s); } catch (e) { return { error: `Invalid JSON: ${(e as Error).message}` }; }
    const open = o.expand === 'all' ? 99 : o.expand === 'none' ? 0 : 2;
    const paths = o.paths ? `<pre>${esc(pathsOf(v).join('\n'))}</pre>` : '';
    return { html: `<div class="jt-box">${tree(v, null, 0, open)}</div>${paths}` };
  },
  'regex-tester': (s, o) => {
    const pat = String(o.pattern ?? '');
    if (!pat) return { html: `<pre>${esc(s)}</pre>`, note: 'Type a pattern to see matches.' };
    let flags = [...new Set(String(o.flags ?? '').replace(/[^dgimsuyv]/g, ''))].join('');
    if (!flags.includes('g')) flags += 'g';
    let re: RegExp; try { re = new RegExp(pat, flags); } catch (e) { return { error: `Pattern error: ${(e as Error).message.replace(/^Invalid regular expression: /, '')}` }; }
    const ms = [...s.matchAll(re)].slice(0, 1000);
    let html = '', last = 0;
    for (const m of ms) { const i = m.index ?? 0; if (!m[0].length) continue; html += esc(s.slice(last, i)) + `<mark>${esc(m[0])}</mark>`; last = i + m[0].length; }
    html += esc(s.slice(last));
    const groups = ms.slice(0, 50).map((m, n) => `<tr><td class="n">${n + 1}</td><td>${esc(m[0])}</td><td class="n">${m.index}</td><td>${m.slice(1).map((g, j) => `<b>$${j + 1}</b> ${g === undefined ? '<i>–</i>' : esc(g)}`).join('<br>')}${m.groups ? '<br>' + Object.entries(m.groups).map(([k, g]) => `<b>${esc(k)}</b> ${esc(g ?? '–')}`).join('<br>') : ''}</td></tr>`).join('');
    let replaced = '';
    if (o.replace !== undefined && String(o.replace) !== '') replaced = `<p><b>After replace</b></p><pre>${esc(s.replace(re, String(o.replace)))}</pre>`;
    return { html: `<pre class="rx-out">${html}</pre>${ms.length ? `<div class="mt-tbl-wrap"><table class="mt-tbl"><thead><tr><th>#</th><th>Match</th><th>At</th><th>Groups</th></tr></thead><tbody>${groups}</tbody></table></div>` : ''}${replaced}`, note: `${ms.length}${ms.length === 1000 ? '+' : ''} match${ms.length === 1 ? '' : 'es'} · /${pat}/${flags}` };
  },
  'markdown-preview': async (s, o) => {
    const { marked } = await import('marked');
    const body = await marked.parse(s, { gfm: true, breaks: !!o.breaks });
    if (o.show === 'code') return { html: `<div class="mt-code"><textarea readonly rows="16" spellcheck="false" aria-label="HTML code" style="width:100%;font-size:.9rem;padding-right:110px">${esc(body)}</textarea><button type="button" class="btn btn-sm" onclick="navigator.clipboard.writeText(this.previousElementSibling.value);this.textContent='✅ Copied'">📋 Copy</button></div>` };
    const words = (s.match(/\S+/g) ?? []).length;
    // A sandboxed frame: raw HTML in the Markdown can't run scripts or touch this page.
    const doc = `<!doctype html><meta charset="utf-8"><style>body{font:16px/1.6 system-ui,sans-serif;color:#1d2433;margin:16px;max-width:72ch}img{max-width:100%}pre{background:#f3f4f8;padding:12px;border-radius:8px;overflow:auto}code{font-family:ui-monospace,monospace;font-size:.9em}table{border-collapse:collapse}td,th{border:1px solid #ccd;padding:4px 10px}blockquote{border-left:4px solid #ccd;margin:0;padding-left:12px;color:#556}a{color:#2541d6}@media(prefers-color-scheme:dark){body{background:#14161c;color:#e7e9ef}pre{background:#20232c}a{color:#9fb2ff}}</style>${body}`;
    return { html: `<iframe class="md-frame" sandbox title="Markdown preview" srcdoc="${esc(doc)}"></iframe>`, note: `${words} words · about ${Math.max(1, Math.round(words / 220))} min read` };
  },
};
const mdTable = F['csv-to-markdown-table'];
F['csv-to-markdown-table'] = (s, o) => (o.format === 'html' ? F['csv-to-html-table'](s, { ...o, indent: true }) : mdTable(s, o));
export default F;
