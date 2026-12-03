/**
 * "Buy me a coffee" thank-you card, shown right after a visitor gets a good result.
 *
 * Product rules (so it converts without annoying anyone):
 *  - Value first: never on arrival, only after the 2nd success this visit (or the 1st for a
 *    returning visitor who has already had 3+ successes), and 1.5 s after the result so they see it first.
 *  - Never blocks: a small corner card, not a modal. No focus trap, no overlay, Esc or × closes it,
 *    it fades away on its own after 15 s (paused while hovered or focused).
 *  - Rare: at most once per visit and once every 3 days; after a click it stays away for 30 days;
 *    after two dismissals it waits 14 days.
 *  - Off in embeds (other sites' iframes), on the support page, and when reduced data is requested.
 * Stored on this device only (localStorage/sessionStorage): counts and dates, never tool content.
 */
import { capture } from './analytics';

const KEY = 'sk-coffee';
const DAY = 864e5;
type State = { wins: number; shown: number; clicked: number; closes: number };

function load(): State {
  try { return { wins: 0, shown: 0, clicked: 0, closes: 0, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { wins: 0, shown: 0, clicked: 0, closes: 0 }; }
}
function save(s: State) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: fine */ } }
function sessionWins(add = 0): number {
  try { const n = Number(sessionStorage.getItem(KEY) || 0) + add; if (add) sessionStorage.setItem(KEY, String(n)); return n; } catch { return add; }
}

let lastWin = 0, shownThisVisit = false;

function eligible(s: State, now: number): boolean {
  if (shownThisVisit || document.documentElement.classList.contains('embed') || window.top !== window.self) return false;
  if (/^\/((hi|bn|mr|te|ta)\/)?support$/.test(location.pathname)) return false;
  if ((navigator as any).connection?.saveData) return false;
  if (s.clicked && now - s.clicked < 30 * DAY) return false;
  if (s.shown && now - s.shown < (s.closes >= 2 ? 14 : 3) * DAY) return false;
  const visit = sessionWins();
  return visit >= 2 || (visit >= 1 && s.wins >= 3);
}

function show() {
  const tpl = document.getElementById('coffee-tpl') as HTMLTemplateElement | null;
  if (!tpl || document.querySelector('.coffee-card')) return;
  const card = (tpl.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
  document.body.append(card);
  shownThisVisit = true;
  const s = load(); s.shown = Date.now(); save(s);
  capture('coffee_prompt_shown', { wins: s.wins });

  let timer = 0;
  const close = (why: string) => {
    clearTimeout(timer);
    card.classList.remove('in');
    setTimeout(() => card.remove(), 250);
    removeEventListener('keydown', onKey);
    if (why === 'close') { const st = load(); st.closes++; save(st); capture('coffee_prompt_closed'); }
  };
  const arm = () => { clearTimeout(timer); timer = window.setTimeout(() => close('timeout'), 15000); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close('close'); };
  card.querySelector('.coffee-x')?.addEventListener('click', () => close('close'));
  card.querySelector('.coffee-later')?.addEventListener('click', () => close('close'));
  card.querySelector('.coffee-go')?.addEventListener('click', () => { const st = load(); st.clicked = Date.now(); st.closes = 0; save(st); setTimeout(() => close('clicked'), 400); });
  card.addEventListener('mouseenter', () => clearTimeout(timer));
  card.addEventListener('mouseleave', arm);
  card.addEventListener('focusin', () => clearTimeout(timer));
  addEventListener('keydown', onKey);
  requestAnimationFrame(() => card.classList.add('in'));
  arm();
}

addEventListener('sk:done', () => {
  const now = Date.now();
  if (now - lastWin < 20000) return; // one burst of downloads counts once
  lastWin = now;
  sessionWins(1);
  const s = load(); s.wins++; save(s);
  if (eligible(s, now)) setTimeout(() => { if (document.visibilityState === 'visible') show(); }, 1500);
});

// Any donate link (header, footer, box, card) counts as a click for the cooldown.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest?.('a[href*="buymeacoffee.com"]')) { const s = load(); s.clicked = Date.now(); save(s); }
}, { capture: true });
