import fs from 'node:fs';
import path from 'node:path';

/** Every micro tool page in the build, read from its #micro element. */
function microPages() {
  const dist = path.resolve('dist');
  const out = [];
  for (const f of fs.readdirSync(dist)) {
    if (!f.endsWith('.html')) continue;
    const html = fs.readFileSync(path.join(dist, f), 'utf8');
    const m = html.match(/<div id="micro"[^>]*data-slug="([^"]+)"[^>]*data-kind="([^"]+)"[^>]*data-fam="([^"]+)"[^>]*data-out="([^"]+)"/);
    if (m) out.push({ slug: m[1], kind: m[2], fam: m[3], out: m[4] });
  }
  return out;
}

/** True once the page shows a result in whichever box this tool uses. */
const hasResult = () => {
  const v = (id) => document.getElementById(id);
  const out = v('mt-out'), list = v('mt-list'), rows = v('mt-rows'), html = v('mt-html'), big = v('mt-big-v'), st = v('mt-status');
  if (st && st.classList.contains('err')) return 'error: ' + st.textContent;
  return (out && out.value.trim()) || (list && list.children.length) || (rows && rows.children.length) || (html && html.innerHTML.trim()) || (big && big.textContent.trim() && big.textContent.trim() !== '–') ? 'ok' : '';
};

export default (test, { BASE, newPage, assert }) => {
  test('micro tools: every text, generator and calculator tool shows a result without errors', async () => {
    const pages = microPages().filter((p) => ['text', 'gen', 'calc'].includes(p.kind));
    assert(pages.length >= 40, 'found micro pages: ' + pages.length);
    const page = await newPage();
    const bad = [];
    for (const p of pages) {
      page.errors.length = 0;
      await page.goto(`${BASE}/${p.slug}`);
      let res = '';
      try { res = await (await page.waitForFunction(hasResult, null, { timeout: 8000 })).jsonValue(); } catch { res = 'no result'; }
      if (res !== 'ok' || page.errors.length) bad.push(`${p.slug}: ${res} ${page.errors.join(' | ')}`);
    }
    assert(bad.length === 0, `${bad.length} of ${pages.length} failed:\n` + bad.join('\n'));
  });

  test('micro tools: case converter, find & replace, fancy text and copy', async () => {
    const page = await newPage();
    await page.goto(`${BASE}/case-converter`);
    await page.fill('#mt-in', 'user account settings');
    await page.selectOption('#o-mode', 'camel');
    await page.waitForFunction(() => document.getElementById('mt-out').value === 'userAccountSettings');
    await page.click('[data-preset-id="snake-case"]');
    await page.waitForFunction(() => document.getElementById('mt-out').value === 'user_account_settings');

    await page.goto(`${BASE}/find-and-replace`);
    await page.fill('#mt-in', 'a-b-c');
    await page.fill('#o-find', '-');
    await page.fill('#o-replace', '+');
    await page.waitForFunction(() => document.getElementById('mt-out').value === 'a+b+c' && document.getElementById('mt-status').textContent.includes('2'));

    await page.goto(`${BASE}/fancy-text-generator`);
    await page.fill('#mt-in', 'Hi');
    await page.waitForFunction(() => document.querySelector('#mt-list .mt-val').textContent === '𝐇𝐢');
    // Guide shows a real worked example computed at build time.
    assert(await page.$('.mt-example pre'), 'example in guide');
    assert(page.errors.length === 0, page.errors.join('\n'));
  });
};
