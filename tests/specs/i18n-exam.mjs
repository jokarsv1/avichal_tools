export default (test, { BASE, newPage, download, fixture, assert }) => {
  test('i18n exam tools: Hindi exam resizer with SSC preset, Tamil KB preset, hub links', async () => {
    const page = await newPage();
    await page.goto(`${BASE}/hi/exam-photo-resizer?preset=ssc-photo`);
    assert((await page.inputValue('.kb-preset')) === 'ssc-photo', 'preset picked from the URL');
    await page.setInputFiles('#kb-drop input[type=file]', fixture('photo.jpg'));
    await page.waitForSelector('.kb-status.ok', { timeout: 30000 });
    const d = await download(page, '.kb-download');
    assert(d.size <= 50000 && d.size >= 20 * 1024, 'SSC photo 20–50 KB: ' + d.size);

    await page.goto(`${BASE}/ta/resize-image-to-kb?preset=kb-20`);
    assert((await page.inputValue('.kb-preset')) === 'kb-20', 'kb preset from the URL');
    await page.setInputFiles('#kb-drop input[type=file]', fixture('photo.jpg'));
    await page.waitForSelector('.kb-status.ok', { timeout: 30000 });
    const d2 = await download(page, '.kb-download');
    assert(d2.size <= 20000, 'under 20 KB: ' + d2.size);

    await page.goto(`${BASE}/bn/exam-tools`);
    assert(await page.$('a[href="/bn/exam-photo-resizer?preset=neet-passport"]'), 'hub links open the exam resizer with the preset');
    assert(page.errors.length === 0, page.errors.join('\n'));
  });
};
