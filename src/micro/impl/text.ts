/** Text tools. Pure functions of (input, options); safe to run at build time for the guide's example. */
import type { Opts, TextResult } from '../types';

type F = (s: string, o: Opts) => TextResult;
const lines = (s: string) => s.split(/\r?\n/);
const words = (s: string) => s.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) ?? [];
const nl = '\n';
const plural = (n: number, w: string) => `${n.toLocaleString('en-IN')} ${w}${n === 1 ? '' : 's'}`;

/* ---------- Case ---------- */
const splitWords = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const cap = (w: string) => w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase();
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'so', 'the', 'to', 'up', 'vs', 'via', 'with', 'yet']);
function titleCase(s: string) {
  return s.replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (w, i: number) => {
    const lower = w.toLocaleLowerCase();
    const first = i === 0 || /[:.!?]\s*$/.test(s.slice(0, i));
    return !first && SMALL.has(lower) ? lower : cap(w);
  });
}
const sentenceCase = (s: string) => s.toLocaleLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_m, p, c) => p + c.toLocaleUpperCase()).replace(/\bi\b/g, 'I');
export function convertCase(s: string, mode: string): string {
  const perLine = (f: (l: string) => string) => lines(s).map(f).join(nl);
  switch (mode) {
    case 'upper': return s.toLocaleUpperCase();
    case 'lower': return s.toLocaleLowerCase();
    case 'title': return titleCase(s);
    case 'sentence': return sentenceCase(s);
    case 'capitalized': return s.replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, cap);
    case 'camel': return perLine((l) => splitWords(l).map((w, i) => (i ? cap(w) : w.toLocaleLowerCase())).join(''));
    case 'pascal': return perLine((l) => splitWords(l).map(cap).join(''));
    case 'snake': return perLine((l) => splitWords(l).map((w) => w.toLocaleLowerCase()).join('_'));
    case 'kebab': return perLine((l) => splitWords(l).map((w) => w.toLocaleLowerCase()).join('-'));
    case 'constant': return perLine((l) => splitWords(l).map((w) => w.toLocaleUpperCase()).join('_'));
    case 'dot': return perLine((l) => splitWords(l).map((w) => w.toLocaleLowerCase()).join('.'));
    case 'path': return perLine((l) => splitWords(l).map((w) => w.toLocaleLowerCase()).join('/'));
    case 'alternating': { let i = 0; return [...s].map((c) => (/\p{L}/u.test(c) ? (i++ % 2 ? c.toLocaleUpperCase() : c.toLocaleLowerCase()) : c)).join(''); }
    case 'inverse': return [...s].map((c) => (c === c.toLocaleUpperCase() ? c.toLocaleLowerCase() : c.toLocaleUpperCase())).join('');
    default: return s;
  }
}

/* ---------- Fancy Unicode text ---------- */
const A = 65, a = 97, Z0 = 48;
function math(upper: number, lower: number, digit = 0, ex: Record<string, number> = {}) {
  return (s: string) => [...s].map((c) => {
    if (ex[c]) return String.fromCodePoint(ex[c]);
    const k = c.charCodeAt(0);
    if (c.length === 1 && k >= A && k <= 90) return String.fromCodePoint(upper + k - A);
    if (c.length === 1 && k >= a && k <= 122) return String.fromCodePoint(lower + k - a);
    if (digit && c.length === 1 && k >= Z0 && k <= 57) return String.fromCodePoint(digit + k - Z0);
    return c;
  }).join('');
}
const mapChars = (m: Record<string, string>) => (s: string) => [...s].map((c) => m[c] ?? m[c.toLowerCase()] ?? c).join('');
const combine = (mark: string) => (s: string) => [...s].map((c) => (/\s/.test(c) ? c : c + mark)).join('');
const SMALLCAPS = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'][i]]));
const SUPER = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz0123456789'].map((c, i) => [c, [...'ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖqʳˢᵗᵘᵛʷˣʸᶻ⁰¹²³⁴⁵⁶⁷⁸⁹'][i]]));
const FLIP: Record<string, string> = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', A: '∀', B: 'ᗺ', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H', I: 'I', J: 'ſ', K: 'ꓘ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ᴚ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z', '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6', '0': '0', '.': '˙', ',': "'", "'": ',', '"': '„', '?': '¿', '!': '¡', '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', _: '‾' };
export const upsideDown = (s: string) => [...s].reverse().map((c) => FLIP[c] ?? c).join('');
const fullwidth = (s: string) => [...s].map((c) => { const k = c.charCodeAt(0); return c === ' ' ? '　' : k >= 33 && k <= 126 && c.length === 1 ? String.fromCharCode(k + 0xfee0) : c; }).join('');
const circled = (s: string) => [...s].map((c) => { const k = c.charCodeAt(0); if (k >= A && k <= 90) return String.fromCodePoint(0x24b6 + k - A); if (k >= a && k <= 122) return String.fromCodePoint(0x24d0 + k - a); if (c === '0') return '⓪'; if (k >= 49 && k <= 57) return String.fromCodePoint(0x2460 + k - 49); return c; }).join('');
const upperOnly = (base: number) => (s: string) => [...s.toUpperCase()].map((c) => { const k = c.charCodeAt(0); return k >= A && k <= 90 ? String.fromCodePoint(base + k - A) : c; }).join('');

