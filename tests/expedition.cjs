/**
 * Start an HTTP server that serves the site (ES modules don't work via file://).
 * Run with Node.js and Playwright installed, e.g.
 *   BASE_URL=http://localhost:4173/-/ node tests/expedition.cjs
 * Optional env: CHROMIUM_PATH, CASES=desktop,mobile,mobile3d,keyboard, SCREENSHOTS=directory.
 * Uses clean browser contexts. All progress is recorded through the UI.
 */
const { strict: assert } = require('node:assert');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const ball = require('./ball-flow.cjs');
const base = process.env.BASE_URL || 'http://localhost:4173/-/';
const shots = process.env.SCREENSHOTS;
const scenarios = {
  desktop: { viewport: { width: 1440, height: 900 } },
  mobile: { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' },
  mobile3d: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  keyboard: { viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' },
};
const withWebGL = (mode) => mode === 'desktop' || mode === 'mobile3d';
const run = process.env.CASES?.split(',') ?? Object.keys(scenarios);
// Finish the main expedition before visiting the optional station.
const order = [1, 2, 3, 4, 6, 9, 10, 5];
const team = 'Орбита <6> & ЛУМА';
const measurements = {
  1: ['Дальность', '11,24 м', '14,68 м', '12,71 м'],
  2: ['Общая масса', '150 г', '180 г'],
  3: ['Десять колебаний', '14,19 с', '20,06 с'],
  4: ['Высота тени', '40 см', '20 см'],
  5: ['Второй стакан', '100 усл. с', '58 усл. с'],
  6: ['Время Б', '34,3 с', '20 с'],
  9: ['Плотность материала', '0,55 г/см³', '2,7 г/см³'],
  10: ['Путь по столу', '20,02 см', '60,06 см'],
};
const conclusions = {
  1: 'При 45° мяч пролетел дальше, чем при 25° с той же скоростью.',
  2: 'Лодка шириной 6 см выдержала и 70, и 100 г груза.',
  3: 'На длинной нити десять колебаний заняли больше времени.',
  4: 'Чем дальше фигурка от лампы, тем меньше тень при неподвижной стене.',
  5: 'Без перемешивания в тёплой воде сахар растворился быстрее.',
  6: 'На неподвижных ступенях оба участника добежали за 20 секунд.',
  9: 'При равных размерах сосна плавает, а алюминий тонет.',
  10: 'С высоты 3 см шарик прокатился по столу дальше, чем с 1 см.',
};

async function checkView(page, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(overflow <= 1, label + ': page wider than viewport by ' + overflow + 'px');
  if (shots && /^(desktop|mobile3d)-home$/.test(label))
    await page.locator('body.orbital #hero-scene canvas').waitFor();
  if (shots && /-(route|finale)$/.test(label))
    await page.waitForFunction(() => !document.body.classList.contains('flying'));
  if (shots && /^(desktop|mobile3d)-lab-/.test(label))
    await page.waitForFunction(() => document.querySelector('#time-control')?.value === '100');
  if (shots) await page.screenshot({ path: path.join(shots, label + '.png'), fullPage: true });
}

async function menu(page, selector) {
  const action = page.locator('#site-header ' + selector);
  if (!(await action.isVisible())) await page.locator('[data-menu-toggle]').click();
  await action.click();
}

async function intro(page) {
  await page.locator('[data-launch]').first().click();
  const contact = page.locator('#luma-lore-intro');
  const press = (key) => contact.locator('[data-contact="' + key + '"]').click();
  await press('invite');
  await press('name');
  await page.locator('#luma-lore-team').fill(team);
  await press('advance');
  await press('advance');
  await press('throw');
  await press('advance');
  await press('advance');
  const left = contact.locator('[data-shift="-1"]');
  for (let i = 0; i < 3; i++) await left.click();
  assert.equal(await page.locator('#luma-lore-decoded').textContent(), 'КАРТА');
  await press('answer');
  await contact.locator('[data-choice="loss"]').click();
  await contact.locator('[data-choice="test"]').click();
  await press('ready');
  for (const key of ['right', 'up', 'link']) await page.click('[data-command=' + key + ']');
  await press('run');
  await press('connected');
  await press('map');
}

async function experiment(page, mode, id, preset) {
  const click = (selector) => page.locator(selector).click();
  await click('[data-quest-preset="' + preset + '"]');
  const pick = page.locator('[data-forecast-pick="' + preset + '"]');
  await pick.click();
  const forecast = (await pick.innerText()).trim();
  assert.equal(await pick.getAttribute('aria-pressed'), 'true');
  await click('#experiment-form button[type=submit]');
  const rows = page.locator('#research-journal .compact-journal > li');
  assert.equal(await rows.count(), preset + 1);
  assert.equal(await page.locator('#conclusion-form button[type=submit]').isDisabled(), !preset);
  if (withWebGL(mode)) {
    const canvas = page.locator('canvas[data-lab3d="' + id + '"]');
    await canvas.waitFor();
    assert(await canvas.evaluate((c) => c.width > 100 && c.height > 100), 'missing 3D canvas');
    const controlsFit = await page.locator('[data-lab-replay]').evaluate((button) => {
      const bounds = button.getBoundingClientRect();
      const parent = button.parentElement.getBoundingClientRect();
      const slider = document.querySelector('#time-control').getBoundingClientRect();
      return (
        button.clientWidth >= button.scrollWidth &&
        slider.width > 60 &&
        slider.right < bounds.left &&
        bounds.right <= parent.right
      );
    });
    assert(controlsFit, 'timeline must leave room for the replay label');
    if (!preset) {
      await click('[data-lab-turn="1"]');
      await click('[data-lab-replay]');
      await click('.lab-toggle');
      await page.locator('.lab-fallback svg').waitFor();
      await click('.lab-toggle');
      await canvas.waitFor();
      assert.equal(await rows.count(), 1, 'replaying the visual must not add another experiment');
    }
  } else {
    await page.locator('.lab-fallback svg').waitFor();
    assert.equal(await page.locator('canvas[data-lab3d]').count(), 0);
  }
  return forecast;
}

async function researchOnly(page, selector) {
  const region = page.locator(selector);
  assert.equal(
    await region
      .locator('[data-part="game"], [data-switch-part="game"], #informatics-view, #puzzle-host')
      .count(),
    0,
  );
  assert.doesNotMatch(await region.innerText(), /игр[ауыое]|сыграть|головолом|сейф/i);
}

async function epilogue(page, mode) {
  await menu(page, '[data-lore-action="diary"]');
  const end = page.locator('[data-lore-entry="✓"]');
  assert(await end.isEnabled(), 'main route must finish without station 5');
  await end.click();
  assert.match(await page.locator('.lore-diary-detail').innerText(), /Атлас восстановлен/i);
  await researchOnly(page, '.lore-diary');
  await checkView(page, mode + '-epilogue');
  await page.locator('.lore-diary [data-open="finale"]').click();
  await page.locator('#finale-view').waitFor();
  assert.equal(await page.locator('dialog[open]').count(), 0);
  await researchOnly(page, '#finale-view');
  await checkView(page, mode + '-finale');
  const atlas = await download(page, '#finale-view');
  assert.equal(atlas.team, team);
  assert.deepEqual(
    atlas.entries.map((entry) => entry.id),
    order.slice(0, -1),
  );
  await page.locator('#finale-view [data-open="atlas"]').click();
  await page.locator('#panel [data-export]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#finale-view [data-action="route"]').click();
}

async function download(page, selector) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator(selector + ' [data-export]').click(),
  ]);
  assert.equal(file.suggestedFilename(), 'zov-zemli-atlas.json');
  return JSON.parse(await fs.readFile(await file.path(), 'utf8'));
}

