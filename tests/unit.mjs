// Unit tests for pure finance/format functions. Run: node tests/unit.mjs (Node 22.18+ strips TS types natively).
import { emi, sip, fd, ppf, gst, incomeTax, breakEvenDeductions, hraExemption, attendance, salaryBreakup, prepayment, lumpsum, cagr, swp, rd, gratuity, epf, ssy, outstanding, aprWithFees, balanceTransfer, eligibility, nps, npsExitRule, retirement, corpusNeeded, compoundInterest, simpleInterest, inflation, discount } from '../src/lib/finance.ts';
import { numberToWords, indianGrouping, rupeesShort } from '../src/lib/format.ts';
import { COUNTRIES, foreignTax, livingCosts, equivalentIndianCtc, INDIA_CITIES } from '../src/lib/abroad.ts';

let fails = 0;
const eq = (name, got, want, tol = 1) => {
  const ok = typeof want === 'number' ? Math.abs(got - want) <= tol : got === want;
  console.log(`${ok ? '✓' : '✗'} ${name}: ${got}${ok ? '' : ` (expected ${want})`}`);
  if (!ok) fails++;
};
const base = { salary: 0, otherIncome: 0, age: 'below60', d80c: 0, d80d: 0, dNps: 0, dHomeLoan: 0, dHra: 0, dOther: 0, profTax: 0, employerNps: 0 };

eq('EMI 10L @8.5% 20y', Math.round(emi(1000000, 8.5, 240)), 8678);
eq('EMI 0% rate', emi(120000, 0, 12), 10000);
eq('SIP 10k @12% 10y', Math.round(sip(10000, 12, 10).value), 2323391, 2);
eq('SIP invested', sip(10000, 12, 10).invested, 1200000);
eq('SIP step-up 10% invested yr2', sip(10000, 12, 2, 10).invested, 120000 + 132000);
eq('Lump sum 1L @12% 10y', Math.round(sip(0, 12, 10, 0, 100000).value), 310585, 2);
eq('FD 1L @7% 3y quarterly', Math.round(fd(100000, 7, 36, 4).maturity), 123144, 2);
eq('PPF 1.5L @7.1% 15y', Math.round(ppf(150000, 7.1, 15).maturity), 4068209, 5);
eq('GST add 18% on 1000', gst(1000, 18, 'add').total, 1180);
eq('GST remove 18% from 1180', gst(1180, 18, 'remove').base, 1000, 0.001);

// Income tax FY 2026-27
eq('New: salary 12.75L -> 0', incomeTax({ ...base, salary: 1275000 }, 'new').total, 0);
eq('New: salary 13L (marginal relief) -> 26,000', incomeTax({ ...base, salary: 1300000 }, 'new').total, 26000);
eq('New: salary 20L -> 1,92,400', incomeTax({ ...base, salary: 2000000 }, 'new').total, 192400);
eq('New: other income 12L (no std ded) -> 0', incomeTax({ ...base, otherIncome: 1200000 }, 'new').total, 0);
eq('Old: salary 10L, 80C 1.5L -> 75,400', incomeTax({ ...base, salary: 1000000, d80c: 150000 }, 'old').total, 75400);
eq('Old: salary 5.5L -> 0 (87A)', incomeTax({ ...base, salary: 550000 }, 'old').total, 0);
eq('Old senior: 7L salary -> 41,600', incomeTax({ ...base, salary: 700000, age: '60to80' }, 'old').total, 41600);
const sc = incomeTax({ ...base, salary: 6000000 }, 'new');
// taxable 59,25,000: slab tax = 3,00,000 (to 24L) + 30% of 35.25L = 10,57,500 -> 13,57,500; surcharge 10% = 1,35,750; cess 4%
eq('New: 60L surcharge', sc.total, Math.round((1357500 + 135750) * 1.04 / 10) * 10);
const mr = incomeTax({ ...base, otherIncome: 5010000 }, 'new');
// just above 50L: surcharge relief limits extra tax to the extra income (10,000)
const at50 = incomeTax({ ...base, otherIncome: 5000000 }, 'new');
eq('Surcharge marginal relief (<= +10,400 incl cess)', mr.total - at50.total <= 10400 + 10 ? 1 : 0, 1);
eq('Break-even deductions >= 0', breakEvenDeductions({ ...base, salary: 1500000, d80c: 150000 }) > 0 ? 1 : 0, 1);
eq('HRA exemption metro', hraExemption(600000, 240000, 240000, true), 180000);
const at = attendance(30, 50, 75);
eq('Attendance 30/50 need for 75%', at.need, 30);
eq('Attendance 40/50 can skip at 75%', attendance(40, 50, 75).skip, 3);

// Salary: 12L CTC, no variable, 50% basic, capped PF, gratuity in CTC, PT 2400, new regime
const sal = salaryBreakup({ ctc: 1200000, variable: 0, basicPct: 50, hraPct: 50, pfMode: 'capped', gratuityInCtc: true, profTax: 2400, regime: 'new', rentPaid: 0, metro: true, otherDeductions80c: 0, d80d: 0 });
eq('Salary employer PF capped (21,600)', sal.employerPf, 21600);
eq('Salary gratuity 4.81% of basic', Math.round(sal.gratuity), 28860);
eq('Salary gross = CTC - PF - gratuity', Math.round(sal.gross), 1149540);
eq('Salary tax 0 (under 12.75L)', sal.tax, 0);
eq('Salary in-hand monthly', Math.round(sal.inHandMonthly), Math.round((1149540 - 21600 - 2400) / 12));
// Prepayment: 50L @8.5% 20y, 5L lump in month 12, reduce tenure
const pre = prepayment({ principal: 5000000, ratePct: 8.5, months: 240, lump: 500000, lumpMonth: 12, monthlyExtra: 0, yearlyExtra: 0, mode: 'tenure' });
eq('Prepay saves interest (> 0)', pre.saved > 1000000 ? 1 : 0, 1);
eq('Prepay shortens tenure', pre.monthsSaved > 30 ? 1 : 0, 1);
const none = prepayment({ principal: 5000000, ratePct: 8.5, months: 240, lump: 0, lumpMonth: 1, monthlyExtra: 0, yearlyExtra: 0, mode: 'tenure' });
eq('No prepayment = baseline interest', Math.round(none.interest), Math.round(none.baseInterest), 5);

