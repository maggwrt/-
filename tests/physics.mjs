// Node.js >= 22.7: node --test tests/physics.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labs as motion } from '../lab-motion.js';
import { labs as materials } from '../lab-materials.js';

// Verify the public, rounded readings used by the journal and games.
function run(id, settings) {
  const trial = (motion[id] ?? materials[id]).compute(settings);
  assert.match(trial.scene, /^<svg /);
  assert.doesNotMatch(JSON.stringify(trial), /NaN|Infinity|undefined/);
  return Object.fromEntries(trial.measurements.map(({ label, value }) => [label, value]));
}

test('01 · При одной скорости дальность максимальна при 45°, при 90° мяч вернётся к старту', () => {
  const distance = (angle) => run(1, { speed: 12, angle })['Дальность'];
  assert.equal(distance(30), '12,71 м');
  assert.equal(distance(30), distance(60));
  assert.equal(distance(45), '14,68 м');
  assert.equal(distance(90), '0 м');
  assert.equal(run(1, { speed: 22, angle: 90 })['Высота траектории'], '24,67 м');
});

test('02 · Лодка 12 × 5 × 3 см вмещает груз до 100 г при массе корпуса 80 г', () => {
  const boat = (cargo, width = 5) => run(2, { shape: 'boat', width, cargo })['Результат'];
  assert.equal(boat(90), 'плавает');
  assert.equal(boat(100), 'на пределе');
  assert.equal(boat(110), 'тонет');
  assert.equal(boat(110, 6), 'плавает');
  assert.equal(run(2, { shape: 'piece', cargo: 300 })['Общая масса'], '80 г');
  assert.equal(run(2, { shape: 'piece', cargo: 0 })['Результат'], 'тонет');
});

test('03 · Период зависит от длины и тяготения, но не от массы', () => {
  const ten = (length, mass, place = 'earth') => run(3, { length, mass, place })['Десять колебаний'];
  assert.equal(ten(0.5, 50), ten(0.5, 500));
  assert.equal(ten(0.5, 50), '14,19 с');
  assert.equal(ten(2, 50), '28,37 с');
  assert.equal(ten(2, 50, 'moon'), '69,81 с');
});

test('04 · Масштаб тени задаёт отношение расстояний от лампы', () => {
  const height = (figure, screen) => run(4, { figure, screen })['Высота тени'];
  assert.equal(height(50, 100), '20 см');
  assert.equal(height(20, 160), '80 см');
  assert.equal(height(70, 80), '11,43 см');
});

test('05 · Условное время уменьшается при нагревании и при перемешивании по отдельности', () => {
  const seconds = (temperature, mixing) => {
    const trial = run(5, { temperature, mixing });
    assert.equal(trial['Стакан для сравнения'], '100 усл. с');
    assert.match(trial['Второй стакан'], /^\d+ усл\. с$/);
    return parseInt(trial['Второй стакан'], 10);
  };
  assert.equal(seconds(20, 'no'), 100);
  assert.ok(seconds(80, 'no') < seconds(20, 'no'));
  assert.ok(seconds(80, 'yes') < seconds(80, 'no'));
});

test('06 · Скорости складываются с учётом направления, невозможный финиш не равен нулю секунд', () => {
  const race = (belt) => run(6, { runnerA: 1.2, runnerB: 1.2, belt });
  assert.equal(race(0)['Время А'], race(0)['Время Б']);
  assert.equal(race(1.2)['Время А'], '10 с');
  assert.equal(race(1.2)['Время Б'], 'не доберётся');
  assert.equal(race(2)['Скорость Б относительно здания'], '0,8 м/с вниз');
  assert.equal(race(2)['Время Б'], 'не доберётся');
});

test('09 · Размер меняет массу и объём, материал определяет долю погружения', () => {
  const cube = (material, edge) => run(9, { material, edge });
  assert.equal(cube('wood', 2)['Масса'], '4,4 г');
  assert.equal(cube('wood', 8)['Масса'], '281,6 г');
  for (const edge of [2, 8]) {
    assert.equal(cube('wood', edge)['Плотность материала'], '0,55 г/см³');
    assert.match(cube('wood', edge)['Результат'], /55\s*%/);
    assert.match(cube('plastic', edge)['Результат'], /90\s*%/);
    assert.equal(cube('metal', edge)['Результат'], 'тонет');
  }
});

test('10 · Вчетверо выше горка — вчетверо длиннее путь по столу, вдвое больше время', () => {
  const low = run(10, { height: 1 }),
    high = run(10, { height: 4 });
  assert.equal(low['Путь по столу'], '20,02 см');
  assert.equal(high['Путь по столу'], '80,08 см');
  assert.equal(low['Время движения по столу'], '1,07 с');
  assert.equal(high['Время движения по столу'], '2,14 с');
});
