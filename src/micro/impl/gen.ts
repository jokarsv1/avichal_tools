/** Generators: everything random uses crypto.getRandomValues (never Math.random). */
import type { Opts, TextResult } from '../types';

type G = (o: Opts) => TextResult;
/** Unbiased random integer in [0, n). */
export function rand(n: number): number {
  if (n <= 1) return 0;
  const limit = Math.floor(0x100000000 / n) * n;
  const b = new Uint32Array(1);
  do crypto.getRandomValues(b); while (b[0] >= limit);
  return b[0] % n;
}
const pick = <T,>(a: readonly T[]) => a[rand(a.length)];
const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const count = (o: Opts, max = 1000) => Math.min(max, Math.max(1, Math.floor(Number(o.count) || 1)));
const hexs = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));

export function uuid(version: string): string {
  const b = bytes(16);
  if (version === 'v7') { const t = BigInt(Date.now()); for (let i = 0; i < 6; i++) b[i] = Number((t >> BigInt(8 * (5 - i))) & 0xffn); b[6] = (b[6] & 0x0f) | 0x70; }
  else b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = hexs(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** 512 short, common, easy-to-type English words (9 bits of entropy each). */
export const WORDS = ('able acid aged also area army away baby back ball band bank base bath bear beat been beer bell belt bend best bike bill bird blow blue boat body bold bone book boot born boss both bowl bulk burn bush busy cake calm came camp card care cart case cash cast cell chat chef chip city clay clip club coal coat code coin cold come cook cool cope copy core corn cost crew crop cube cure curl cute dark data date dawn days deal dear deck deep deer desk dial dice diet dish dock does done door dose down draw drop drum duck dust duty each earn ease east easy echo edge else epic even ever exam exit face fact fade fair fall fame farm fast fear feed feel fern file fill film find fine fire firm fish five flag flat flow folk food foot fork form fort four free frog from fuel full fund gain game gate gear gift girl give glad glow glue goal gold golf gone good grab gray grew grid grin grow gulf hair half hall hand hang hard harm have hawk head heal heap hear heat held help herb here hero hide high hike hill hint hold hole holy home hood hook hope horn host hour huge hunt idea inch into iron item jade jazz join joke jump jury just keen keep kept kick kind king kite knee knot know lake lamp land lane last late lawn lazy lead leaf lean left lens less life lift like lime line link lion list live load loan lock loft long look loop lord lose loud love luck lush made mail main make mall many mark mask mate math meal mean meat meet melt menu mild milk mind mine mint miss mode mood moon more most move much must name navy near neat neck need nest news next nice nine node noon norm nose note oath odds oils okay once only open oval oven over pace pack page paid pain pair palm park part pass past path peak pear peel pick pier pile pine pink pipe plan play plot plug plum poem poet pole pond pool poor port pose post pour pray prep pull pump pure push quiz race rack rain ramp rank rare rate read real rice rich ride ring rise risk road rock role roll roof room root rope rose ruby rule rush safe saga sage sail salt same sand save scan seal seat seed seek seen self sell send ship shoe shop shot show shut sick side sign silk sing sink site size skip slim slow snap snow soap sock soft soil sold sole song soon sort soul soup spin spot star stay stem step stir stop such suit sure swim tail take tale talk tall tank tape task taxi team tech tell tent term test text than that them then thin tide tidy tile time tiny tire toad told tone took tool tour town toys tram tree trim trip true tube tune turn twin type unit upon used user vast verb very view vine visa void vote wade wage wait wake walk wall want warm wash wave weak wear week well went west what when whip wide wife wild will wind wine wing wire wise wish with wolf wood wool word work wrap yard yarn year yell yoga your zero zinc zone zoom acorn adult agent alarm album alert alien alley alloy amber angel ankle apple apron arena arrow atlas audio aunty award bacon badge baker basil batch beach beard berry bison blade blank blaze blend bloom board bonus booth brain brave bread brick bride brief broom brush buddy bunch cabin cable camel candy canoe cargo carol cedar chain chair chalk charm chart chess chick chief child cider cigar civic claim clerk cliff climb clock cloud coach cobra cocoa comet coral couch crane crisp crowd crown cycle daisy dance delta diary diner disco ditch dizzy dough draft drama dream dress drill drive eagle earth elbow ember enjoy entry equal essay fable fairy feast fence ferry fever fiber field flame flora flute focus forge frame fresh fruit ghost giant globe glory grape grass guard guest guide habit happy harbor heart hedge honey horse hotel house ideal igloo image index ivory jelly jewel joint judge juice kayak koala label lemon level light lilac linen llama lodge lotus lucky lunar lunch magic mango maple march medal melon metal mango minor model money motor mouse movie music nacho noble novel ocean olive opera orbit otter owner paint panda panel paper party pasta patch peace pearl pedal penny piano pilot pizza place plaza plume polar pouch power press pride prism prize proof proud pulse puppy quest quiet quilt radar radio rally ranch raven razor relay rider river robin robot rocky rodeo royal rugby salad salsa sauce scale scarf scene scout shade shark sheep shelf shell shine shirt skate skill skirt slate sleep slice smile smoke snack snake solar sound space spark spice spoon sport squad stack stage stamp steam steel stone storm story stove sugar sunny swing syrup table tango taste tempo thumb tiger toast token topic torch tower track trail train treat tribe trick truck tulip tuner uncle union urban valley value vapor vault vinyl viola vital vivid vocal wagon waltz water whale wheat wheel whisk world wrist yacht yeast young zebra').split(' ');

const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Sai', 'Reyansh', 'Krishna', 'Ishaan', 'Rohan', 'Kabir', 'Aryan', 'Dev', 'Rahul', 'Vikram', 'Siddharth', 'Kunal', 'Nikhil', 'Pranav', 'Yash', 'Harsh', 'Ananya', 'Diya', 'Aadhya', 'Saanvi', 'Isha', 'Priya', 'Kavya', 'Meera', 'Riya', 'Neha', 'Pooja', 'Sneha', 'Aditi', 'Shreya', 'Tanvi', 'Nisha', 'Zara', 'Fatima', 'Ayesha', 'Simran', 'Harpreet', 'Gurpreet', 'Arnav', 'Lakshmi', 'Divya', 'Anjali', 'Karthik', 'Manoj', 'Suresh', 'Deepa'];
const LAST = ['Sharma', 'Verma', 'Gupta', 'Singh', 'Kumar', 'Patel', 'Shah', 'Mehta', 'Reddy', 'Rao', 'Nair', 'Menon', 'Iyer', 'Pillai', 'Das', 'Bose', 'Chatterjee', 'Banerjee', 'Mukherjee', 'Joshi', 'Kulkarni', 'Deshpande', 'Patil', 'Jain', 'Agarwal', 'Khan', 'Ahmed', 'Siddiqui', 'Gill', 'Sandhu', 'Choudhary', 'Yadav', 'Mishra', 'Tiwari', 'Pandey', 'Saxena', 'Kapoor', 'Malhotra', 'Bhat', 'Hegde'];
const CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Kochi', 'Indore', 'Bhopal', 'Chandigarh', 'Nagpur', 'Surat', 'Coimbatore', 'Patna', 'Guwahati', 'Bhubaneswar', 'Mysuru', 'Visakhapatnam', 'Dehradun', 'Goa', 'Noida', 'Gurugram'];
const COMPANIES = ['Tata', 'Infosys', 'Wipro', 'Zomato', 'Swiggy', 'Flipkart', 'Razorpay', 'Zerodha', 'Ola', 'Paytm', 'Freshworks', 'Byju', 'Meesho', 'CRED', 'Nykaa', 'PhonePe'];
const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function sentence() { const n = 6 + rand(10); const w = Array.from({ length: n }, () => pick(LOREM)); if (n > 9) w[4 + rand(3)] += ','; return cap(w.join(' ')) + '.'; }
function paragraph() { return Array.from({ length: 3 + rand(4) }, sentence).join(' '); }
const listOf = (s: unknown) => String(s ?? '').split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);

const G: Record<string, G> = {
  'uuid-generator': (o) => { const n = count(o); const list = Array.from({ length: n }, () => { let u = uuid(String(o.version || 'v4')); if (o.noHyphens) u = u.replace(/-/g, ''); if (o.braces) u = `{${u}}`; return o.upper ? u.toUpperCase() : u; }); return { out: list.join('\n'), note: `${n} ${String(o.version || 'v4')} UUID${n > 1 ? 's' : ''}.` }; },
  'nanoid-generator': (o) => { const alpha = ({ url: 'ModuleSymbhasOwnPr-0123456789ABCDEFGHNRVfgctiUvz_KqYTJkLxpZXIjQW', alnum: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', lower: '0123456789abcdefghijklmnopqrstuvwxyz', numbers: '0123456789', nolook: '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz' } as Record<string, string>)[String(o.alphabet || 'url')]; const size = Math.min(256, Math.max(2, Number(o.size) || 21)); return { out: Array.from({ length: count(o) }, () => Array.from({ length: size }, () => alpha[rand(alpha.length)]).join('')).join('\n'), note: `~${Math.round(size * Math.log2(alpha.length))} bits of randomness each.` }; },
  'random-string-generator': (o) => {
    let set = (o.upper ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '') + (o.lower ? 'abcdefghijklmnopqrstuvwxyz' : '') + (o.digits ? '0123456789' : '') + (o.symbols ? '!@#$%^&*()-_=+[]{};:,.<>?/~' : '') + String(o.custom ?? '');
    if (o.noAmbiguous) set = set.replace(/[Il1O0o]/g, '');
    set = [...new Set(set)].join('');
    if (!set) return { error: 'Pick at least one kind of character.' };
    const len = Math.min(4096, Math.max(1, Number(o.length) || 16));
    return { out: Array.from({ length: count(o) }, () => Array.from({ length: len }, () => set[rand(set.length)]).join('')).join('\n'), note: `${set.length} possible characters · ~${Math.round(len * Math.log2(set.length))} bits each.` };
  },
  'secret-key-generator': (o) => { const n = Math.max(8, Number(o.bits) || 256) / 8; return { out: Array.from({ length: count(o, 100) }, () => { const b = bytes(n); return o.format === 'base64' ? b64(b) : o.format === 'base64url' ? b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : hexs(b); }).join('\n'), note: `${Number(o.bits) || 256}-bit keys from your device's secure random generator.` }; },
  'pin-generator': (o) => { const len = Math.min(12, Math.max(3, Number(o.digits) || 4)); const bad = (p: string) => /^(\d)\1+$/.test(p) || '01234567890123456789'.includes(p) || '98765432109876543210'.includes(p) || (len === 4 && /^(19|20)\d\d$/.test(p)) || /^(\d\d)\1+$/.test(p); return { out: Array.from({ length: count(o, 100) }, () => { let p: string; do p = Array.from({ length: len }, () => rand(10)).join(''); while (o.avoid && bad(p)); return p; }).join('\n'), note: o.avoid ? 'Skipped easy-to-guess PINs like 1234, 0000, 1212 and years.' : '' }; },
  'passphrase-generator': (o) => { const n = Math.min(12, Math.max(3, Number(o.words) || 5)); const sep = ({ hyphen: '-', space: ' ', dot: '.', none: '', underscore: '_' } as Record<string, string>)[String(o.sep || 'hyphen')]; return { out: Array.from({ length: count(o, 50) }, () => { const w = Array.from({ length: n }, () => pick(WORDS)).map((x) => (o.capitalize ? cap(x) : x)); if (o.number) w[rand(w.length)] += rand(100); return w.join(sep); }).join('\n'), note: `About ${Math.round(n * Math.log2(WORDS.length) + (o.number ? 6.6 : 0))} bits of entropy: ${n >= 5 ? 'strong' : 'okay'} for a password you need to remember.` }; },
  'random-number-generator': (o) => {
    const min = Number(o.min), max = Number(o.max), n = count(o, 10000), dp = Math.min(6, Math.max(0, Number(o.decimals) || 0));
    if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) return { error: 'Set a minimum that is smaller than the maximum.' };
    let nums: number[];
    if (dp === 0) {
      const lo = Math.ceil(min), span = Math.floor(max) - lo + 1;
      if (o.unique && n > span) return { error: `Only ${span} different whole numbers exist between ${min} and ${max}.` };
      if (o.unique) { const pool = new Set<number>(); while (pool.size < n) pool.add(lo + rand(span)); nums = [...pool]; } else nums = Array.from({ length: n }, () => lo + rand(span));
    } else nums = Array.from({ length: n }, () => +(min + (rand(1e9) / 1e9) * (max - min)).toFixed(dp));
    if (o.sort) nums.sort((a, b) => a - b);
    return n === 1 ? { out: String(nums[0]), html: `<div class="big-number" style="font-size:3.5rem">${nums[0]}</div>` } : nums.join(o.sep === 'comma' ? ', ' : '\n');
  },
  'coin-flip': (o) => { const n = count(o, 10000); const r = Array.from({ length: n }, () => (rand(2) ? 'Heads' : 'Tails')); const h = r.filter((x) => x === 'Heads').length; return { html: `<div class="big-number" style="font-size:3rem">${n === 1 ? (r[0] === 'Heads' ? '🪙 Heads' : '🪙 Tails') : `${h} heads · ${n - h} tails`}</div>${n > 1 && n <= 200 ? `<p class="hint">${r.join(', ')}</p>` : ''}` }; },
  'dice-roller': (o) => { const dice = Math.min(100, Math.max(1, Number(o.dice) || 2)), sides = Math.min(1000, Math.max(2, Number(o.sides) || 6)); const r = Array.from({ length: dice }, () => 1 + rand(sides)); const faces = '⚀⚁⚂⚃⚄⚅'; return { html: `<div class="big-number" style="font-size:3rem">${sides === 6 && dice <= 10 ? r.map((x) => faces[x - 1]).join(' ') : r.join(' + ')}</div><p><b>Total: ${r.reduce((a, b) => a + b, 0)}</b>${dice > 1 ? ` · rolled ${dice}d${sides}` : ''}</p>` }; },
  'random-name-picker': (o) => { const names = listOf(o.names); if (!names.length) return { error: 'Add some names, one per line.' }; const k = Math.min(names.length, Math.max(1, Number(o.pick) || 1)); const winners = shuffle([...names]).slice(0, k); return { html: `<div class="big-number" style="font-size:${k === 1 ? '3rem' : '1.6rem'}">🎉 ${winners.map((w) => w.replace(/</g, '&lt;')).join(', ')}</div><p class="hint">Picked ${k} of ${names.length}.</p>` }; },
  'random-team-generator': (o) => { const names = shuffle(listOf(o.names)); const t = Math.min(names.length || 1, Math.max(2, Number(o.teams) || 2)); if (names.length < 2) return { error: 'Add at least two names, one per line.' }; const teams: string[][] = Array.from({ length: t }, () => []); names.forEach((n, i) => teams[i % t].push(n)); return { list: teams.map((m, i) => [`Team ${i + 1} (${m.length})`, m.join(', ')] as [string, string]) }; },
  'random-color-generator': (o) => { const n = count(o, 60); const cols = Array.from({ length: n }, () => { const h = rand(360), s = 45 + rand(45), l = 35 + rand(40); const rgb = hslToRgb(h, s, l); const hex = '#' + rgb.map((x) => x.toString(16).padStart(2, '0')).join(''); return { h, s, l, rgb, hex }; }); const fmt = (c: (typeof cols)[0]) => (o.format === 'rgb' ? `rgb(${c.rgb.join(', ')})` : o.format === 'hsl' ? `hsl(${c.h} ${c.s}% ${c.l}%)` : c.hex); return { html: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px">${cols.map((c) => `<button type="button" onclick="navigator.clipboard.writeText('${fmt(c)}')" title="Copy" style="height:90px;border-radius:12px;border:1.5px solid var(--line);background:${c.hex};color:${c.l > 60 ? '#15204b' : '#fff'};font:600 .85rem var(--mono);cursor:pointer">${fmt(c)}</button>`).join('')}</div><p class="hint">Tap a colour to copy it.</p>` }; },
  'lorem-ipsum-generator': (o) => { const n = Math.min(100, Math.max(1, Number(o.count) || 3)); let text = o.unit === 'words' ? Array.from({ length: n }, () => pick(LOREM)).join(' ') : o.unit === 'sentences' ? Array.from({ length: n }, sentence).join(' ') : Array.from({ length: n }, paragraph).join('\n\n'); if (o.classic !== false) text = 'Lorem ipsum dolor sit amet, ' + text.charAt(0).toLowerCase() + text.slice(1); if (o.html) text = o.unit === 'paragraphs' ? text.split('\n\n').map((p) => `<p>${p}</p>`).join('\n') : `<p>${text}</p>`; return text; },
  'mock-data-generator': (o) => {
    const n = Math.min(1000, Math.max(1, Number(o.rows) || 10));
    const fields = ['id', 'name', 'email', 'phone', 'city', 'company', 'age', 'date', 'uuid', 'amount'].filter((f) => o[f]);
    if (!fields.length) return { error: 'Pick at least one field.' };
    const rows = Array.from({ length: n }, (_, i) => {
      const f = pick(FIRST), l = pick(LAST);
      const all: Record<string, any> = { id: i + 1, name: `${f} ${l}`, email: `${f}.${l}${rand(100)}@example.com`.toLowerCase(), phone: `+91 ${pick(['9', '8', '7', '6'])}${String(rand(1e9)).padStart(9, '0')}`, city: pick(CITIES), company: pick(COMPANIES), age: 18 + rand(45), date: new Date(Date.UTC(2020 + rand(7), rand(12), 1 + rand(28))).toISOString().slice(0, 10), uuid: uuid('v4'), amount: +(rand(1000000) / 100).toFixed(2) };
      return Object.fromEntries(fields.map((k) => [k, all[k]]));
    });
    if (o.format === 'csv') return [fields.join(','), ...rows.map((r) => fields.map((k) => (/[,"]/.test(String(r[k])) ? `"${String(r[k]).replace(/"/g, '""')}"` : r[k])).join(','))].join('\n');
    if (o.format === 'sql') return rows.map((r) => `INSERT INTO users (${fields.join(', ')}) VALUES (${fields.map((k) => (typeof r[k] === 'number' ? r[k] : `'${String(r[k]).replace(/'/g, "''")}'`)).join(', ')});`).join('\n');
    return JSON.stringify(rows, null, 2);
  },
};
export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
export default G;
