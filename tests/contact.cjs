/** Serve the project over HTTP and use the same BASE_URL and CHROMIUM_PATH as expedition.cjs. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL || 'http://localhost:4173/-/';
const key = 'zov-zemli-expedition-v3';
const state = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const dialog = '#luma-lore-intro';
const control = (name) => dialog + ' [data-contact="' + name + '"]';
const word = (page) => page.textContent('#luma-lore-decoded');
const robot = dialog + ' .contact-robot';
const trigger = '[data-launch]';
const replay = '[data-replay]';
const command = (key) => '[data-command="' + key + '"]';

async function opening(page, press = (selector) => page.click(selector)) {
  for (const scene of ['school', 'origin', 'labs', 'fault']) {
    await checkScene(page, scene);
    if (scene === 'origin') assert.equal(await page.locator('.planet-scan').count(), 2);
    if (scene === 'labs') {
      await press(control('throw'));
      assert.match(await page.innerText('#contact-voice'), /9,58 м/);
    }
    await press(control('advance'));
  }
}
async function program(page, press = (selector) => page.click(selector)) {
  await checkScene(page, 'program');
  await onPad(page, 'start');
  for (const key of ['right', 'up', 'link']) await press(command(key));
  await press(control('run'));
  await page.locator(control('connected')).waitFor();
  await press(control('connected'));
}

async function onPad(page, pad) {
  const bot = await page.locator(robot).boundingBox();
  const base = await page.locator('.pad.' + pad).boundingBox();
  assert(Math.abs(bot.x + bot.width / 2 - base.x - base.width / 2) < 2);
  assert(Math.abs(bot.y + bot.height * 0.81 - base.y - base.height / 2) < 2);
}

async function tabTo(page, selector) {
  const target = page.locator(selector);
  await target.waitFor();
  for (let i = 0; i < 30; i++) {
    if (await target.evaluate((el) => document.activeElement === el)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail('Unreachable with Tab: ' + selector);
}

async function checkScene(page, name) {
  const frame = page.locator(dialog + '[data-scene="' + name + '"]');
  await frame.waitFor();
  assert.equal(await page.locator('dialog[open]').count(), 1);
  assert.equal(await frame.locator('.lore-portrait, select, input[type="number"]').count(), 0);
  await page.evaluate(() => document.fonts.ready);
  assert(await frame.evaluate((d) => d.offsetWidth === innerWidth && d.offsetHeight === innerHeight));
  assert(await frame.evaluate((d) => d.scrollWidth <= d.clientWidth + 1), 'dialog overflows horizontally');
}

async function checkMap(page) {
  await page.waitForURL('**/#route');
  await page.locator('#station-list').waitFor();
  assert.equal(await page.locator('dialog[open]').count(), 0);
  assert.equal(await page.locator('#station-list [data-lab]').count(), 8);
  const { story } = await state(page);
  assert.equal(story.introSeen, true);
  assert(!story.contact, 'completed intro must drop the unfinished checkpoint');
}