export const STYLES: [string, (s: string) => string][] = [
  ['Bold', math(0x1d400, 0x1d41a, 0x1d7ce)],
  ['Bold sans', math(0x1d5d4, 0x1d5ee, 0x1d7ec)],
  ['Italic', math(0x1d434, 0x1d44e, 0, { h: 0x210e })],
  ['Bold italic', math(0x1d468, 0x1d482)],
  ['Sans italic', math(0x1d608, 0x1d622)],
  ['Cursive', math(0x1d4d0, 0x1d4ea)],
  ['Script', math(0x1d49c, 0x1d4b6, 0, { B: 0x212c, E: 0x2130, F: 0x2131, H: 0x210b, I: 0x2110, L: 0x2112, M: 0x2133, R: 0x211b, e: 0x212f, g: 0x210a, o: 0x2134 })],
  ['Gothic', math(0x1d504, 0x1d51e, 0, { C: 0x212d, H: 0x210c, I: 0x2111, R: 0x211c, Z: 0x2128 })],
  ['Bold gothic', math(0x1d56c, 0x1d586)],
  ['Double-struck', math(0x1d538, 0x1d552, 0x1d7d8, { C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124 })],
  ['Monospace', math(0x1d670, 0x1d68a, 0x1d7f6)],
  ['Bubble', circled],
  ['Black bubble', upperOnly(0x1f150)],
  ['Squares', upperOnly(0x1f130)],
  ['Small caps', mapChars(SMALLCAPS)],
  ['Tiny', mapChars(SUPER)],
  ['Wide', fullwidth],
  ['Strikethrough', combine('̶')],
  ['Underline', combine('̲')],
  ['Slashed', combine('̸')],
  ['Upside down', upsideDown],
];
const style = (name: string) => STYLES.find(([n]) => n === name)![1];
const styleList = (names: string[]): F => (s) => ({ list: names.map((n) => [n, style(n)(s || 'Type something')] as [string, string]) });
/** Back to plain letters: compatibility normalisation handles maths letters, bubbles, wide text. */
export function toPlain(s: string) {
  const back = Object.fromEntries([...Object.entries(SMALLCAPS), ...Object.entries(SUPER)].map(([k, v]) => [v, k]));
  return [...s.normalize('NFKC')].map((c) => back[c] ?? c).join('').replace(/[̶̸̲]/g, '');
}

/* ---------- Morse ---------- */
const MORSE: Record<string, string> = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-', '"': '.-..-.', $: '...-..-', '@': '.--.-.' };
const UNMORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
export function morse(s: string, mode: string) {
  const isMorse = mode === 'decode' || (mode === 'auto' && /^[.\-\/\s|]+$/.test(s.trim()) && s.trim() !== '');
  if (isMorse) return s.trim().split(/\s*[\/|]\s*|\s{3,}/).map((w) => w.trim().split(/\s+/).map((c) => UNMORSE[c] ?? '').join('')).join(' ').toUpperCase();
  return s.toLowerCase().split(/\s+/).filter(Boolean).map((w) => [...w].map((c) => MORSE[c] ?? '').filter(Boolean).join(' ')).join(' / ');
}