async function exportAtlas(page, mode, forecasts) {
  await menu(page, '[data-open="atlas"]');
  await page.locator('#panel [data-export]').waitFor();
  await researchOnly(page, '#panel');
  assert.equal(await page.locator('#panel .atlas-entry').count(), 8);
  await checkView(page, mode + '-atlas');
  const atlas = await download(page, '#panel');
  assert.equal(atlas.team, team);
  assert.equal(atlas.entries.length, 8);
  for (const id of order) {
    const entry = atlas.entries.find((x) => x.id === id);
    assert(entry, 'missing station ' + id);
    assert.equal(entry.conclusion, conclusions[id]);
    assert.deepEqual(entry.conclusionTrials, entry.trials);
    assert.equal(entry.trials.length, id === 1 ? 3 : 2);
    if (id === 1) {
      assert(entry.trials[2].reason);
      for (const trial of entry.trials) {
        assert.deepEqual(
          trial.program.map((x) => x.op),
          ball.order,
        );
        assert.equal(trial.program[1].value, trial.settings.angle);
      }
    }
    assert.notDeepEqual(entry.trials[0].settings, entry.trials[1].settings);
    assert.deepEqual(
      entry.trials.map((t) => t.forecast),
      forecasts[id],
    );
    const [metric, ...expected] = measurements[id];
    assert.deepEqual(
      entry.trials.map((t) => t.measurements.find((m) => m.label === metric).value),
      expected,
    );
    assert.equal(entry.informatics, undefined);
  }
  console.log(mode, 'JSON verified: 17 trials, 8 conclusions, original forecasts and measurements');
}

