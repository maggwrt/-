const assert = require('node:assert/strict');
const draft = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('zov-zemli-expedition-v3')).drafts[1]);
const action = (name) => '[data-ball="' + name + '"]';
const order = ['speed', 'angle', 'throw', 'measure', 'record'];
async function first(page, { mistake = false, step = false } = {}) {
  const press = (name) => page.click(action(name));
  for (let i = 0; i < 4; i++) {
    assert(!(await page.innerText('.bl-copy')).includes('45°'));
    await press('next');
  }
  await press('code');
  assert.match(await page.innerText('#bl-error'), /прогноз/);
  await page.click('[data-guess="2"]');
  const forecast = await page.inputValue('#bl-forecast');
  await press('code');
  const add = async (ops) => {
    for (const op of ops) await page.click('[data-add=' + op + ']');
  };
  if (mistake) {
    await add(['measure', 'speed', 'angle', 'throw', 'record']);
    await press('run');
    assert.match(await page.innerText('#bl-error'), /Сначала/);
    assert.equal((await draft(page)).trials.length, 0);
    await page.click('[data-remove="0"]');
    await page.click('[data-remove="3"]');
    await add(['measure', 'record']);
    await page.reload();
    assert.deepEqual((await draft(page)).flight.order, order);
  } else await add(order);
  if (step) {
    for (let i = 0; i < 5; i++) {
      await page.waitForSelector(action('step') + ':enabled');
      assert.equal((await draft(page)).trials.length, 0);
      await press('step');
      assert.equal(
        await page.getAttribute('#bl-order li:nth-child(' + (i + 1) + ')', 'aria-current'),
        'step',
      );
    }
  } else await press('run');
  await page.waitForSelector('.bl-distance');
  assert.equal(await page.innerText('.bl-distance'), '11,24 м');
  assert.deepEqual(
    (await draft(page)).trials[0].program.map((x) => x.op),
    order,
  );
  return forecast;
}
async function next(page) {
  await page.click(action('new'));
  await page.click('[data-guess="2"]');
  const forecast = await page.inputValue('#bl-forecast');
  await page.click(action('code'));
  await page.click(action('run'));
  await page.waitForSelector('.bl-distance');
  assert.equal(await page.innerText('.bl-distance'), '14,68 м');
  return forecast;
}
async function series(page) {
  const a = await first(page, { mistake: true, step: true });
  await page.reload();
  await page.waitForSelector('.bl-distance');
  assert.equal((await draft(page)).trials.length, 1);
  const b = await next(page);
  await page.click('[data-part=journal]');
  assert(await page.isDisabled('#conclusion-form button'));
  await page.click('[data-part=physics]');
  await page.click(action('new'));
  await page.click('[data-guess="2"]');
  await page.click(action('code'));
  assert.match(await page.innerText('#bl-error'), /новый угол/);
  await page.focus('#bl-control');
  for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowRight');
  assert.equal(await page.inputValue('#bl-forecast'), '');
  await page.click(action('code'));
  assert.match(await page.innerText('#bl-error'), /Объясните/);
  const reason = 'Проверим, поможет ли более крутой бросок.';
  const c = 'Думаем, что мяч упадёт ближе, чем во втором опыте.';
  await page.fill('#bl-why', reason);
  await page.fill('#bl-forecast', c);
  await page.reload();
  assert.equal(await page.inputValue('#bl-why'), reason);
  await page.click(action('code'));
  await page.click(action('run'));
  await page.waitForSelector('.bl-distance');
  assert.equal((await draft(page)).trials[2].reason, reason);
  return [a, b, c];
}
module.exports = { first, next, series, action, draft, order };