/* ---------- Extractors ---------- */
const RX = {
  email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  url: /\bhttps?:\/\/[^\s<>"'`)\]]+|\bwww\.[^\s<>"'`)\]]+/gi,
  phone: /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,5}\b/g,
  number: /-?\d+(?:[.,]\d+)*(?:\.\d+)?/g,
  hashtag: /(?:^|[^\p{L}\p{N}_])#([\p{L}\p{N}_]+)/gu,
  mention: /(?:^|[^\p{L}\p{N}_@])@([A-Za-z0-9_.]{1,30})/gu,
};
function extract(kind: keyof typeof RX): F {
  return (s, o) => {
    let found: string[];
    if (kind === 'hashtag' || kind === 'mention') found = [...s.matchAll(RX[kind])].map((m) => (kind === 'hashtag' ? '#' : '@') + m[1]);
    else found = (s.match(RX[kind]) ?? []).map((x) => x.replace(/[.,;:!?]+$/, '').trim()).filter((x) => kind !== 'phone' || x.replace(/\D/g, '').length >= 8);
    if (o.unique !== false) { const seen = new Set<string>(); found = found.filter((x) => { const k = kind === 'email' ? x.toLowerCase() : x; if (seen.has(k)) return false; seen.add(k); return true; }); }
    if (o.sort) found.sort((x, y) => x.localeCompare(y));
    return { out: found.join(String(o.sep ?? 'newline') === 'comma' ? ', ' : nl), note: found.length ? `Found ${found.length}.` : 'None found.' };
  };
}

