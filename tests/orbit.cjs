// Run against the same HTTP base as expedition.cjs.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL || 'http://localhost:4173/-/';
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  });
  const errors = [];
  try {
    for (const narrow of [false, true]) {
      const page = await browser.newPage({
        viewport: narrow ? { width: 390, height: 844 } : { width: 1366, height: 768 },
        hasTouch: narrow,
        isMobile: narrow,
        reducedMotion: narrow ? 'reduce' : 'no-preference',
      });
      page.on('pageerror', (error) => errors.push(error.message));
      page.setDefaultTimeout(15000);
      const click = (selector) => page.locator(selector).click();
      const landed = () => page.waitForFunction(() => !document.body.classList.contains('flying'));
      await page.goto(base);
      await page.locator('body.orbital #hero-scene canvas').waitFor();
      assert.equal(await page.locator('#pause').isVisible(), !narrow);
      await click('#hero-greet');
      assert.match(await page.innerText('#hero-reply'), /ЛУМА/);
      if (!narrow) {
        await click('#pause');
        assert.equal(await page.getAttribute('#pause', 'aria-pressed'), 'true');
        await click('#pause');
      }
      await click('[data-open="luma"]');
      await landed();
      for (const [index, label] of ['Ввод', 'Хранение', 'Вывод'].entries()) {
        await click('[data-component="' + index + '"]');
        assert.equal(await page.innerText('#part-description strong'), label);
      }
      await click('#luma-view [data-action="home"]');
      await landed();
      await click('#hero-cta');
      await click('[data-contact="skip"]');
      await landed();
      assert.equal(await page.locator('.map-pin').count(), 8);
      await click('.map-pin[data-lab="1"]');
      await page.locator('canvas[data-lab3d="1"]').waitFor();
      await click('#experiment-form [type="submit"]');
      assert(await page.innerText('#forecast-error'));
      await click('[data-forecast-pick="1"]');
      await click('#experiment-form summary:first-of-type >> nth=0');
      await page.locator('[data-control="speed"]').focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.inputValue('#forecast'), '');
      await page.keyboard.press('ArrowLeft');
      await click('[data-forecast-pick="1"]');
      await click('#experiment-form [type="submit"]');
      await page.locator('#time-control').waitFor();
      // Home only emits an input event once the animated slider has left zero.
      await page.waitForFunction(() => Number(document.querySelector('#time-control').value) > 0);
      if (narrow) assert.equal(await page.inputValue('#time-control'), '100');
      await page.locator('#time-control').focus();
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.inputValue('#time-control'), '1');
      await click('#try-another');
      assert.equal(await page.inputValue('[data-control="angle"]'), '45');
      await click('[data-forecast-pick="0"]');
      await click('#experiment-form [type="submit"]');
      await page.locator('canvas[data-lab3d="1"]').waitFor();
      await page
        .locator('canvas[data-lab3d]')
        .evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await page.locator('.lab-fallback svg').waitFor();
      await click('#after-experiment [data-switch-part="journal"]');
      assert.equal(await page.locator('.compact-journal li').count(), 2);
      assert.match(await page.innerText('.comparison'), /14,68 м/);
      await page.close();
      console.log(
        narrow ? 'Mobile reduced motion' : 'Desktop animated',
        'orbit, LUMA, map, prediction, scrubber, second trial, context loss and comparison OK',
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
