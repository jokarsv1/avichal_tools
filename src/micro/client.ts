/**
 * Browser side of every micro tool page. Reads the tool's settings from #micro, loads its family module
 * on demand (one small chunk per family), runs it live and renders the result.
 */
import type { CalcResult, Opts, TextResult } from './types';
import { setStatus, downloadBlob, downloadZip, onFiles, track, formatBytes } from '../lib/ui';
import { toolStarted, taskCompleted } from '../lib/analytics';

const root = document.getElementById('micro')!;
const { slug = '', kind = 'text', fam = '', out = 'text', file = 'result.txt' } = root.dataset;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const st = $('mt-status');
const families = import.meta.glob('./impl/*.ts');
let fnP: Promise<(...a: any[]) => any> | null = null;
const fn = () => (fnP ??= families[`./impl/${fam}.ts`]().then((m: any) => {
  const f = m.default[slug];
  if (!f) throw new Error(`No implementation for ${slug}`);
  return f;
}));

/* ---------- Options ---------- */
const optEls = Array.from(root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-opt]'));
function opts(): Opts {
  const o: Opts = {};
  for (const el of optEls) {
    const k = el.dataset.opt!;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') o[k] = el.checked;
    else if (el instanceof HTMLInputElement && (el.type === 'number' || el.type === 'range')) o[k] = el.value === '' ? NaN : Number(el.value);
    else o[k] = el.value;
  }
  return o;
}
// Shareable calculators: ?<option>=value fills the form, and the URL follows the form.
const params = new URLSearchParams(location.search);
for (const el of optEls) {
  const v = params.get(el.dataset.opt!);
  if (v === null) continue;
  if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = v === '1' || v === 'true';
  else el.value = v;
}
// Options that only matter for one mode stay out of the way until that mode is picked.
const showEls = Array.from(root.querySelectorAll<HTMLElement>('[data-show]'));
function applyShow() {
  const o = opts();
  for (const el of showEls) {
    const rule = JSON.parse(el.dataset.show!) as Record<string, string[]>;
    el.hidden = !Object.entries(rule).every(([k, vals]) => vals.includes(String(o[k])));
  }
}
applyShow();
optEls.forEach((el) => el.addEventListener('change', applyShow));
optEls.forEach((el) => el.addEventListener('input', () => { const r = el.parentElement?.querySelector<HTMLElement>('[data-range-out]'); if (r) r.textContent = el.value; }));
function syncUrl() {
  if (kind !== 'calc') return;
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(opts())) if (v !== '' && !(typeof v === 'number' && Number.isNaN(v))) p.set(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
  history.replaceState(null, '', `${location.pathname}?${p}`);
}

/* ---------- Output ---------- */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const outBox = $<HTMLTextAreaElement>('mt-out');
const listBox = $('mt-list');
const rowsBox = $('mt-rows');
const htmlBox = $('mt-html');
function copyBtn(text: string) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'btn btn-sm'; b.textContent = '📋 Copy';
  b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(text); } catch {} b.textContent = '✅ Copied'; setTimeout(() => (b.textContent = '📋 Copy'), 1400); taskCompleted('copy'); });
  return b;
}
function show(r: TextResult | CalcResult | undefined | null) {
  if (r == null) return;
  const res = typeof r === 'string' ? { out: r } : r;
  if (kind === 'calc') { $('mt-big-l')!.textContent = ''; $('mt-big-v')!.textContent = '–'; rowsBox?.replaceChildren(); htmlBox?.replaceChildren(); }
  if ('error' in res && res.error) { setStatus(st!, res.error, 'err'); return; }
  setStatus(st!, ('note' in res && res.note) || '', 'info');
  if ('out' in res && res.out !== undefined && outBox) outBox.value = res.out;
  if ('list' in res && res.list && listBox) {
    listBox.replaceChildren(...res.list.map(([label, value]) => {
      const row = document.createElement('div');
      row.className = 'mt-li';
      row.innerHTML = `<div><small>${esc(label)}</small><span class="mt-val"></span></div>`;
      row.querySelector('.mt-val')!.textContent = value;
      row.append(copyBtn(value));
      return row;
    }));
  }
  if ('big' in res && res.big) { $('mt-big-l')!.textContent = res.big[0]; $('mt-big-v')!.textContent = res.big[1]; }
  if ('rows' in res && res.rows && rowsBox) rowsBox.innerHTML = res.rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  if ('html' in res && res.html !== undefined && htmlBox) htmlBox.innerHTML = res.html;
}