/* ---------- Counters ---------- */
function stats(s: string) {
  const w = words(s);
  const sentences = s.split(/(?<=[.!?।])\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;
  const paras = s.split(/\n\s*\n/).filter((x) => x.trim()).length;
  return { chars: [...s].length, noSpace: [...s.replace(/\s/g, '')].length, words: w.length, sentences, paras, lines: s ? lines(s).length : 0, bytes: new TextEncoder().encode(s).length, w };
}
const mins = (n: number) => (n < 1 ? `${Math.max(1, Math.round(n * 60))} sec` : `${Math.floor(n)} min ${Math.round((n % 1) * 60)} sec`);

/* ---------- The tools ---------- */
const T: Record<string, F> = {
  'case-converter': (s, o) => convertCase(s, String(o.mode)),
  'uppercase-converter': (s) => convertCase(s, 'upper'),
  'lowercase-converter': (s) => convertCase(s, 'lower'),
  'title-case-converter': (s) => convertCase(s, 'title'),
  'sentence-case-converter': (s) => convertCase(s, 'sentence'),
  'camelcase-converter': (s) => convertCase(s, 'camel'),
  'snake-case-converter': (s) => convertCase(s, 'snake'),
  'kebab-case-converter': (s) => convertCase(s, 'kebab'),
  'pascal-case-converter': (s) => convertCase(s, 'pascal'),
  'constant-case-converter': (s) => convertCase(s, 'constant'),

  'remove-duplicate-lines': (s, o) => {
    const seen = new Set<string>(); const out: string[] = [];
    let removed = 0;
    for (const l of lines(s)) {
      const k0 = o.trim ? l.trim() : l;
      const k = o.ci ? k0.toLocaleLowerCase() : k0;
      if (k === '' && o.keepEmpty) { out.push(l); continue; }
      if (seen.has(k)) { removed++; continue; }
      seen.add(k); out.push(o.trim ? l.trim() : l);
    }
    return { out: out.join(nl), note: `Removed ${plural(removed, 'duplicate line')}.` };
  },
  'sort-lines': (s, o) => {
    let ls = lines(s).filter((l) => !o.dropEmpty || l.trim());
    const coll = new Intl.Collator(undefined, { numeric: o.order === 'natural', sensitivity: o.ci ? 'base' : 'variant' });
    const by: Record<string, (x: string, y: string) => number> = {
      az: (x, y) => coll.compare(x, y), za: (x, y) => coll.compare(y, x), natural: (x, y) => coll.compare(x, y),
      len: (x, y) => x.length - y.length || coll.compare(x, y), lenDesc: (x, y) => y.length - x.length || coll.compare(x, y),
      numeric: (x, y) => (parseFloat(x) || 0) - (parseFloat(y) || 0),
    };
    ls.sort(by[String(o.order)] ?? by.az);
    if (o.unique) ls = [...new Set(ls)];
    return ls.join(nl);
  },
  'reverse-lines': (s) => lines(s).reverse().join(nl),
  'shuffle-lines': (s) => { const ls = lines(s); for (let i = ls.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [ls[i], ls[j]] = [ls[j], ls[i]]; } return ls.join(nl); },
  'remove-empty-lines': (s, o) => { const ls = lines(s); const out = ls.filter((l) => (o.whitespace === false ? l !== '' : l.trim() !== '')); return { out: out.join(nl), note: `Removed ${plural(ls.length - out.length, 'empty line')}.` }; },
  'remove-extra-spaces': (s, o) => lines(s).map((l) => { let x = l.replace(/[  ]{2,}/g, ' '); if (o.tabs) x = x.replace(/\t+/g, ' '); return o.trim === false ? x : x.trim(); }).join(nl),
  'remove-line-breaks': (s, o) => (o.mode === 'paragraphs' ? s.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).join('\n\n') : s.replace(/\s*\r?\n\s*/g, o.mode === 'none' ? '' : ' ').trim()),
  'add-line-numbers': (s, o) => { const ls = lines(s); const start = Number(o.start) || 1; const w = String(start + ls.length - 1).length; return ls.map((l, i) => `${o.pad ? String(start + i).padStart(w, '0') : start + i}${o.sep === 'dot' ? '. ' : o.sep === 'paren' ? ') ' : o.sep === 'colon' ? ': ' : '\t'}${l}`).join(nl); },
  'add-prefix-suffix': (s, o) => lines(s).map((l) => (o.skipEmpty && !l.trim() ? l : `${o.prefix ?? ''}${l}${o.suffix ?? ''}`)).join(nl),
  'comma-separated-to-list': (s, o) => { const d = String(o.delim) === 'semicolon' ? ';' : String(o.delim) === 'pipe' ? '|' : String(o.delim) === 'space' ? /\s+/ : String(o.delim) === 'tab' ? '\t' : ','; const items = s.split(d as any).map((x) => (o.trim === false ? x : x.trim())).filter((x) => x !== ''); return { out: items.join(nl), note: `${plural(items.length, 'item')}.` }; },
  'list-to-comma-separated': (s, o) => { const items = lines(s).map((x) => x.trim()).filter(Boolean); const q = o.quote === 'single' ? "'" : o.quote === 'double' ? '"' : ''; const sep = o.sep === 'semicolon' ? '; ' : o.sep === 'newline-comma' ? ',\n' : o.sep === 'pipe' ? ' | ' : o.space === false ? ',' : ', '; return items.map((x) => q + x + q).join(sep); },
  'find-and-replace': (s, o) => {
    const find = String(o.find ?? '');
    if (!find) return { out: s, note: 'Type what to find.' };
    let re: RegExp;
    try { re = new RegExp(o.regex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), `${o.ci ? 'i' : ''}${o.first ? '' : 'g'}${o.regex ? 'm' : ''}u`); } catch (e) { return { error: `That pattern isn't valid: ${(e as Error).message}` }; }
    const n = (s.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')) ?? []).length;
    const replaced = o.regex ? s.replace(re, String(o.replace ?? '')) : s.replace(re, () => String(o.replace ?? ''));
    return { out: replaced, note: n ? `Replaced ${o.first ? 1 : n} of ${plural(n, 'match')}.` : 'No matches.' };
  },
  'strip-html-tags': (s, o) => {
    let x = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n').replace(/<[^>]+>/g, '');
    x = x.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_m, d) => String.fromCodePoint(+d));
    return o.collapse === false ? x : x.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  },
  'reverse-text': (s, o) => {
    if (o.mode === 'words') return lines(s).map((l) => l.split(/(\s+)/).reverse().join('')).join(nl);
    const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? [...new (Intl as any).Segmenter().segment(s)].map((x: any) => x.segment) : [...s];
    return seg.reverse().join('');
  },
  'rot13': (s) => s.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b); }),
  'morse-code-translator': (s, o) => morse(s, String(o.mode ?? 'auto')),
  'upside-down-text': (s) => upsideDown(s),
  'fancy-text-generator': (s) => ({ list: STYLES.map(([n, f]) => [n, f(s || 'Type something')] as [string, string]) }),
  'bold-text-generator': styleList(['Bold', 'Bold sans', 'Bold italic', 'Bold gothic']),
  'italic-text-generator': styleList(['Italic', 'Sans italic', 'Bold italic']),
  'cursive-text-generator': styleList(['Cursive', 'Script']),
  'bubble-text-generator': styleList(['Bubble', 'Black bubble', 'Squares']),
  'small-caps-generator': styleList(['Small caps', 'Tiny']),
  'strikethrough-text-generator': styleList(['Strikethrough', 'Slashed', 'Underline']),
  'fancy-to-plain-text': (s) => toPlain(s),
  'slug-generator': (s, o) => { const sep = o.sep === 'underscore' ? '_' : '-'; return lines(s).map((l) => { const x = l.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, ''); const w = x.match(/[\p{L}\p{N}]+/gu) ?? []; const slug = w.join(sep); return o.lower === false ? slug : slug.toLowerCase(); }).join(nl); },
  'remove-punctuation': (s, o) => s.replace(o.keepSentence ? /[^\p{L}\p{N}\s.,!?'’-]/gu : /[\p{P}\p{S}]/gu, ''),
  'remove-invisible-characters': (s) => { const re = /[​-‏‪-‮⁠-⁤﻿­]/g; const n = (s.match(re) ?? []).length; const nbsp = (s.match(/ /g) ?? []).length; return { out: s.replace(re, '').replace(/ /g, ' '), note: `Removed ${plural(n, 'invisible character')}${nbsp ? ` and turned ${plural(nbsp, 'non-breaking space')} into normal spaces` : ''}.` }; },
  'whitespace-visualizer': (s) => { const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;'); const html = esc(s).replace(/ /g, '<span class="ws">·</span>').replace(/\t/g, '<span class="ws">→\t</span>').replace(/ /g, '<span class="ws ws-x">⍽</span>').replace(/[​-‍﻿]/g, '<span class="ws ws-x">◌</span>').replace(/\n/g, '<span class="ws">¶</span>\n'); return { html: `<style>.ws{color:var(--ink-3);opacity:.7}.ws-x{color:var(--err);opacity:1}</style><pre>${html}</pre>` }; },
  'text-repeater': (s, o) => { const n = Math.min(10000, Math.max(1, Math.floor(Number(o.times) || 1))); const sep = o.sep === 'space' ? ' ' : o.sep === 'none' ? '' : o.sep === 'comma' ? ', ' : nl; return Array.from({ length: n }, (_, i) => (o.numbered ? `${i + 1}. ` : '') + s).join(sep); },
  'text-to-binary': (s, o) => {
    const isBin = o.mode === 'decode' || (o.mode !== 'encode' && /^[01\s]+$/.test(s.trim()) && s.trim() !== '');
    if (isBin) { const bytes = s.trim().split(/\s+/).map((b) => parseInt(b, 2)); try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)); } catch { return { error: 'Those bits are not valid UTF-8 text. Use groups of 8 bits separated by spaces.' }; } }
    return [...new TextEncoder().encode(s)].map((b) => b.toString(2).padStart(8, '0')).join(' ');
  },
  'smart-quotes': (s, o) => (o.mode === 'straight' ? s.replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...') : s.replace(/(^|[\s([{-])'/g, '$1‘').replace(/'/g, '’').replace(/(^|[\s([{-])"/g, '$1“').replace(/"/g, '”').replace(/\.\.\./g, '…').replace(/ -- /g, ' – ')),

  'character-counter': (s) => { const x = stats(s); return { rows: [['Characters', x.chars.toLocaleString('en-IN')], ['Characters without spaces', x.noSpace.toLocaleString('en-IN')], ['Words', x.words.toLocaleString('en-IN')], ['Sentences', String(x.sentences)], ['Paragraphs', String(x.paras)], ['Lines', String(x.lines)], ['Bytes (UTF-8)', x.bytes.toLocaleString('en-IN')]] }; },
  'line-counter': (s) => { const ls = s ? lines(s) : []; const nonEmpty = ls.filter((l) => l.trim()).length; const longest = ls.reduce((m, l) => Math.max(m, [...l].length), 0); return { rows: [['Lines', String(ls.length)], ['Non-empty lines', String(nonEmpty)], ['Empty lines', String(ls.length - nonEmpty)], ['Longest line', `${longest} characters`], ['Unique lines', String(new Set(ls.filter((l) => l.trim())).size)]] }; },
  'sentence-counter': (s) => { const x = stats(s); return { rows: [['Sentences', String(x.sentences)], ['Words', String(x.words)], ['Average words per sentence', x.sentences ? (x.words / x.sentences).toFixed(1) : '0'], ['Paragraphs', String(x.paras)]] }; },
  'reading-time-calculator': (s, o) => { const x = stats(s); const wpm = Number(o.wpm) || 230; return { rows: [['Reading time', mins(x.words / wpm)], ['Speaking time (130 wpm)', mins(x.words / 130)], ['Words', x.words.toLocaleString('en-IN')], ['Characters', x.chars.toLocaleString('en-IN')]] }; },
  'word-frequency-counter': (s, o) => {
    const stop = new Set('a an the and or but of to in on at for with is are was were be been it this that as by from i you he she we they not'.split(' '));
    const counts = new Map<string, number>();
    for (const w0 of stats(s).w) { const w = w0.toLocaleLowerCase(); if ((o.stop && stop.has(w)) || w.length < (Number(o.min) || 1)) continue; counts.set(w, (counts.get(w) ?? 0) + 1); }
    const total = [...counts.values()].reduce((t, n) => t + n, 0) || 1;
    return { rows: [...counts].sort((x, y) => y[1] - x[1]).slice(0, 50).map(([w, n]) => [w, `${n} (${((n / total) * 100).toFixed(1)}%)`]) };
  },

  'extract-emails': extract('email'),
  'extract-urls': extract('url'),
  'extract-phone-numbers': extract('phone'),
  'extract-numbers': extract('number'),
  'extract-hashtags': extract('hashtag'),
  'extract-mentions': extract('mention'),

  /* Social */
  'instagram-caption-formatter': (s, o) => {
    // Instagram drops empty lines and trailing spaces; an invisible Braille blank keeps the spacing.
    let body = s.replace(/[ \t]+$/gm, '');
    const tags = o.moveTags ? body.match(/#[\p{L}\p{N}_]+/gu) ?? [] : [];
    if (o.moveTags) body = body.replace(/\s*#[\p{L}\p{N}_]+/gu, '').trim();
    body = body.replace(/\n(?=\n)/g, '\n⠀');
    return tags.length ? `${body}\n⠀\n⠀\n${[...new Set(tags)].join(' ')}` : body;
  },
  'hashtag-generator': (s, o) => {
    const ws = s.split(/[,\n#]+/).map((x) => x.trim()).filter(Boolean);
    const tag = (x: string) => { const parts = x.match(/[\p{L}\p{N}]+/gu) ?? []; return '#' + (o.style === 'lower' ? parts.join('').toLowerCase() : o.style === 'camel' ? parts.map((p, i) => (i ? cap(p) : p.toLowerCase())).join('') : parts.map(cap).join('')); };
    const tags = [...new Set(ws.map(tag).filter((t) => t.length > 1))].slice(0, Number(o.limit) || 30);
    return { out: tags.join(o.sep === 'newline' ? nl : ' '), note: `${tags.length} hashtags (Instagram allows up to 30).` };
  },
  'tweet-thread-splitter': (s, o) => {
    const limit = Math.max(50, Number(o.limit) || 280);
    const reserve = o.numbering ? 8 : 0;
    const parts: string[] = []; let cur = '';
    for (const w of s.replace(/\s+/g, ' ').trim().split(' ')) {
      if ((cur ? cur.length + 1 : 0) + w.length > limit - reserve && cur) { parts.push(cur); cur = w; }
      else cur = cur ? `${cur} ${w}` : w;
    }
    if (cur) parts.push(cur);
    return { list: parts.map((p, i) => [`Post ${i + 1} · ${p.length + (o.numbering ? ` ${i + 1}/${parts.length}`.length : 0)} chars`, o.numbering ? `${p} ${i + 1}/${parts.length}` : p] as [string, string]) };
  },
  'social-media-character-counter': (s) => {
    const n = [...s].length;
    const L: [string, number][] = [['X (Twitter) post', 280], ['Instagram caption', 2200], ['Instagram bio', 150], ['LinkedIn post', 3000], ['LinkedIn headline', 220], ['YouTube title', 100], ['YouTube description', 5000], ['Facebook post', 63206], ['Google title (SEO)', 60], ['Meta description (SEO)', 160], ['SMS (1 message)', 160], ['WhatsApp status', 700]];
    return { rows: [['Characters', String(n)], ...L.map(([k, max]) => [k, n <= max ? `✓ ${max - n} left of ${max}` : `✗ ${n - max} over ${max}`] as [string, string])] };
  },
  'text-redactor': (s, o) => {
    let x = s, n = 0;
    const hide = (re: RegExp) => { x = x.replace(re, (m) => { n++; return o.style === 'label' ? '[REDACTED]' : '█'.repeat(Math.min(m.length, 12)); }); };
    if (o.emails) hide(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g);
    if (o.cards) hide(/\b(?:\d[ -]?){13,19}\b/g);
    if (o.aadhaar) hide(/\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g);
    if (o.pan) hide(/\b[A-Z]{5}\d{4}[A-Z]\b/g);
    if (o.phones) hide(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b|\+\d{1,3}[\s-]?\d{6,12}\b/g);
    for (const w of String(o.words ?? '').split(/[,\n]/).map((v) => v.trim()).filter(Boolean)) hide(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'));
    return { out: x, note: `Redacted ${plural(n, 'item')}.` };
  },
};
/* ---------- Merged tools: one page each, the old single-purpose functions stay as building blocks ---------- */
const str = (r: any): string => (typeof r === 'string' ? r : r?.out ?? '');
T['text-cleaner'] = (s, o) => {
  let x = s;
  const done: string[] = [];
  const step = (on: unknown, label: string, f: (t: string) => string) => { if (!on) return; const y = f(x); if (y !== x) done.push(label); x = y; };
  step(o.invisible !== false, 'invisible characters', (t) => str(T['remove-invisible-characters'](t, {})));
  step(o.quotes && o.quotes !== 'keep', o.quotes === 'curly' ? 'curly quotes' : 'straight quotes', (t) => str(T['smart-quotes'](t, { mode: String(o.quotes) })));
  step(o.join && o.join !== 'keep', 'line breaks', (t) => str(T['remove-line-breaks'](t, { mode: String(o.join) })));
  step(o.spaces !== false, 'extra spaces', (t) => str(T['remove-extra-spaces'](t, { trim: true, tabs: true })));
  step(o.empty !== false && o.join !== 'paragraphs', 'empty lines', (t) => str(T['remove-empty-lines'](t, { whitespace: true })));
  step(o.punct, 'punctuation', (t) => str(T['remove-punctuation'](t, { keepSentence: o.punct === 'symbols' })));
  return { out: x, note: done.length ? `Fixed: ${done.join(', ')}.` : 'Nothing to clean.' };
};
const sortLines = T['sort-lines'];
T['sort-lines'] = (s, o) => (o.order === 'reverse' ? T['reverse-lines'](s, o) : o.order === 'shuffle' ? T['shuffle-lines'](s, o) : sortLines(s, o));
const joinList = T['list-to-comma-separated'];
T['list-to-comma-separated'] = (s, o) => (o.dir === 'split' ? T['comma-separated-to-list'](s, o) : joinList(s, o));
export default T;
