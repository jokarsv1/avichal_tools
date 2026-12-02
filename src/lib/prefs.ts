/** Pinned and recently used tools, kept only in this browser (localStorage). Nothing is sent anywhere. */
const PINS = 'sk.pins', RECENT = 'sk.recent';
const read = (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };
const write = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const pins = () => read(PINS);
export const isPinned = (slug: string) => read(PINS).includes(slug);
export function togglePin(slug: string): boolean {
  const p = read(PINS);
  const on = !p.includes(slug);
  write(PINS, on ? [slug, ...p].slice(0, 24) : p.filter((s) => s !== slug));
  return on;
}
export const recent = () => read(RECENT);
export function addRecent(slug: string) {
  write(RECENT, [slug, ...read(RECENT).filter((s) => s !== slug)].slice(0, 12));
}