async function expedition(page, mode) {
  const forecasts = {};
  await intro(page);
  await page.waitForURL('**/#route');
  await checkView(page, mode + '-route');
  assert.equal(await page.locator('#station-list [data-lab]').count(), 8);
  for (const id of order) {
    await page.locator('#station-list [data-lab="' + id + '"]').click();
    await page.waitForURL('**/#station-' + id);
    if (id === 1) forecasts[id] = await ball.series(page);
    else {
      await page.locator('#station-coach-button').click();
      await page.locator('#station-coach-hint').waitFor();
      await page.locator('#station-coach-button').click();
      forecasts[id] = [];
      for (let preset = 0; preset < 2; preset++) forecasts[id].push(await experiment(page, mode, id, preset));
    }
    await checkView(page, mode + '-lab-' + id);
    await page.locator('[data-part="journal"]').click();
    await page.locator('#conclusion').fill(conclusions[id]);
    await page.locator('#conclusion-form button[type=submit]').click();
    await page.locator('#station-recovered').waitFor();
    await checkView(page, mode + '-journal-' + id);
    await researchOnly(page, '#mission-view');
    assert.deepEqual(await page.locator('#station-parts button').allTextContents(), ['Опыт', 'Журнал']);
    await page.locator('#mission-view [data-action="route"]').first().click();
    await page.waitForURL('**/#route');
    await researchOnly(page, '#route');
    const count = Math.min(7, order.indexOf(id) + 1);
    assert.match(await page.textContent('#archive-progress'), new RegExp(count + ' из 7'));
    assert.equal(await page.isVisible('#route [data-open="finale"]'), count === 7);
    console.log(mode, id, forecasts[id].length, 'experiments, conclusion and map OK');
    if (id === 10) await epilogue(page, mode);
  }
  await page.reload();
  await exportAtlas(page, mode, forecasts);
  await page.keyboard.press('Escape');
  await page.click('#site-header [data-open="teacher"]');
  await researchOnly(page, '#panel');
  await page.keyboard.press('Escape');
  if (mode === 'mobile') await legacy(page);
}