async function run(mobile, test) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: mobile ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
      viewport: mobile ? { width: 375, height: 812 } : { width: 1366, height: 768 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: mobile ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    page.setDefaultTimeout(15000);
    await page.goto(base);
    await page.locator(trigger).waitFor();
    await test(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

// Walk the main branch using the keyboard. Solving the cipher must not bypass the dialogue.
async function firstContact(page) {
  async function enter(selector) {
    await tabTo(page, selector);
    await page.keyboard.press('Enter');
  }
  assert.equal(await page.textContent('#hero-cta'), 'Начать экспедицию');
  await enter(trigger);
  await checkScene(page, '2038');
  await page.keyboard.press('ArrowRight');
  await checkScene(page, '2045');
  await page.keyboard.press('ArrowLeft');
  await checkScene(page, '2038');
  for (const year of ['2038', '2045', '2048']) {
    assert.equal(await page.getAttribute('.comic-track [aria-current]', 'data-year'), year);
    await enter(control('advance'));
  }
  await checkScene(page, 'school');
  await enter(control('name'));
  const team = 'Орбита <6> & ЛУМА';
  await page.fill('#luma-lore-team', '  ' + team + '  ');
  await opening(page, enter);
  assert.equal((await state(page)).drafts[1].trials.length, 0);
  await checkScene(page, 'signal');
  await page.locator(robot + ' canvas').waitFor();
  assert.equal(await word(page), 'НГУХГ');
  assert(!(await page.innerText(dialog)).includes('КАРТА'));
  assert(!(await page.isVisible(control('answer'))));
  const sound = dialog + ' [data-lore-action="sound"]';
  assert.equal(await page.getAttribute(sound, 'aria-pressed'), 'false');
  for (const result of ['МВТФВ', 'ЛБСУБ', 'КАРТА']) {
    await page.keyboard.press('ArrowLeft');
    assert.equal(await word(page), result);
  }
  await checkScene(page, 'signal');
  await enter(control('answer'));
  await checkScene(page, 'link');
  assert((await page.innerText('#contact-voice')).includes(team));
  await enter('[data-choice="loss"]');
  await checkScene(page, 'archive');
  await enter('[data-choice="test"]');
  await checkScene(page, 'crew');
  await enter(control('ready'));
  await program(page, enter);
  await checkScene(page, 'map');
  assert.equal((await state(page)).team, team);
  await enter(control('map'));
  await checkMap(page);

  // Replay through the diary. Both openings share the expedition's opt-in sound control.
  await page.click('#site-header [data-lore-action="diary"]');
  await page.click('.lore-diary [data-lore-action="intro"]');
  await checkScene(page, '2038');
  await page.click(control('invite'));
  await opening(page);
  await checkScene(page, 'signal');
  assert.equal(await word(page), 'НГУХГ');
  await page.locator(robot + ' canvas').waitFor();
  for (const value of ['true', 'false']) {
    await page.click(control('pause'));
    assert.equal(await page.getAttribute(control('pause'), 'aria-pressed'), value);
  }
  for (const value of ['true', 'false']) {
    await page.click(sound);
    await page.locator(sound + '[aria-pressed="' + value + '"]').waitFor();
    assert.equal((await state(page)).story.sound, value === 'true');
    assert.equal(await page.getAttribute('#site-header [data-lore-action="sound"]', 'aria-pressed'), value);
  }
  // Losing the GPU during a replay must keep the fallback visible and the tuner usable.
  await page
    .locator(robot + ' canvas')
    .evaluate((c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.locator(robot + ' canvas').waitFor({ state: 'detached' });
  await page.locator(robot + ' img').waitFor();
  await page.click('[data-shift="-1"]');
  assert.equal(await word(page), 'МВТФВ');
  await page.click(control('skip'));
  await checkMap(page);
  assert.equal((await state(page)).team, team);
  console.log('Desktop first contact, 3D, keyboard, team, diary replay and sound OK');
}

// No WebGL, reduced motion, early close, reload and the alternate choices.
async function assistedContact(page) {
  const tap = (selector) => page.locator(selector).tap();
  await tap(trigger);
  await tap('[data-year="2045"]');
  await checkScene(page, '2045');
  await page.reload();
  await tap(trigger);
  await checkScene(page, '2045');
  await tap('[data-year="2048"]');
  await tap(control('advance'));
  await tap(control('back'));
  await checkScene(page, '2048');
  await tap(control('advance'));
  await tap('[data-callsign="Орион"]');
  await page.reload();
  await tap(trigger);
  assert.equal(await page.getAttribute('[data-callsign="Орион"]', 'aria-pressed'), 'true');
  await opening(page, tap);
  await checkScene(page, 'signal');
  assert.equal(await page.locator(robot + ' canvas').count(), 0);
  await page.locator(robot + ' img').waitFor();
  assert(await page.locator(robot + ' img').evaluate((img) => img.complete && img.naturalWidth > 0));
  assert(!(await page.isVisible(control('pause'))));
  await tap('[data-shift="1"]');
  assert.equal(await word(page), 'ОДФЦД');
  await tap('[data-shift="-1"]');
  assert.equal(await word(page), 'НГУХГ');
  await tap('[data-shift="-1"]');
  await tap(control('close'));
  await page.reload();
  await tap(trigger);
  assert.equal(await word(page), 'МВТФВ');
  await tap(control('reset'));
  assert.equal(await word(page), 'НГУХГ');
  await tap(control('hint'));
  await tap(control('auto'));
  assert.equal(await word(page), 'КАРТА');
  await tap(control('answer'));
  await checkScene(page, 'link');
  await tap('[data-choice="call"]');
  await checkScene(page, 'archive');
  const firstReply = await page.innerText('#contact-voice');
  await page.keyboard.press('Escape');
  await page.locator(dialog).waitFor({ state: 'hidden' });
  assert((await state(page)).story.contact);
  assert(!(await state(page)).story.introSeen);
  await page.reload();
  await tap(trigger);
  await checkScene(page, 'archive');
  assert.equal(await page.innerText('#contact-voice'), firstReply);
  await tap(control('back'));
  await checkScene(page, 'link');
  await tap('[data-choice="loss"]');
  await checkScene(page, 'archive');
  assert.notEqual(await page.innerText('#contact-voice'), firstReply);
  await tap('[data-choice="doubt"]');
  await checkScene(page, 'crew');
  await tap(control('ready'));
  await checkScene(page, 'program');
  await onPad(page, 'start');
  for (const key of ['up', 'right', 'link']) await tap(command(key));
  await tap(control('run'));
  await page.waitForFunction(() => document.querySelector('#program-log').textContent.includes('Сверху'));
  assert.equal(await page.isVisible(control('connected')), false);
  await tap(command('up'));
  await tap(control('close'));
  await page.reload();
  assert.equal(await page.textContent('#hero-cta'), 'Продолжить экспедицию');
  const savedContact = (await state(page)).story.contact;
  await tap(replay);
  await checkScene(page, '2038');
  await tap('[data-year="2045"]');
  await tap(control('skip'));
  await page.waitForURL('**/#route');
  assert.deepEqual((await state(page)).story.contact, savedContact);
  await tap('#site-header [data-action="home"]');
  await tap(trigger);
  await checkScene(page, 'program');
  assert.deepEqual((await state(page)).story.contact.program.order, ['right', 'link']);
  await tap(command('up'));
  await tap(control('run'));
  await page.waitForFunction(() =>
    document.querySelector('#program-log').textContent.includes('не у терминала'),
  );
  await tap(command('link'));
  await tap(command('link'));
  await tap(control('run'));
  for (const [pad, card] of [
    ['turn', 'right'],
    ['dock', 'up'],
    ['connecting', 'link'],
  ]) {
    await page.waitForSelector('[data-position=' + pad + ']');
    assert.equal(await page.getAttribute('.executing', 'data-command'), card);
    await onPad(page, pad === 'turn' ? pad : 'dock');
  }
  await page.locator(control('connected')).waitFor();
  await tap(control('run'));
  await page.locator(control('connected')).waitFor();
  await tap(control('connected'));
  await checkScene(page, 'map');
  await tap(control('close'));
  await page.locator(dialog).waitFor({ state: 'hidden' });
  await tap(trigger);
  await checkScene(page, 'map');
  await tap(control('map'));
  await checkMap(page);
  console.log('Mobile touch, fallback, hints, alternate replies, resume and callsign OK');
}

async function skipContact(page) {
  // Simulate an active team which never opened the optional prologue in the previous release.
  const trials = [{ settings: { speed: 12, angle: 25 }, forecast: 'От 10 до 15 м.', summary: '11,24 м' }];
  const previous = {
    team: 'Орбита',
    story: { introSeen: false, sound: false },
    drafts: {
      1: {
        trials,
        values: trials[0].settings,
        saved: { conclusion: 'Мяч пролетел 11,24 м.', trials },
        informatics: { summary: 'Сейф открыт.' },
      },
    },
    aiReviews: [{ stationId: 9, prompt: 'Проверь плотность.', answer: 'Ответ команды.' }],
  };
  await page.evaluate(({ key, previous }) => localStorage.setItem(key, JSON.stringify(previous)), {
    key,
    previous,
  });
  await page.reload();
  await page.click(trigger);
  await page.waitForURL('**/#route');
  await page.click('#station-list [data-lab="3"]');
  await page.click('[data-part="journal"]');
  await page.click('#site-header [data-action="home"]');
  await page.reload();
  await page.click(replay);
  await checkScene(page, '2038');
  await page.click(control('invite'));
  await opening(page);
  await page.click(control('hint'));
  await page.click(control('auto'));
  await page.click(control('answer'));
  await page.click('[data-choice="call"]');
  await page.click('[data-choice="test"]');
  assert(!(await page.isVisible(control('name'))));
  await page.click(control('ready'));
  await program(page);
  await checkScene(page, 'map');
  assert.match(await page.innerText('.contact-destination'), /02/);
  await page.click(control('map'));
  await page.waitForURL('**/#route');
  await page.click('#site-header [data-action="home"]');
  await page.click(trigger);
  await page.waitForURL('**/#station-3/journal');
  await page.locator('#station-journal').waitFor();
  const saved = await state(page);
  assert.equal(saved.story.introSeen, false);
  assert.equal(saved.team, previous.team);
  assert.deepEqual(saved.drafts[1], previous.drafts[1]);
  assert.deepEqual(saved.aiReviews, previous.aiReviews);
  console.log('Replay preserves saved station tab, old progress, team and review history');
}

(async () => {
  await run(false, firstContact);
  await run(true, assistedContact);
  await run(true, skipContact);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
