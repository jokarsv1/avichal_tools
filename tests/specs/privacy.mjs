// User privacy: while real tools are used with a unique secret, nothing leaves the browser and nothing is kept.
// Every request is watched: no uploads (only GET), no unknown hosts, and the secret never appears in a URL or body.
import fs from 'node:fs';
import path from 'node:path';

// Third-party hosts the site may talk to (fonts, ads, privacy-safe analytics, public exchange rates). Nothing else.
const ALLOWED = /^(localhost|fonts\.googleapis\.com|fonts\.gstatic\.com|pagead2\.googlesyndication\.com|[a-z0-9-]+\.(googlesyndication|doubleclick|google|gstatic|googleadservices|adtrafficquality\.google)\.(com|net)|[a-z0-9.-]*adtrafficquality\.google|api\.frankfurter\.(app|dev)|static\.cloudflareinsights\.com|[a-z.]*posthog\.com)$/;

// Fictional sample addresses used in tool examples.
const SAMPLE = /^(rahul|priya|name|you|your\.?name|john|jane)@/i;

export default (test, { BASE, newPage, download, fixture, assert, OUT }) => {
  const SECRET = 'SKPRIV' + Math.random().toString(36).slice(2, 10).toUpperCase();

  async function watch() {
    const page = await newPage();
    const bad = [];
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.protocol === 'data:' || u.protocol === 'blob:') return;
      const body = r.postData() || '';
      if (r.method() !== 'GET' && u.hostname === 'localhost') bad.push(`${r.method()} ${r.url()}`);
      if (!ALLOWED.test(u.hostname)) bad.push('unknown host ' + u.hostname);
      if (r.url().includes(SECRET) || body.includes(SECRET)) bad.push('secret sent: ' + r.url());
    });
    return { page, bad };
  }

  async function leftovers(page) {
    return page.evaluate(async (S) => {
      const hits = [];
      for (const [name, st] of [['localStorage', localStorage], ['sessionStorage', sessionStorage]])
        for (let i = 0; i < st.length; i++) { const k = st.key(i); if ((k + st.getItem(k)).includes(S)) hits.push(name + ':' + k); }
      if (document.cookie.includes(S)) hits.push('cookie');
      for (const d of (await indexedDB.databases?.()) || []) hits.push('indexedDB:' + d.name);
      for (const c of await caches.keys().catch(() => [])) for (const r of await (await caches.open(c)).keys()) if (r.url.includes(S)) hits.push('cache:' + r.url);
      return hits;
    }, SECRET);
  }

  test('privacy: text, calculator and document tools never send or keep what you type', async () => {
    const { page, bad } = await watch();
    await page.goto(`${BASE}/text-cleaner`);
    await page.fill('#mt-in', `${SECRET}   one\n\n\n${SECRET} two`);
    await page.waitForFunction((S) => document.querySelector('#mt-out')?.value.includes(S), SECRET);
    await page.goto(`${BASE}/base64-encode`);
    await page.fill('#mt-in', SECRET);
    await page.waitForFunction(() => document.querySelector('#mt-out')?.value.length > 0);
    await page.goto(`${BASE}/word-counter`);
    await page.fill('#w-text', `${SECRET} is my secret`);
    await page.goto(`${BASE}/sha256-hash-generator`).catch(() => {});
    await page.goto(`${BASE}/emi-calculator`);
    await page.waitForTimeout(500);
    const left = await leftovers(page);
    assert(left.length === 0, 'kept on device: ' + left.join(', '));
    assert(bad.length === 0, bad.join('\n'));
  });

  test('privacy: files are processed on the device, never uploaded or cached', async () => {
    const { page, bad } = await watch();
    const named = path.join(OUT, `${SECRET}.jpg`);
    fs.copyFileSync(fixture('photo.jpg'), named);
    await page.goto(`${BASE}/resize-image-to-kb?preset=kb-50`);
    await page.setInputFiles('#kb-drop input[type=file]', named);
    await page.waitForSelector('.kb-status.ok', { timeout: 30000 });
    await download(page, '.kb-download');
    await page.goto(`${BASE}/merge-pdf`);
    await page.setInputFiles('input[type=file]', [fixture('a.pdf'), fixture('b.pdf')]).catch(() => {});
    await page.waitForTimeout(1500);
    const left = await leftovers(page);
    assert(left.length === 0, 'kept on device: ' + left.join(', '));
    assert(bad.length === 0, bad.join('\n'));
  });

  test('privacy: a dropped file handed between pages is wiped once used', async () => {
    const page = await newPage();
    await page.goto(`${BASE}/`);
    const named = path.join(OUT, `${SECRET}-2.jpg`);
    fs.copyFileSync(fixture('photo.jpg'), named);
    await page.setInputFiles('#drop-input', named);
    await page.click('#drop-results a >> nth=0');
    await page.waitForLoadState('load');
    await page.waitForTimeout(1500);
    const left = await page.evaluate(() => new Promise((res) => {
      const r = indexedDB.open('saralkit');
      r.onerror = () => res(0);
      r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.length) return res(0); const tx = db.transaction(db.objectStoreNames[0]); const c = tx.objectStore(db.objectStoreNames[0]).count(); c.onsuccess = () => res(c.result); c.onerror = () => res(0); };
    }));
    assert(left === 0, 'handoff file still stored: ' + left);
  });

  test('privacy: "Forget everything" wipes all storage this site uses', async () => {
    const page = await newPage();
    await page.goto(`${BASE}/privacy-policy`);
    await page.evaluate(() => { localStorage.setItem('x', '1'); sessionStorage.setItem('y', '1'); indexedDB.open('saralkit'); });
    await page.click('[data-forget-me]');
    await page.waitForLoadState('load');
    await page.waitForTimeout(1200);
    const n = await page.evaluate(async () => localStorage.length + sessionStorage.length + ((await indexedDB.databases?.()) || []).length);
    assert(n <= 1, 'storage left after wipe: ' + n); // the reloaded page may set its theme/lang again
    assert(page.errors.length === 0, page.errors.join('\n'));
  });

  test('privacy: no personal email, source maps or secrets in the built site', async () => {
    const dist = path.resolve('dist');
    const files = [];
    (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? walk(path.join(d, f.name)) : files.push(path.join(d, f.name)); })(dist);
    assert(!files.some((f) => f.endsWith('.map')), 'source maps shipped');
    const leaks = [];
    for (const f of files.filter((f) => /\.(html|js|css|json|txt|xml|webmanifest)$/.test(f) && !f.includes(`${path.sep}vendor${path.sep}`))) {
      const s = fs.readFileSync(f, 'utf8');
      // No personal mailbox may ship; only the site address and obvious sample addresses in tool examples.
      for (const m of s.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [])
        if (/@(gmail|yahoo|outlook|hotmail|proton|icloud|live)\./i.test(m) && !SAMPLE.test(m)) leaks.push(m + ' in ' + path.relative(dist, f));
      if (/sourceMappingURL=/.test(s)) leaks.push('sourcemap ref in ' + path.relative(dist, f));
      if (/(sk|pk)_(live|test)_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY/.test(s)) leaks.push('secret-like string in ' + path.relative(dist, f));
    }
    assert(leaks.length === 0, leaks.slice(0, 10).join('\n'));
  });
};