// Reuse the completed research and simulate a save made before the separate games were retired.
async function legacy(page) {
  await page.click('#site-header [data-action="home"]');
  await page.waitForURL('**/#home');
  const key = 'zov-zemli-expedition-v3';
  const record = {
    summary: 'Сейф открыт.',
    artifact: { source: 'trials', code: 45 },
    previous: { summary: 'Первая попытка' },
  };
  await page.evaluate(
    ({ key, record }) => {
      const state = JSON.parse(localStorage.getItem(key));
      state.story.place = 'station-1/game';
      state.drafts[1].informatics = record;
      state.drafts[5] = { informatics: record };
      localStorage.setItem(key, JSON.stringify(state));
    },
    { key, record },
  );
  await page.reload();
  await page.locator('#hero-cta').waitFor();
  await page.click('[data-launch]');
  await page.waitForURL('**/#station-1');
  await page.locator('.bl-distance').waitFor();
  await page.goto(base + '#station-2/game');
  await page.waitForURL('**/#station-2');
  await page.locator('#experiment-form').waitFor();
  await page.click('#mission-view [data-action="route"]');
  await researchOnly(page, '#route');
  assert.equal(await page.locator('.map-pin.done').count(), 7);
  await menu(page, '[data-open="atlas"]');
  await researchOnly(page, '#panel');
  assert.equal(await page.locator('#panel .atlas-entry').count(), 7);
  await page.click('#panel [data-open="finale"]');
  await page.locator('#finale-view').waitFor();
  await researchOnly(page, '#finale-view');
  const exported = await download(page, '#finale-view');
  for (const id of [1, 5]) assert.deepEqual(exported.entries.find((x) => x.id === id).informatics, record);
  console.log('Legacy resume, bookmark, hidden archived work, export and finale OK');
}

// Check actual Tab order and keyboard activation, without programmatic focus.
async function keyboard(page) {
  async function activate(selector) {
    const target = page.locator(selector);
    await target.waitFor();
    for (let i = 0; i < 45; i++) {
      if (await target.evaluate((el) => el === document.activeElement)) {
        await page.keyboard.press('Enter');
        return;
      }
      await page.keyboard.press('Tab');
    }
    assert.fail('Cannot Tab to ' + selector);
  }
  await activate('[data-launch]');
  await activate('[data-contact="skip"]');
  await activate('#station-list [data-lab="1"]');
  await activate(ball.action('skip'));
  for (let i = 0; i < 2; i++) {
    if (i) await activate(ball.action('new'));
    await activate('[data-guess="0"]');
    await activate(ball.action('code'));
    if (!i) for (const op of ball.order) await activate('[data-add="' + op + '"]');
    await activate(ball.action('run'));
    await page.locator('.bl-distance').waitFor();
    await page.locator('.lab-fallback svg').waitFor();
  }
  await activate('[data-part="journal"]');
  await page.locator('#station-journal').waitFor();
  assert.equal(await page.locator('.bl-table details').count(), 2);
  await page.goBack();
  await page.locator('#physics-view').waitFor();
  assert.equal((await ball.draft(page)).trials.length, 2);
  console.log('keyboard Tab, Enter, journal and browser Back OK');
}

async function runCase(mode) {
  assert(Object.hasOwn(scenarios, mode), 'Unknown CASES value ' + mode);
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: withWebGL(mode) ? ['--enable-unsafe-swiftshader'] : ['--disable-webgl'],
  });
  const errors = [];
  try {
    const page = await browser.newPage(scenarios[mode]);
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (/\/(puzzles-|game-visuals|games-orbit|info-(motion|shadow|materials))/.test(r.url()))
        errors.push(r.url());
    });
    page.on('response', (r) => {
      if (!r.ok() && r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    await page.goto(base);
    await page.locator('#hero-cta').waitFor();
    await checkView(page, mode + '-home');
    if (mode === 'keyboard') await keyboard(page);
    else await expedition(page, mode);
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(mode, errors);
    throw e;
  } finally {
    await browser.close();
  }
}

(async () => {
  if (shots) await fs.mkdir(shots, { recursive: true });
  for (const mode of run) await runCase(mode);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
