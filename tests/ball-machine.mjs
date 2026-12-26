import test from 'node:test';
import assert from 'node:assert/strict';
import { commands, instruction, machine } from '../ball-machine.js';

function execute(ops, angle = 25, speed = 12) {
  const code = ops.map((op) => instruction(op, { angle, speed }));
  const runner = machine(code);
  const trace = Array.from({ length: ops.length + 2 }, () => runner.step());
  return trace;
}
test('Only two valid orders out of 120. An error halts without writing.', () => {
  function* permutations(keys) {
    if (!keys.length) yield [];
    for (const k of keys) for (const rest of permutations(keys.filter((x) => x !== k))) yield [k, ...rest];
  }
  let count = 0;
  for (const keys of permutations(commands)) {
    const r = execute(keys),
      valid = keys.slice(2).join() === 'throw,measure,record';
    assert.equal(r.filter((x) => x.trial).length, valid ? 1 : 0);
    assert.equal(
      r.some((x) => x.error),
      !valid,
    );
    assert.deepEqual(r.at(-1), { stopped: true });
    if (valid) count++;
  }
  assert.equal(count, 2);
});
test('Conditions and measurement come from the executed program. A commit is one-shot.', () => {
  for (const [angle, speed, range] of [
    [25, 12, '11,24 м'],
    [45, 12, '14,68 м'],
    [65, 12, '11,24 м'],
    [90, 22, '0 м'],
    [45, 6, '3,67 м'],
  ]) {
    const steps = execute(commands, angle, speed);
    assert.deepEqual(steps[0].settings, { angle });
    assert.equal(steps[2].flight.measurements[0].value, range);
    assert.equal(steps[3].distance, range);
    assert.deepEqual(steps[4].trial.settings, { angle, speed });
    assert.deepEqual(steps[4].trial.measurements, steps[2].flight.measurements);
    assert.equal(steps[4].trial.program[0].value, angle);
    assert.equal(steps[5].stopped, true);
  }
});
test('Missing, extra, invalid or duplicated instructions cannot produce a trial', () => {
  for (const trace of [
    execute(commands.slice(0, -1)),
    execute([...commands, 'speed']),
    execute(['speed', ...commands]),
    execute(['unknown']),
    execute(commands, 91),
    execute(commands, 30, 0),
    execute(commands, 45.5),
  ]) {
    assert(trace.some((x) => x.error));
    assert(!trace.some((x) => x.trial));
  }
});
