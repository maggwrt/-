import { labs } from './lab-motion.js?v=orbit-1';

const model = labs[1];
const parameters = new Map(model.controls.map((c) => [c.id, c]));
export const commands = ['angle', 'speed', 'throw', 'measure', 'record'];

export function instruction(op, settings) {
  return parameters.has(op) ? { op, value: settings[op] } : { op };
}

// One instruction per call. Only the record instruction can commit a trial.
// A controller can animate each returned state or wait for another step.
export function machine(program) {
  const code = program.map(({ op, value }) => instruction(op, { [op]: value }));
  let pc = 0,
    flight,
    reading,
    stopped = false;
  const settings = {};
  const fail = (error) => {
    stopped = true;
    return { index: pc, error };
  };
  return {
    step() {
      if (stopped) return { stopped: true };
      const cmd = code[pc];
      if (!cmd) return fail('Программа закончилась без записи. Добавьте недостающие команды.');
      const { op, value } = cmd;
      const param = parameters.get(op);
      if (param) {
        if (op in settings) return fail('Это условие уже задано. Уберите повтор команды.');
        if (!Number.isInteger(value) || value < param.min || value > param.max)
          return fail(
            'Проверьте значение. ' +
              param.label +
              ' — от ' +
              param.min +
              ' до ' +
              param.max +
              ' ' +
              param.unit +
              '.',
          );
        settings[op] = value;
      } else if (op === 'throw') {
        if (flight) return fail('Мяч уже брошен. Теперь измерьте дальность.');
        if (!settings.angle || !settings.speed)
          return fail('Я ещё не готов к броску. Сначала задайте угол и скорость.');
        flight = model.compute(settings);
      } else if (op === 'measure') {
        if (!flight) return fail('Мяч ещё на старте. Сначала дайте команду бросить мяч.');
        if (reading) return fail('Я уже измерил дальность. Осталось записать результат.');
        reading = flight.measurements.find((m) => m.label === 'Дальность').value;
      } else if (op === 'record') {
        if (!reading) return fail('Нечего записывать. Сначала бросьте мяч и измерьте дальность.');
        if (pc !== code.length - 1) return fail('Запись завершает опыт. Уберите лишние команды после неё.');
        stopped = true;
      } else return fail('Этой команды нет в моём словаре.');
      const result = { op, index: pc++, settings: { ...settings } };
      if (op === 'throw') result.flight = flight;
      if (op === 'measure') result.distance = reading;
      if (op === 'record')
        result.trial = {
          settings: { ...settings },
          program: code,
          summary: flight.summary,
          measurements: flight.measurements,
        };
      return result;
    },
  };
}
