/**
 * Everything a visitor can search for: every tool plus the landing pages (exam presets, KB and PDF sizes,
 * loan types, countries, currency pairs). Served as /search-index.json for /search, the home page and 404.
 */
import { LIVE_TOOLS } from './tools';
import { COUNTRIES } from '../lib/abroad';
import { PACKS } from '../i18n';
import fs from 'node:fs';
import path from 'node:path';

/** Old page names that now redirect to a merged tool ("png to jpg" → Image Converter), so search still finds them. */
function aliases(): Map<string, string[]> {
  const map = new Map<string, string[]>();
  try {
    for (const line of fs.readFileSync(path.resolve('public/_redirects'), 'utf8').split('\n')) {
      const m = line.match(/^\/([a-z0-9-]+)\s+\/([a-z0-9-]+)[?\s]/);
      if (m) map.set(m[2], [...(map.get(m[2]) ?? []), m[1].replace(/-/g, ' ')]);
    }
  } catch { /* no redirects file */ }
  return map;
}

export interface SearchItem { u: string; n: string; k: string; i: string; a?: string }

export function searchIndex(): SearchItem[] {
  // Tool names in Hindi, Bengali, Marathi, Telugu and Tamil are searchable too.
  const local = (slug: string) => Object.values(PACKS).map((p) => p.tools[slug]?.[0] ?? '').join(' ');
  const items: SearchItem[] = LIVE_TOOLS.map((t) => ({ u: `/${t.slug}`, n: t.name, i: t.icon, k: `${t.slug.replace(/-/g, ' ')} ${t.short} ${t.keywords ?? ''} ${local(t.slug)}` }));
  for (const c of COUNTRIES) items.push({ u: `/salary-in-${c.id}-vs-india`, n: `Salary in ${c.name} vs India`, i: c.flag, k: `${c.id.replace(/-/g, ' ')} ${c.name} ${c.currency} salary abroad take home tax savings ppp` });
  items.push({ u: '/aadhaar-pdf-password', n: 'e-Aadhaar PDF password', i: '🪪', k: 'aadhaar aadhar e aadhaar pdf password open unlock remove uidai' });
  const al = aliases();
  for (const it of items) { const a = al.get(it.u.slice(1)); if (a) it.a = a.join('|'); }
  return items;
}
