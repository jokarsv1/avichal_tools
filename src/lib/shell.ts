/**
 * Site shell behaviour on every page: the Ctrl/⌘+K command palette, the notebook/blackboard theme
 * switch, pin and share on tool pages, and remembering recently used tools (this browser only).
 */
import { loadIndex, rank, type SearchItem } from './search';
import { addRecent, recent, isPinned, togglePin } from './prefs';
import { track } from './ui';

const body = document.body;

/* ---------- Theme ---------- */
document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((b) =>
  b.addEventListener('click', () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch {}
    track('theme_changed', { to: next });
  }),
);

/* ---------- Tool pages: recent, pin, share ---------- */
const slug = body.dataset.pageType === 'tool' ? body.dataset.tool : '';
if (slug) addRecent(slug);
const pin = document.querySelector<HTMLButtonElement>('[data-pin]');
if (pin && slug) {
  const paint = (on: boolean) => { pin.setAttribute('aria-pressed', String(on)); pin.querySelector('span')!.textContent = on ? pin.dataset.on! : pin.dataset.off!; };
  paint(isPinned(slug));
  pin.addEventListener('click', () => { const on = togglePin(slug); paint(on); track('tool_pinned', { tool: slug, on: on ? 1 : 0 }); });
}
document.querySelectorAll<HTMLButtonElement>('[data-share-page]').forEach((btn) => btn.addEventListener('click', async (e) => {
  const b = e.currentTarget as HTMLButtonElement;
  // Calculators keep their numbers in the URL, so a shared link opens the same calculation.
  const url = location.origin + location.pathname + (body.dataset.pageType === 'tool' && location.search.length > 1 && !/[?&](embed|drop)=/.test(location.search) ? location.search : '');
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: document.title, url });
    else { await navigator.clipboard.writeText(url); const old = b.innerHTML; b.textContent = `✅ ${b.dataset.done}`; setTimeout(() => (b.innerHTML = old), 1600); }
    track('tool_shared', { tool: slug || '' });
  } catch {}
}));

/* ---------- Command palette ---------- */
const dlg = document.getElementById('cmdk') as HTMLDialogElement | null;
const input = document.getElementById('cmdk-q') as HTMLInputElement | null;
const list = document.getElementById('cmdk-list') as HTMLUListElement | null;
const head = document.getElementById('cmdk-head');
let items: SearchItem[] | null = null;
let shown: SearchItem[] = [];
let sel = 0;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function render() {
  if (!list || !items || !input) return;
  const q = input.value.trim();
  if (q) {
    shown = rank(q, items).slice(0, 9).map((r) => r.item);
    head!.textContent = '';
  } else {
    const byU = new Map(items.map((i) => [i.u, i]));
    shown = recent().map((s) => byU.get(`/${s}`)).filter((x): x is SearchItem => !!x).slice(0, 7);
    head!.textContent = shown.length ? list.dataset.recent! : '';
  }
  sel = Math.min(sel, Math.max(0, shown.length - 1));
  list.innerHTML = shown.length
    ? shown.map((it, i) => `<li role="option" id="cmdk-o${i}"><a href="${it.u}" aria-selected="${i === sel}" data-i="${i}"><span class="ti" aria-hidden="true">${it.i}</span><span><b>${esc(it.n)}</b></span></a></li>`).join('')
    : q ? `<li><p class="cmdk-empty">${esc(list.dataset.empty!)}</p></li>` : '';
  input.setAttribute('aria-activedescendant', shown.length ? `cmdk-o${sel}` : '');
}
function move(d: number) {
  if (!shown.length || !list) return;
  sel = (sel + d + shown.length) % shown.length;
  list.querySelectorAll('a[data-i]').forEach((a) => a.setAttribute('aria-selected', String(Number((a as HTMLElement).dataset.i) === sel)));
  list.querySelector(`a[data-i="${sel}"]`)?.scrollIntoView({ block: 'nearest' });
  input?.setAttribute('aria-activedescendant', `cmdk-o${sel}`);
}
export async function openPalette(initial = '') {
  if (!dlg || !input) return;
  if (!dlg.open) dlg.showModal();
  input.value = initial;
  sel = 0;
  input.focus();
  items ??= await loadIndex();
  render();
  track('palette_opened');
}
if (dlg && input && list) {
  document.querySelectorAll('[data-cmdk]').forEach((b) => b.addEventListener('click', () => openPalette()));
  addEventListener('keydown', (e) => {
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target as HTMLElement)?.isContentEditable;
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); dlg.open ? dlg.close() : openPalette(); }
    else if (e.key === '/' && !typing && !dlg.open) { e.preventDefault(); openPalette(); }
  });
  let t: number | undefined;
  input.addEventListener('input', () => { clearTimeout(t); sel = 0; t = window.setTimeout(render, 60); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const q = input.value.trim();
      const it = shown[sel];
      if (it) location.href = it.u;
      else if (q) location.href = `/search?q=${encodeURIComponent(q)}&from=palette&stay=1`;
    }
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

// Hygiene: a file handed over from the home page's drop sheet but never picked up is deleted after 10 minutes.
const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000));
idle(() => { import('./handoff').then((m) => m.purgeStaleHandoff()); });

// "Forget everything on this device": wipes every bit of storage this site uses, then reloads.
document.querySelectorAll<HTMLButtonElement>('[data-forget-me]').forEach((b) => b.addEventListener('click', async () => {
  try { localStorage.clear(); } catch { /* blocked */ }
  try { sessionStorage.clear(); } catch { /* blocked */ }
  try { for (const d of (await (indexedDB as any).databases?.()) ?? [{ name: 'saralkit' }]) if (d.name) indexedDB.deleteDatabase(d.name); } catch { /* none */ }
  try { for (const k of await caches.keys()) await caches.delete(k); } catch { /* none */ }
  try { for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? []) await r.unregister(); } catch { /* none */ }
  b.textContent = '✅ Cleared';
  setTimeout(() => location.reload(), 600);
}));
