export default (test, { BASE, newPage, assert }) => {
  const done = (page) => page.evaluate(() => dispatchEvent(new CustomEvent('sk:done', { detail: 'test' })));

  test('coffee: header link goes straight to Buy Me a Coffee', async () => {
    const page = await newPage();
    await page.goto(`${BASE}/text-cleaner`);
    const href = await page.getAttribute('.site-header .coffee-cta', 'href');
    assert(href === 'https://buymeacoffee.com/saralkit', 'header coffee link: ' + href);
    assert((await page.getAttribute('.site-header .coffee-cta', 'target')) === '_blank', 'opens in a new tab, the tool stays open');
    assert(await page.$('.support a[href="https://buymeacoffee.com/saralkit"]'), 'support box link');
  });

  test('coffee: thank-you card only after a 2nd success, never blocks, respects the cooldown', async () => {
    const page = await newPage();
    await page.goto(`${BASE}/text-cleaner`);
    await done(page);
    await page.waitForTimeout(2200);
    assert(!(await page.$('.coffee-card')), 'no card after the first success');

    // A second success later in the same visit (the 20 s burst guard is skipped by bumping the session count).
    await page.evaluate(() => sessionStorage.setItem('sk-coffee', '1'));
    await page.goto(`${BASE}/sort-lines`);
    await done(page);
    await page.waitForSelector('.coffee-card.in', { timeout: 4000 });
    assert(!(await page.$('dialog[open], .modal, [aria-modal="true"]')), 'not a modal');
    // The page underneath stays fully usable while the card is up.
    await page.fill('#mt-in', 'b\na');
    await page.waitForFunction(() => document.querySelector('#mt-out')?.value === 'a\nb', null, { timeout: 4000 });
    const box = await page.$eval('.coffee-card', (el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; });
    assert(box.w <= 380 && box.h <= 260, 'small corner card: ' + JSON.stringify(box));
    await page.keyboard.press('Escape');
    await page.waitForSelector('.coffee-card', { state: 'detached', timeout: 2000 });

    // Shown once: more successes and a reload don't bring it back for 3 days.
    await done(page);
    await page.reload();
    await page.evaluate(() => sessionStorage.setItem('sk-coffee', '5'));
    await done(page);
    await page.waitForTimeout(2200);
    assert(!(await page.$('.coffee-card')), 'cooldown respected');
    const stored = await page.evaluate(() => localStorage.getItem('sk-coffee'));
    assert(/^\{"wins":\d+,"shown":\d+,"clicked":0,"closes":1\}$/.test(stored), 'only counts and dates are stored: ' + stored);
  });

  test('coffee: never inside an embed', async () => {
    const page = await newPage();
    await page.goto(`${BASE}/sip-calculator?embed=1`);
    await page.evaluate(() => sessionStorage.setItem('sk-coffee', '3'));
    await done(page);
    await page.waitForTimeout(2200);
    assert(!(await page.$('.coffee-card')), 'no card in embeds');
    assert(page.errors.length === 0, page.errors.join('\n'));
  });
};