eq('Lumpsum 1L @12% 10y', Math.round(lumpsum(100000, 12, 10).value), 310585, 2);
eq('CAGR 1L -> 2L in 6y', +cagr(100000, 200000, 6).toFixed(2), 12.25, 0.01);
eq('SWP 10L, 10k/m @8% 10y keeps corpus', swp(1000000, 10000, 8, 10).depletedAt, 0);
eq('SWP depletes when withdrawal too high', swp(1000000, 20000, 8, 10).depletedAt > 0 ? 1 : 0, 1);
eq('RD 5k x 12m @7% (bank formula)', Math.round(rd(5000, 7, 12).maturity), 62335, 40);
eq('Gratuity 50k x 10y 7m (=11y)', Math.round(gratuity(50000, 10, 7).amount), Math.round(50000 * 15 * 11 / 26));

const e1 = epf({ basic: 30000, age: 30, retireAge: 31, balance: 0, ratePct: 8.25, hikePct: 0 });
eq('EPF 1 year contributions (30k basic)', Math.round(e1.invested), Math.round(12 * (3600 + 3600 - 1249.5)));
eq('SSY 1.5L x 15y @8.2% maturity ~ 69-70L', ssy(150000, 8.2, 2).maturity > 6800000 && ssy(150000, 8.2, 2).maturity < 7200000 ? 1 : 0, 1);

eq('Outstanding after full tenure = 0', Math.round(outstanding(1000000, 8.5, 240, 240)), 0, 2);
eq('Outstanding after 0 = principal', Math.round(outstanding(1000000, 8.5, 240, 0)), 1000000);
eq('APR without fees = rate', +aprWithFees(500000, 12, 36, 0).toFixed(2), 12, 0.01);
eq('APR with 2% fee > rate', aprWithFees(500000, 12, 36, 10000) > 13.2 ? 1 : 0, 1);
const bt = balanceTransfer({ outstanding: 4000000, months: 180, oldRate: 9.5, newRate: 8.5, fees: 20000 });
eq('Balance transfer saves money', bt.saved > 200000 ? 1 : 0, 1);
eq('Eligibility: 1L income, 50% FOIR, 0 EMIs -> max EMI 50k', eligibility({ netMonthly: 100000, existingEmis: 0, foirPct: 50, ratePct: 8.5, months: 240 }).maxEmi, 50000);
eq('Eligibility loan for 50k EMI @8.5% 20y', Math.round(eligibility({ netMonthly: 100000, existingEmis: 0, foirPct: 50, ratePct: 8.5, months: 240 }).loan / 1000), Math.round(5761000 / 1000), 15);

// Abroad tax models (2026 estimates)
const C = (id) => COUNTRIES.find((c) => c.id === id);
const ft = (id, g, o = {}) => foreignTax(C(id), C(id).cities[0], g, { married: false, kids: 0, ruling: false, ...o });
eq('UK £60k net', Math.round(ft('uk', 60000).net), 45357, 2);
eq('SG S$120k tax', Math.round(ft('singapore', 120000).total), 7950, 1);
eq('AU A$120k tax+medicare', Math.round(ft('australia', 120000).total), 28920, 1);
eq('US $150k single federal (2026 brackets)', Math.round(ft('usa', 150000).parts['Federal income tax']), 24734, 2);
const de60 = ft('germany', 60000).net;
eq('DE €60k net in 36.5k-38k', de60 > 36500 && de60 < 38000 ? 1 : 0, 1);
eq('UAE zero tax', ft('uae', 300000).total, 0);
eq('Tax override %', ft('usa', 100000, { overridePct: 30 }).total, 30000);
const lc = livingCosts(C('uk').cities[0].costs, { spouse: false, kids: 0, paidSchool: false, lifestyle: 'moderate' });
eq('London single moderate costs', Math.round(lc.total), 2000 + 450 + 190 + 300 + 86 + 300);
const eqv = equivalentIndianCtc(100000, 60000);
eq('Equivalent Indian CTC positive', eqv > 1500000 ? 1 : 0, 1);