/* ---------- Text, generator and calculator tools ---------- */
const input = $<HTMLTextAreaElement>('mt-in');
// ?in= swaps the example text (old single-purpose links land with an example that suits their mode).
// It is dropped from the address bar straight away so typed text never sits in the URL.
if (input && params.has('in')) {
  input.value = params.get('in')!;
  params.delete('in');
  history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`);
}
let started = false, runId = 0, timer: number | undefined;
async function run() {
  const id = ++runId;
  try {
    const f = await fn();
    const r = kind === 'text' ? await f(input?.value ?? '', opts()) : await f(opts());
    if (id !== runId) return;
    show(r);
    syncUrl();
  } catch (e) {
    if (id === runId) setStatus(st!, (e as Error).message || 'Something went wrong with that input.', 'err');
  }
}
const later = () => { clearTimeout(timer); timer = window.setTimeout(run, 140); };
const touched = (how: 'file' | 'input' | 'preset') => { if (!started) { started = true; toolStarted(how); setTimeout(() => taskCompleted('result'), 2500); } };

if (kind === 'text' || kind === 'gen' || kind === 'calc') {
  input?.addEventListener('input', () => { touched('input'); later(); });
  optEls.forEach((el) => { el.addEventListener('input', () => { touched('input'); later(); }); el.addEventListener('change', later); });
  $('mt-run')?.addEventListener('click', () => { touched('input'); run(); track('micro_generate', { tool: slug }); });
  $('mt-copy')?.addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(outBox?.value ?? ''); } catch { outBox?.select(); }
    b.textContent = '✅ Copied'; setTimeout(() => (b.textContent = '📋 Copy'), 1400); taskCompleted('copy');
  });
  $('mt-dl')?.addEventListener('click', () => { if (outBox?.value) { downloadBlob(new Blob([outBox.value], { type: 'text/plain;charset=utf-8' }), file); taskCompleted('download'); } });
  $('mt-swap')?.addEventListener('click', () => { if (input && outBox) { input.value = outBox.value; run(); } });
  $('mt-clear')?.addEventListener('click', () => { if (input) { input.value = ''; input.focus(); run(); } });
  $('mt-file-in')?.addEventListener('change', async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f && input) { input.value = await f.text(); touched('file'); run(); }
  });
  run();
}

/* ---------- Image and file tools ---------- */
const preview = $('mt-preview');
let lastFiles: File[] = [];
let lastBmp: ImageBitmap | null = null;
async function runFile() {
  if (!lastFiles.length) return;
  const id = ++runId;
  setStatus(st!, 'Working…', 'info');
  try {
    const f = await fn();
    let r: any;
    if (kind === 'image') {
      if (!lastBmp) {
        const { decodeImage } = await import('../lib/image');
        lastBmp = await decodeImage(lastFiles[0]);
      }
      r = await f(lastBmp, opts(), lastFiles[0]);
    } else r = await f(lastFiles, opts());
    if (id !== runId) return;
    if (r?.error) { setStatus(st!, r.error, 'err'); return; }
    show(r);
    const files: { name: string; blob: Blob }[] = r?.files ? [...r.files] : [];
    if (r?.canvas && preview) {
      const c = r.canvas as HTMLCanvasElement;
      c.classList.add('mt-canvas');
      preview.replaceChildren(c);
      preview.classList.remove('hidden');
      const type = r.type || 'image/png';
      const blob: Blob | null = r.previewOnly ? null : await new Promise((res) => c.toBlob((b) => res(b!), type, r.quality ?? 0.92));
      const base = (lastFiles[0].name || 'image').replace(/\.[^.]+$/, '');
      if (blob) files.unshift({ name: r.name || `${base}-${slug}.${type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png'}`, blob });
    }
    const dl = $('mt-downloads');
    if (dl) {
      dl.replaceChildren(...files.map((x, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = `btn ${i === 0 ? 'btn-primary' : ''}`;
        b.textContent = `⬇ ${files.length > 1 ? x.name : 'Download'} (${formatBytes(x.blob.size)})`;
        b.addEventListener('click', () => { downloadBlob(x.blob, x.name); taskCompleted('download'); });
        return b;
      }));
      if (files.length > 2) {
        const z = document.createElement('button');
        z.type = 'button'; z.className = 'btn'; z.textContent = '🗜️ Download all (ZIP)';
        z.addEventListener('click', () => { downloadZip(files.map((x) => ({ name: x.name, data: x.blob })), `${slug}.zip`); taskCompleted('download'); });
        dl.append(z);
      }
    }
    if (!r?.note) setStatus(st!, '', 'info');
  } catch (e) {
    if (id === runId) setStatus(st!, (e as Error).message || 'Could not read that file.', 'err');
  }
}
if (kind === 'image' || kind === 'file') {
  const drop = $('mt-drop');
  if (drop) onFiles(drop, (files) => { lastFiles = files; lastBmp = null; $('mt-panel')?.classList.remove('hidden'); drop.classList.add('compact'); runFile(); });
  optEls.forEach((el) => { el.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(runFile, 160); }); el.addEventListener('change', runFile); });
}
