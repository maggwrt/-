/**
 * Start the site over HTTP, then run with Node.js and Playwright installed.
 * BASE_URL=http://localhost:4173/-/ node tests/ai-review.cjs
 * Optional env: CHROMIUM_PATH, MOBILE=1.
 * Responses are test fixtures. No external AI service is contacted.
 */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');

const key = 'zov-zemli-expedition-v3';
const base = process.env.BASE_URL || 'http://localhost:4173/-/';

async function run(page) {
  const click = (selector) => page.locator(selector).first().click();
  const value = (name) => page.locator('[data-ai-' + name + ']').inputValue();
  const select = (id) => page.selectOption('[data-ai-station]', String(id));

  async function trial(i) {
    await click('[data-quest-preset="' + i + '"]');
    await click('[data-forecast-pick="0"]');
    await click('#experiment-form [type="submit"]');
  }

  async function station(id) {
    await page.goto(base + '#station-' + id);
    await trial(0);
    await trial(1);
    await click('[data-part=journal]');
    await page.fill('#conclusion', 'Сохраняем вывод на станции ' + id + '.');
    await click('#conclusion-form button[type=submit]');
  }

  async function review() {
    const atlas = page.locator('#site-header [data-open=atlas]');
    if (!(await atlas.isVisible())) await click('[data-menu-toggle]');
    await atlas.click();
    await click('[data-open=ai]');
  }

  async function save(answer, critique) {
    await page.fill('[data-ai-answer]', answer);
    await page.selectOption('[data-ai-verdict]', 'supported');
    await page.selectOption('[data-ai-fact]', '1:0');
    await page.fill('[data-ai-critique]', critique);
    await click('[data-ai-form] [type=submit]');
    assert.match(await page.textContent('[data-ai-feedback]'), /сохранена/);
  }

  async function download(button) {
    const [file] = await Promise.all([page.waitForEvent('download'), click(button)]);
    return fs.readFile(await file.path(), 'utf8');
  }

  async function exportAtlas() {
    await click('#panel [data-open=atlas]');
    return JSON.parse(await download('#panel [data-export]'));
  }

  // A new trial, even with repeated settings, must start a clean review.
  await station(9);
  await review();
  const prompt = await value('prompt');
  assert.match(prompt, /Опыт 1: .*Номер материала: 1/);
  assert.match(prompt, /Опыт 2: .*Номер материала: 3/);
  assert.doesNotMatch(prompt, /сосна|алюминий|Сохраняем вывод/iu);
  const answer = 'Кубики одинакового объёма могут иметь разную плотность.';
  const reason = 'В опытах 1 и 2 объём равен 343 см³, но плотность кубиков различается.';
  await save(answer, reason);
  await click('#close-panel');
  await click('[data-part=physics]');
  await trial(0);
  await review();
  const prompt2 = await value('prompt');
  assert.notEqual(prompt, prompt2);
  assert.deepEqual(await Promise.all(['answer', 'verdict', 'fact', 'critique'].map(value)), ['', '', '', '']);

  // Keep the entire pasted text, even when it exceeds the previous 4000-character limit.
  const answer2 = '  Второе наблюдение для кубиков. <b>Точный текст</b>\n' + 'Без потерь '.repeat(410) + '\n';
  const reason2 = '  ' + reason + '\n';
  await save(answer2, reason2);
  await click('[data-ai-history] > summary');
  await click('[data-ai-history] details > summary');
  await page.waitForSelector('[data-ai-history] dd');
  assert.equal(await page.locator('[data-ai-history] dd').nth(1).textContent(), answer2);
  assert.equal(await page.locator('[data-ai-history] dd b').count(), 0);
  await click('#close-panel');

  // An unfinished review can only follow its own prompt within the same dialog.
  await station(10);
  await review();
  await select(9);
  await page.fill('[data-ai-answer]', 'Черновик, не должен попадать в атлас');
  await select(10);
  const prompt3 = await value('prompt');
  assert.equal(await value('answer'), '');
  assert.ok(prompt3.includes('желоб'));
  assert.ok(!prompt3.includes('Сохраняем вывод на станции'));
  assert.equal(await download('[data-ai-download]'), prompt3);
  await select(9);
  assert.equal(await value('answer'), 'Черновик, не должен попадать в атлас');
  await select(10);
  const answer3 = 'Путь по столу увеличился при подъёме края желоба.';
  const reason3 = 'При высоте желоба 1 см путь по столу был 20,02 см, а при 3 см вырос до 60,06 см.';
  await save(answer3, reason3);
  await page.reload();
  await review();
  const atlas = await exportAtlas();
  assert.deepEqual(
    atlas.aiReviews.map((r) => [r.stationId, r.prompt, r.answer, r.critique, r.trials.length]),
    [
      [9, prompt, answer, reason, 2],
      [9, prompt2, answer2, reason2, 3],
      [10, prompt3, answer3, reason3, 2],
    ],
  );
  assert.deepEqual(atlas.aiReview, atlas.aiReviews[2]);
  for (const review of atlas.aiReviews) {
    assert.equal(review.evidence.value, review.trials[0].readings[0].value);
  }
  await click('#close-panel');

  // Simulate older storage without a prompt or a history array. A missing
  // prompt must never be reconstructed from unrelated current experiments.
  const legacy = { ...atlas.aiReview };
  delete legacy.trials;
  delete legacy.prompt;
  await page.evaluate(
    ({ key, legacy }) => {
      const state = JSON.parse(localStorage.getItem(key));
      delete state.aiReviews;
      state.aiReview = legacy;
      localStorage.setItem(key, JSON.stringify(state));
    },
    { key, legacy },
  );
  await page.reload();
  await review();
  assert.equal(await value('answer'), '');
  assert.deepEqual((await exportAtlas()).aiReviews, [legacy]);
  await click('[data-open=ai]');
  await save(answer3, reason3);
  const migrated = await exportAtlas();
  assert.equal(migrated.aiReviews.length, 2);
  assert.deepEqual(migrated.aiReviews[0], legacy);
  assert.equal(migrated.aiReview.prompt, prompt3);
  console.log('Review history, station isolation, exact TXT and JSON export, legacy migration OK');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--disable-webgl'] });
  try {
    const page = await browser.newPage({
      reducedMotion: 'reduce',
      ...(process.env.MOBILE && { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }),
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