// NPS (exit rules from the December 2025 PFRDA amendment)
const n1 = nps({ age: 30, exitAge: 60, monthly: 5000, employerMonthly: 0, stepUpPct: 0, existing: 0, returnPct: 10, annuityPct: 40, annuityRatePct: 6, sector: 'private' });
eq('NPS corpus = SIP formula', Math.round(n1.corpus), Math.round(sip(5000, 10, 30).value));
eq('NPS corpus ~1.14 Cr', Math.round(n1.corpus / 1e5), 114);
eq('NPS 40% annuity pension', Math.round(n1.monthlyPension), Math.round(n1.corpus * 0.4 * 0.06 / 12));
eq('NPS lump sum 60% all tax-free', Math.round(n1.possiblyTaxable), 0);
const n2 = nps({ ...{ age: 30, exitAge: 60, monthly: 5000, employerMonthly: 0, stepUpPct: 0, existing: 0, returnPct: 10, annuityRatePct: 6, sector: 'private' }, annuityPct: 0 });
eq('NPS private min annuity 20%', Math.round(n2.effectiveAnnuityPct), 20);
eq('NPS 80% lump: 20% possibly taxable', Math.round(n2.possiblyTaxable / n2.corpus * 100), 20);
eq('NPS govt min annuity 40%', npsExitRule(5000000, 60, 'govt').minAnnuityPct, 40);
eq('NPS <=8L full withdrawal', npsExitRule(700000, 60, 'private').maxLumpSum, 700000);
eq('NPS 8-12L lump cap 6L', npsExitRule(1000000, 60, 'private').maxLumpSum, 600000);
eq('NPS before 60 needs 80% annuity', npsExitRule(2000000, 55, 'private').minAnnuityPct, 80);
eq('NPS before 60 <=5L full', npsExitRule(400000, 55, 'private').maxLumpSum, 400000);
// Retirement planner
eq('Corpus needed flat (0% infl, 0% return) = sum', corpusNeeded(100, 10, 0, 0), 1000);
const rp = retirement({ age: 30, retireAge: 60, lifeAge: 85, monthlyExpense: 50000, inflationPct: 6, preReturnPct: 12, postReturnPct: 7, existing: 0, currentMonthly: 0, stepUpPct: 0 });
eq('Retirement expense at 60', Math.round(rp.monthlyAtRetirement), Math.round(50000 * Math.pow(1.06, 30)));
eq('Retirement corpus ~7.71 Cr', Math.round(rp.needed / 1e6), 77);
eq('SIP needed reaches corpus', Math.round(sip(rp.sipNeeded, 12, 30).value / 1e5), Math.round(rp.needed / 1e5));
eq('Plan path ends near zero at 85', rp.path[rp.path.length - 1].balance < rp.needed * 0.01 ? 1 : 0, 1);
const rp2 = retirement({ age: 30, retireAge: 60, lifeAge: 85, monthlyExpense: 50000, inflationPct: 6, preReturnPct: 12, postReturnPct: 7, existing: 0, currentMonthly: 10000, stepUpPct: 0 });
eq('Current savings shortfall positive', rp2.shortfall > 0 ? 1 : 0, 1);
eq('Lasts until is before 85', rp2.projectedLasts < 85 && rp2.projectedLasts > 60 ? 1 : 0, 1);

// Compound / simple interest, inflation, discount
eq('CI 1L @10% 5y yearly', Math.round(compoundInterest(100000, 10, 5, 1).maturity), 161051);
eq('CI 1L @8% 10y quarterly', Math.round(compoundInterest(100000, 8, 10, 4).maturity), 220804, 2);
eq('CI effective rate monthly 12%', +compoundInterest(1, 12, 1, 12).effectiveRatePct.toFixed(2), 12.68, 0.001);
eq('CI with monthly 0 top-up = invested P', compoundInterest(50000, 7, 3, 4).invested, 50000);
eq('SI 1L @8% 3y', simpleInterest(100000, 8, 3).interest, 24000);
eq('Inflation 1L @6% 10y cost', Math.round(inflation(100000, 6, 10).futureCost), 179085);
eq('Inflation worth later', Math.round(inflation(100000, 6, 10).worthLater), 55839);
eq('Discount 1000 -20% -10%', discount(1000, 20, 10).afterExtra, 720);
eq('Discount effective %', Math.round(discount(1000, 20, 10).effectivePct), 28);
eq('Discount + 18% GST', discount(1000, 20, 0, 18).final, 944);

// YouTube helpers
{
  const y = await import('../src/lib/youtube.ts');
  const id = (u) => y.parseYouTube(u)?.id ?? null;
  eq('YT watch link', id('https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=abc'), 'dQw4w9WgXcQ');
  eq('YT youtu.be + t', y.parseYouTube('youtu.be/dQw4w9WgXcQ?t=90')?.t, 90);
  eq('YT shorts', y.parseYouTube('https://youtube.com/shorts/dQw4w9WgXcQ?feature=share')?.isShort, true);
  eq('YT embed start', y.parseYouTube('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=42')?.t, 42);
  eq('YT mobile/music/live', [id('https://m.youtube.com/watch?v=dQw4w9WgXcQ'), id('https://music.youtube.com/watch?v=dQw4w9WgXcQ'), id('https://www.youtube.com/live/dQw4w9WgXcQ')].join(), 'dQw4w9WgXcQ,dQw4w9WgXcQ,dQw4w9WgXcQ');
  eq('YT bare id', id('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  eq('YT rejects other sites', id('https://vimeo.com/dQw4w9WgXcQ'), null);
  eq('YT rejects bad id', id('https://www.youtube.com/watch?v=short'), null);
  eq('Time 1m30s', y.parseTime('1m30s'), 90);
  eq('Time 1:02:03', y.parseTime('1:02:03'), 3723);
  eq('Time 1:75 invalid', Number.isNaN(y.parseTime('1:75')), true);
  eq('fmtTime 3723', y.fmtTime(3723), '1:02:03');
  eq('Embed autoplay mutes, loop adds playlist', y.embedSrc('dQw4w9WgXcQ', { autoplay: true, loop: true }), 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&loop=1&playlist=dQw4w9WgXcQ');
  eq('Embed privacy + start/end', y.embedSrc('dQw4w9WgXcQ', { privacy: true, start: 30, end: 20 }), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=30');
  eq('Chapters OK', y.checkChapters('0:00 Intro\n1:00 Middle\n2:00 End').errors.length, 0);
  eq('Chapters first not 0:00', y.checkChapters('0:05 A\n1:00 B\n2:00 C').errors[0].startsWith('The first timestamp'), true);
  eq('Chapters too short', y.checkChapters('0:00 A\n0:05 B\n1:00 C').errors.some((e) => e.includes('at least 10 seconds')), true);
  eq('Chapters too few', y.checkChapters('0:00 A\n1:00 B').errors.some((e) => e.includes('at least 3')), true);
  eq('Chapters last vs duration', y.checkChapters('0:00 A\n1:00 B\n2:00 C', 125).errors.some((e) => e.includes('last chapter')), true);
  eq('YT RPM India finance', y.ytRpm('long', 'india', 'finance').map(Math.round).join('-'), '55-220');
  eq('YT 10k/day @₹25-100 month', y.ytEarnings(10000, [25, 100]).month.join('-'), '7500-30000');
}

// Text micro tools
{
  const T = (await import('../src/micro/impl/text.ts')).default;
  const out = (r) => (typeof r === 'string' ? r : r.out);
  eq('Title case keeps small words', out(T['case-converter']('the lord of the rings', { mode: 'title' })), 'The Lord of the Rings');
  eq('camelCase from phrase', out(T['case-converter']('API response time', { mode: 'camel' })), 'apiResponseTime');
  eq('snake_case from camel', out(T['case-converter']('userAccountSettings', { mode: 'snake' })), 'user_account_settings');
  eq('Sentence case', out(T['case-converter']('HELLO THERE. HOW ARE YOU?', { mode: 'sentence' })), 'Hello there. How are you?');
  eq('Dedupe lines', out(T['remove-duplicate-lines']('a\nb\nA\na', { ci: true, trim: true })), 'a\nb');
  eq('Natural sort', out(T['sort-lines']('file10\nfile2\nfile1', { order: 'natural', ci: true })), 'file1\nfile2\nfile10');
  eq('Find & replace literal dots', out(T['find-and-replace']('a.b.c', { find: '.', replace: '-' })), 'a-b-c');
  eq('Find & replace regex groups', out(T['find-and-replace']('john@site', { find: '(\\w+)@(\\w+)', replace: '$2:$1', regex: true })), 'site:john');
  eq('Morse round trip', out(T['morse-code-translator'](out(T['morse-code-translator']('SOS help', { mode: 'auto' })), { mode: 'auto' })), 'SOS HELP');
  eq('Binary round trip', out(T['text-to-binary'](out(T['text-to-binary']('Hi ₹', { mode: 'auto' })), { mode: 'auto' })), 'Hi ₹');
  eq('Bold unicode', T['bold-text-generator']('Ab1', {}).list[0][1], '𝐀𝐛𝟏');
  // Merged tools: one page, several jobs.
  eq('Text cleaner fixes a PDF paste', out(T['text-cleaner']('Broken   line\nfrom a PDF\n\n\nNext\u200b para', { join: 'paragraphs', spaces: true, empty: true, invisible: true })), 'Broken line from a PDF\n\nNext para');
  eq('Text cleaner keeps line breaks by default', out(T['text-cleaner']('a  b\n\n\nc', { join: 'keep', spaces: true, empty: true })), 'a b\nc');
  eq('Text cleaner strips punctuation', out(T['text-cleaner']('Hi, there!', { punct: 'all', spaces: false, empty: false, invisible: false })), 'Hi there');
  eq('Sort lines can reverse', out(T['sort-lines']('a\nb\nc', { order: 'reverse' })), 'c\nb\na');
  eq('List tool splits too', out(T['list-to-comma-separated']('a, b,c', { dir: 'split', delim: 'comma', trim: true })), 'a\nb\nc');
  eq('List tool joins', out(T['list-to-comma-separated']('a\nb', { dir: 'join', quote: 'single', sep: 'comma', space: true })), "'a', 'b'");
  eq('Fancy back to plain', out(T['fancy-to-plain-text']('𝐇𝐞𝐥𝐥𝐨 ⓦⓞⓡⓛⓓ ꜱᴍᴀʟʟ', {})), 'Hello world small');
  eq('Slug', out(T['slug-generator']('Café Menu – 2027 Edition!', { lower: true })), 'cafe-menu-2027-edition');
  eq('Extract emails dedupes', out(T['extract-emails']('a@x.com, b@y.in, A@x.com', { unique: true })), 'a@x.com\nb@y.in');
  eq('List to SQL IN', out(T['list-to-comma-separated']('1\n2\n3', { quote: 'single', sep: 'comma', space: true })), "'1', '2', '3'");
  eq('Redact PAN and phone', out(T['text-redactor']('PAN ABCDE1234F call 9876543210', { pan: true, phones: true, style: 'label' })), 'PAN [REDACTED] call [REDACTED]');
  eq('Thread splitter respects limit', T['tweet-thread-splitter']('word '.repeat(200), { limit: 100, numbering: true }).list.every(([, v]) => v.length <= 100), true);
}

// Developer micro tools
{
  const dev = await import('../src/micro/impl/dev.ts');
  const D = dev.default;
  const out = async (r) => { const x = await r; return typeof x === 'string' ? x : x.out; };
  const te = new TextEncoder();
  eq('MD5 empty', dev.md5(te.encode('')), 'd41d8cd98f00b204e9800998ecf8427e');
  eq('MD5 fox', dev.md5(te.encode('The quick brown fox jumps over the lazy dog')), '9e107d9d372bb6826bd81d3542a419d6');
  eq('MD5 > 64 bytes', dev.md5(te.encode('a'.repeat(100))), '36a92cc94a9e0fa21f625f8bfb007adf');
  eq('SHA-256 hello', await dev.digest('SHA-256', te.encode('hello')), '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  eq('Base64 UTF-8 round trip', await out(D['base64-decode'](await out(D['base64-encode']('नमस्ते ₹ 😀', {})), {})), 'नमस्ते ₹ 😀');
  eq('Base64URL no padding decodes', await out(D['base64-decode']('SGk', {})), 'Hi');
  eq('URL decode plus', await out(D['url-decode']('a+b%20c', {})), 'a b c');
  eq('Base64 tool auto-decodes Base64', await out(D['base64-encode']('SGVsbG8gd29ybGQ=', { dir: 'auto' })), 'Hello world');
  eq('Base64 tool auto-encodes plain text', await out(D['base64-encode']('Hello world', { dir: 'auto' })), 'SGVsbG8gd29ybGQ=');
  eq('Base64 tool forced encode', await out(D['base64-encode']('SGVsbG8gd29ybGQ=', { dir: 'encode' })), 'U0dWc2JHOGdkMjl5YkdRPQ==');
  eq('URL tool auto-decodes', await out(D['url-encode']('a%20b%26c', { dir: 'auto' })), 'a b&c');
  eq('HTML tool auto-decodes entities', await out(D['html-encode']('Tom &amp; Jerry', { dir: 'auto' })), 'Tom & Jerry');
  eq('CSS formatter can minify', await out(D['css-formatter']('a { color: red; }', { minify: true })), 'a{color:red}');
  eq('HTML decode', await out(D['html-decode']('&lt;b&gt; &amp; &#8377; &rarr;', {})), '<b> & ₹ →');
  eq('Unicode escape', await out(D['unicode-escape']('₹', { mode: 'escape', style: 'js' })), '\\u20b9');
  const jwt = await out(D['jwt-generator']({ payload: '{"a":1}', secret: 's', alg: 'HS256', iat: false, expH: 0 }));
  eq('JWT round trip verifies', (await D['jwt-decoder'](jwt, { secret: 's' })).html.includes('Signature verified'), true);
  eq('JWT wrong secret fails', (await D['jwt-decoder'](jwt, { secret: 'x' })).html.includes('does not match'), true);
  const sub = dev.subnet('10.1.2.3/20');
  eq('Subnet network', sub.rows[0][1], '10.1.0.0/20');
  eq('Subnet broadcast', sub.rows[3][1], '10.1.15.255');
  eq('Subnet usable hosts', sub.big[1], '4,094');
  const runs = dev.nextCronRuns('30 9 * * 1-5', 3, new Date('2026-12-04T10:00:00'));
  eq('Cron skips weekend', runs.map((d) => `${d.getDate()} ${d.getHours()}:${d.getMinutes()}`).join(', '), '7 9:30, 8 9:30, 9 9:30');
  const c = dev.parseCurl("curl -X PUT 'https://x.io/a' -H 'A: 1' --data-raw '{\"k\":2}' -u me:pw");
  eq('cURL parse', `${c.method} ${c.url} ${c.headers.map((h) => h[0]).join(',')} ${c.data}`, 'PUT https://x.io/a A,Authorization {"k":2}');
  eq('Semver pre-release order', (await D['semver-compare']({ a: '1.0.0-alpha.10', b: '1.0.0-alpha.2' })).big[1], '1.0.0-alpha.10 is newer');
  eq('Flatten/unflatten round trip', JSON.stringify(dev.unflatten(dev.flatten({ a: { b: [1, { c: 2 }] } }))), '{"a":{"b":[1,{"c":2}]}}');
  eq('CSV quoted comma', JSON.stringify(dev.csvParse('a,b\n"x, y",2')), '[["a","b"],["x, y","2"]]');
  eq('Chmod 755', (await D['chmod-calculator']({ ur: true, uw: true, ux: true, gr: true, gx: true, or: true, ox: true })).big[1], '755');
  eq('Number base hex', (await D['number-base-converter']({ value: 'ff', from: '16' })).big[1], '255');
}

// Calculators and generators
{
  const calc = await import('../src/micro/impl/calc.ts');
  const K = calc.default;
  const big = (slug, o) => K[slug](o).big?.[1];
  const row = (slug, o, label) => K[slug](o).rows.find(([k]) => k.startsWith(label))?.[1];
  eq('Percent change 80 → 100', big('percentage-change-calculator', { a: 80, b: 100 }), '25%');
  eq('Fraction 3/4 + 2/3', big('fraction-calculator', { a: '3/4', op: '+', b: '2/3' }), '17/12');
  eq('Fraction mixed 1 1/2 × 2/3', big('fraction-calculator', { a: '1 1/2', op: '*', b: '2/3' }), '1');
  eq('Decimal to fraction', big('decimal-to-fraction', { d: '0.375' }), '3/8');
  eq('HCF of 12, 18, 30', big('gcd-lcm-calculator', { nums: '12, 18, 30' }), '6');
  eq('LCM of 12, 18, 30', row('gcd-lcm-calculator', { nums: '12, 18, 30' }, 'LCM'), '180');
  eq('97 is prime', calc.isPrime(97), true);
  eq('Prime factors of 360', row('prime-number-checker', { n: 360 }, 'Prime factorisation'), '2³ × 3² × 5');
  eq('20!', K['factorial-calculator']({ n: 20 }).rows.find(([k]) => k === 'Exact value')[1], '2432902008176640000');
  eq('2^100 exact digits', row('exponent-calculator', { base: 2, exp: 100 }, 'Digits'), '31');
  eq('Quadratic x² − 5x + 6', big('quadratic-equation-solver', { a: 1, b: -5, c: 6 }), 'x = 3, x = 2');
  eq('Simultaneous equations', big('linear-equation-solver', { a1: 2, b1: 3, c1: 13, a2: 1, b2: -1, c2: -1 }), 'x = 2, y = 3');
  eq('Roman 1947', big('roman-numeral-converter', { v: '1947' }), 'MCMXLVII');
  eq('Roman MMXXVI', big('roman-numeral-converter', { v: 'mmxxvi' }), '2026');
  eq('Invalid Roman', !!K['roman-numeral-converter']({ v: 'IIII' }).error, true);
  eq('Simplified radical √72', row('square-root-calculator', { x: 72, n: 2 }, 'Simplified'), '6√2');
  eq('Modulo of a negative', big('modulo-calculator', { a: -7, b: 3 }), '2');
  eq('Sample SD', +big('standard-deviation-calculator', { nums: '2 4 4 4 5 5 7 9', type: 'population' }), 2, 0);
  eq('Median of even count', row('average-calculator', { nums: '1 2 3 4' }, 'Median'), '2.5');
  eq('Pythagoras 3-4', big('pythagoras-calculator', { a: 3, b: 4, c: NaN }), '5');
  eq('Ratio 16:9 = 1920:x', big('ratio-calculator', { a: 16, b: 9, c: 1920 }), 'x = 1,080');
  eq('SGPA', big('sgpa-calculator', { subjects: '4 9\n4 8\n2 10' }), '8.80');
  eq('CGPA credit-weighted', big('cgpa-calculator', { sems: '8 20\n9 30' }), '8.60');
  eq('Marks needed', big('marks-needed-calculator', { current: 60, weight: 50, target: 70 }), '80%');
  eq('Hours overnight minus break', big('time-duration-calculator', { start: '22:00', end: '06:30', break: 30 }), '8 h 0 min');
  eq('Time add', big('time-calculator', { t1: '2:45', op: '+', t2: '1h 30m' }), '4 h 15 min');
  eq('Working days Dec 2026 (5-day, 25th off)', big('working-days-calculator', { start: '2026-12-01', end: '2026-12-31', holidays: '2026-12-25' }), '22');
  eq('ISO week of 2026-12-31', big('week-number-calculator', { date: '2026-12-31' }), 'Week 53, 2026');
  eq('15 Aug 1947 was a Friday', big('day-of-week-calculator', { date: '1947-08-15' }), 'was a Friday');
  eq('Leap year 1900', big('leap-year-checker', { year: 1900 }), 'is not a leap year');
  eq('Margin 600 → 900', big('profit-margin-calculator', { cost: 600, price: 900 }), '33.33%');
  eq('Break-even units', big('break-even-calculator', { fixed: 50000, price: 250, variable: 120 }), '385 units');
  eq('CTR', big('ctr-calculator', { clicks: 820, impressions: 25000 }), '3.28%');
  eq('Split bill rounds up', big('split-bill-calculator', { total: 1000, people: 3, tip: 0, round: true }), '₹334');
  eq('Unit price best value', big('unit-price-calculator', { p1: 99, q1: 200, p2: 235, q2: 500 }), 'Pack 2: ₹0.47 per unit');
  eq('Height 5 ft 7 in', big('height-converter', { feet: 5, inches: 7 }), '170.2 cm');

  const gen = await import('../src/micro/impl/gen.ts');
  const G = gen.default;
  eq('UUID v4 format', /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(gen.uuid('v4')), true);
  eq('UUID v7 starts with the time', parseInt(gen.uuid('v7').replace(/-/g, '').slice(0, 12), 16) <= Date.now() && parseInt(gen.uuid('v7').replace(/-/g, '').slice(0, 12), 16) > Date.now() - 5000, true);
  const counts = new Array(6).fill(0); for (let i = 0; i < 6000; i++) counts[gen.rand(6)]++;
  eq('rand(6) is roughly uniform', counts.every((c) => c > 850 && c < 1150), true);
  const uniq = G['random-number-generator']({ min: 1, max: 10, count: 10, unique: true, sort: true, decimals: 0, sep: 'comma' });
  eq('Unique 1–10 covers all', uniq, '1, 2, 3, 4, 5, 6, 7, 8, 9, 10');
  eq('Too many unique numbers errors', !!G['random-number-generator']({ min: 1, max: 5, count: 6, unique: true }).error, true);
  eq('Passphrase word count', G['passphrase-generator']({ words: 6, sep: 'hyphen', count: 1 }).out.split('-').length, 6, 0);
  eq('PIN avoids 1234-style', G['pin-generator']({ digits: '4', count: 100, avoid: true }).out.split('\n').every((p) => !'0123456789'.includes(p) && !/^(\d)\1+$/.test(p)), true);
  const teams = G['random-team-generator']({ names: 'a\nb\nc\nd\ne', teams: 2 }).list;
  eq('Teams are balanced', teams.map(([, v]) => v.split(', ').length).sort().join(), '2,3');
  eq('Mock data CSV rows', G['mock-data-generator']({ rows: 5, format: 'csv', id: true, name: true }).split('\n').length, 6, 0);
}

// Design and image tools
{
  const des = await import('../src/micro/impl/design.ts');
  const DS = des.default;
  eq('Parse #f63', des.toHex(des.parseColor('#f63').rgb), '#ff6633');
  eq('Parse rgb()', des.toHex(des.parseColor('rgb(37, 65, 214)').rgb), '#2541d6');
  eq('Parse hsl()', des.toHex(des.parseColor('hsl(0, 100%, 50%)').rgb), '#ff0000');
  eq('Parse name', des.toHex(des.parseColor('teal').rgb), '#008080');
  eq('Parse 8-digit alpha', des.parseColor('#00000080').a, 0.502, 0.001);
  eq('OKLCH round trip', des.toHex(des.oklchToRgb(...des.rgbToOklch([37, 65, 214]))), '#2541d6');
  eq('Contrast black/white', des.contrast([0, 0, 0], [255, 255, 255]), 21, 0.01);
  eq('Contrast #767676 on white passes AA', des.contrast([118, 118, 118], [255, 255, 255]) >= 4.5, true);
  eq('Contrast checker suggests a fix', DS['contrast-checker']({ fg: '#aaaaaa', bg: '#ffffff' }).rows.some(([k]) => k.startsWith('Closest')), true);
  const sh = des.shades([37, 65, 214]);
  eq('Shades: 11 steps light to dark', sh.length === 11 && des.luminance(des.parseColor(sh[0][1]).rgb) > des.luminance(des.parseColor(sh[10][1]).rgb), true);
  eq('px to rem', DS['px-to-rem-converter']({ value: 24, from: 'px', base: 16 }).big[1], '1.5rem');
  eq('Clamp generator', DS['css-clamp-generator']({ min: 16, max: 24, vmin: 320, vmax: 1280, base: 16 }).html.includes('clamp(1rem, 0.8333rem + 0.8333vw, 1.5rem)'), true);
  eq('Aspect ratio 1920×1080', DS['aspect-ratio-calculator']({ w: 1920, h: 1080 }).big[1], '16:9');

  const img = await import('../src/micro/impl/image.ts');
  // A tiny JPEG: SOI, APP1 Exif (Make + GPS 28°36'N 77°12'E), SOS stub, EOI.
  const buf = new ArrayBuffer(512), dv = new DataView(buf), u8 = new Uint8Array(buf);
  u8.set([0x49, 0x49, 0x2a, 0]); dv.setUint32(4, 8, true);
  let p = 8;
  const ent = (tag, type, count, val) => { dv.setUint16(p, tag, true); dv.setUint16(p + 2, type, true); dv.setUint32(p + 4, count, true); dv.setUint32(p + 8, val, true); p += 12; };
  u8.set([...'Canon\0'].map((c) => c.charCodeAt(0)), 200);
  dv.setUint16(p, 2, true); p += 2; ent(0x010f, 2, 6, 200); ent(0x8825, 4, 1, 100); dv.setUint32(p, 0, true);
  p = 100; dv.setUint16(p, 4, true); p += 2; ent(1, 2, 2, 78); ent(2, 5, 3, 300); ent(3, 2, 2, 69); ent(4, 5, 3, 330); dv.setUint32(p, 0, true);
  [[300, 28], [308, 36], [316, 0], [330, 77], [338, 12], [346, 0]].forEach(([o, v]) => { dv.setUint32(o, v, true); dv.setUint32(o + 4, 1, true); });
  const app1 = [0xff, 0xe1, (520 >> 8) & 255, 520 & 255, ...'Exif'.split('').map((c) => c.charCodeAt(0)), 0, 0, ...u8];
  const jpg = new Uint8Array([0xff, 0xd8, ...app1, 0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]);
  const ex = img.readExif(jpg);
  eq('EXIF make', ex.tags['Camera make'], 'Canon');
  eq('EXIF GPS latitude', ex.gps.lat, 28.6, 0.0001);
  eq('EXIF GPS longitude', ex.gps.lon, 77.2, 0.0001);
  const clean = img.stripMeta(jpg, 'image/jpeg');
  eq('Strip EXIF removes APP1 only', clean.bytes.length, jpg.length - app1.length, 0);
  eq('Stripped JPEG has no EXIF', img.readExif(clean.bytes), null);
  const pal = img.palette(new Uint8ClampedArray([...Array(50)].flatMap(() => [255, 0, 0, 255]).concat([...Array(50)].flatMap(() => [0, 0, 255, 255]))), 2);
  eq('Palette finds red and blue', pal.map((c) => c.rgb.join()).sort().join(' | '), '0,0,255 | 255,0,0');
}

// Files, data and audio families.
{
  const FL = await import('../src/micro/impl/files.ts');
  const d = (bytes) => FL.detect(new Uint8Array(bytes))?.ext;
  eq('Detect PDF', d([0x25, 0x50, 0x44, 0x46, 0x2d]), 'pdf');
  eq('Detect PNG', d([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'png');
  eq('Detect WebP (offset 8)', d([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]), 'webp');
  eq('Detect HEIC', d([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]), 'heic');
  eq('Detect JSON text', d([...'{"a": 1}'].map((c) => c.charCodeAt(0))), 'json');
  eq('Detect plain text', d([...'hello world\n'].map((c) => c.charCodeAt(0))), 'txt');
  eq('Unknown binary', d([0x00, 0x13, 0x37, 0x00, 0x99]), undefined);
  const F = FL.default;
  const f1 = new File(['abc'], 'a.txt'), f2 = new File(['abd'], 'b.txt');
  const h = await F['file-hash-checker']([f1], { md5: true, expect: 'sha256: ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' });
  eq('SHA-256 of "abc"', h.rows[0][1], 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad ✅');
  eq('MD5 of "abc"', h.rows[1][1], '900150983cd24fb0d6963f7d28e17f72');
  eq('Hash match note', h.note.startsWith('✅'), true);
  const cmp = await F['compare-files']([f1, f2], {});
  eq('Compare: first difference', cmp.rows.at(-1)[1], '2');
  const ty = await F['file-type-detector']([new File([new Uint8Array([0x4d, 0x5a, 0x90, 0])], 'photo.jpg')], {});
  eq('Disguised EXE named .jpg is flagged', ty.note.startsWith('⚠️'), true);
  const hx = await F['hex-viewer']([new File(['Hello, SaralKit!'], 'h.txt')], { offset: 0, length: 64 });
  eq('Hex viewer row', hx.html.includes('48 65 6c 6c 6f 2c 20 53  61 72 61 6c 4b 69 74 21  |Hello, SaralKit!|'), true);

  const DT = await import('../src/micro/impl/data.ts');
  const D = DT.default;
  const csv = 'name,cgpa\n"Sharma, Neha",8.1\nAsha,9';
  eq('CSV table parses quoted comma', DT.table(csv)[1][0], 'Sharma, Neha');
  eq('CSV round trip', DT.toCsv(DT.table(csv)), csv);
  eq('SQL type int', DT.sqlType(['1', '22', '']), 'INTEGER');
  eq('SQL type decimal', DT.sqlType(['1.5', '2']), 'DECIMAL(18,4)');
  eq('SQL type date', DT.sqlType(['2025-01-31']), 'DATE');
  const sql = D['csv-to-sql'](csv, { table: 'students', dialect: 'postgres', batch: 500 }).out;
  eq('CSV to SQL create', sql.split('\n')[0], 'CREATE TABLE "students" (');
  eq('CSV to SQL escapes + types', sql.includes(`('Sharma, Neha', 8.1)`), true);
  const md = D['csv-to-markdown-table'](csv, { align: 'auto', pretty: true });
  eq('Markdown table separator', md.split('\n')[1], '| ------------ | ---: |');
  const cl = D['csv-cleaner']('A , B\n x ,y\n\n x ,y\n', { trim: true, empty: true, dedupe: true });
  eq('CSV cleaner', cl.out, 'A,B\nx,y');
  eq('TSV to CSV quotes commas', D['tsv-to-csv']('a\tb\nx, y\tz', {}).out, 'a,b\n"x, y",z');
  eq('JSON to XML', D['json-to-xml']('{"s":{"@id":"7","n":"A&B","t":["x","y"]}}', { root: 'root', decl: false }), '<root>\n  <s id="7">\n    <n>A&amp;B</n>\n    <t>x</t>\n    <t>y</t>\n  </s>\n</root>');
  const rx = D['regex-tester']('a1 b22 c333', { pattern: '\\d+', flags: '' });
  eq('Regex tester count', rx.note.startsWith('3 matches'), true);
  eq('Regex tester bad pattern', D['regex-tester']('x', { pattern: '(' }).error.startsWith('Pattern error'), true);
  eq('JSON viewer tree', D['json-viewer']('{"a":[1,2]}', {}).html.includes('<span class="jt-p">[2]</span>'), true);

  const AU = await import('../src/micro/impl/audio.ts');
  const t = AU.tone({ freq: 1000, dur: 1, vol: 50, wave: 'sine' });
  eq('Tone length', t.ch[0].length, 44100, 0);
  eq('Tone peak ~0.5', AU.peak(t), 0.5, 0.01);
  const w = AU.wav(t);
  eq('WAV header + size', String.fromCharCode(...w.subarray(0, 4)) + String.fromCharCode(...w.subarray(8, 12)) + w.length, 'RIFFWAVE' + (44 + 88200));
  const st = AU.stretch(t, 2);
  eq('Stretch 2× halves length', st.ch[0].length, 22050, 2);
  // Same pitch: count zero crossings per second (1 kHz sine ≈ 2000/s).
  const zc = (d) => { let n = 0; for (let i = 1; i < d.length; i++) if ((d[i - 1] < 0) !== (d[i] < 0)) n++; return n; };
  eq('Stretch keeps pitch (zero crossings/s)', zc(st.ch[0].subarray(2000, 20050)) / (18050 / 44100), 2000, 60);
  eq('Tape speed 2× doubles pitch', zc(AU.resample(t.ch[0], 2).subarray(1000, 21000)) / (20000 / 44100), 4000, 80);
  const two = { rate: 8, ch: [new Float32Array([1, 1, 1, 1]), new Float32Array([0, 0, 0, 0])] };
  eq('Mono mixes channels', AU.mono(two).ch[0][0], 0.5, 0);
  eq('Reverse', [...AU.reverse({ rate: 8, ch: [new Float32Array([1, 2, 3])] }).ch[0]].join(), '3,2,1');
  const fd = AU.fade({ rate: 4, ch: [new Float32Array(8).fill(1)] }, 1, 1, 'linear');
  eq('Fade starts at 0 and ends at 0', [fd.ch[0][0], fd.ch[0][7]].join(), '0,0');
  const sil = { rate: 100, ch: [new Float32Array(300)] }; sil.ch[0].fill(0.5, 100, 200);
  eq('Trim silence keeps the loud part + pad', AU.trimSilence(sil, -45, 0.1).ch[0].length, 120, 0);
  eq('Limiter keeps peaks under 1', AU.peak(AU.limit(AU.gain(t, 4))) < 1, true);
  eq('Brown noise is deterministic per seed', AU.noise({ color: 'brown', dur: 1 }, 7).ch[0][5000], AU.noise({ color: 'brown', dur: 1 }, 7).ch[0][5000], 0);
}

// i18n completeness: every language has every UI string, category, tool page name and in-tool phrase.
{
  const fs = await import('node:fs');
  const { UI_EN } = await import('../src/i18n/ui-en.ts');
  const { LIVE_TOOLS, CATEGORIES } = await import('../src/data/tools.ts');
  const packs = {};
  for (const l of ['hi', 'bn', 'mr', 'te', 'ta']) packs[l] = (await import(`../src/i18n/lang/${l}.ts`)).default;
  const pageTools = LIVE_TOOLS.filter((t) => fs.existsSync(`src/pages/${t.slug}.astro`)).map((t) => t.slug);
  const phraseKeys = Object.keys(packs.hi.phrases);
  const pageKeys = Object.keys(packs.hi.pages);
  for (const [l, p] of Object.entries(packs)) {
    const missUi = Object.keys(UI_EN).filter((k) => !(k in p.ui));
    const missTools = pageTools.filter((s) => !p.tools[s]);
    const missCats = CATEGORIES.map((c) => c.id).filter((c) => !p.cats[c]);
    const missPhr = [...phraseKeys.filter((k) => !(k in p.phrases)), ...pageKeys.filter((k) => !(k in p.pages))];
    eq(`i18n ${l}: complete (${missUi.length + missTools.length + missCats.length + missPhr.length} missing: ${[...missUi, ...missTools, ...missCats, ...missPhr].slice(0, 6).join(', ')})`, missUi.length + missTools.length + missCats.length + missPhr.length, 0, 0);
  }
}

// Words
eq('Words 1,25,00,050 INR', numberToWords('12500050', 'indian', 'inr'), 'Rupees One Crore Twenty-Five Lakh Fifty Only');
eq('Words paise', numberToWords('101.5', 'indian', 'inr'), 'Rupees One Hundred One and Fifty Paise Only');
eq('Words international', numberToWords('1250000', 'international', 'none'), 'One Million Two Hundred Fifty Thousand');
eq('Grouping', indianGrouping('1234567.89'), '12,34,567.89');
eq('Short', rupeesShort(12500000), '₹1.25 Cr');

console.log(fails ? `\n${fails} FAILED` : '\nAll unit tests passed');
process.exit(fails ? 1 : 0);
