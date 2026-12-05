const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const pretty = n => format.format(n);
const number = value => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string' || value.trim() === '') return NaN;
  return Number(value.trim().replace(',', '.'));
};
const modelMeasure = (entry, label) => {
  const values = Array.isArray(entry?.measurements) ? entry.measurements : [];
  return String(values.find(item => item?.label === label)?.value ?? '');
};
const measureNumber = (entry, label) => {
  const value = modelMeasure(entry, label).replace(/[\s\u00a0\u202f]/g, '');
  return number(value.match(/^-?\d+(?:[.,]\d+)?/)?.[0]);
};
function element(tag, value = '', className = '') {
  const el = document.createElement(tag);
  if (value) el.textContent = value;
  if (className) el.className = className;
  return el;
}
function field(name, label, options) {
  const wrap = element('label', '', 'info-field');
  const input = element('select');
  input.name = name;
  wrap.append(element('span', label), input);
  for (const [value, text] of options) {
    const option = element('option', text);
    option.value = value;
    input.append(option);
  }
  return [wrap, input];
}
function grid(...children) {
  const el = element('div', '', 'info-grid');
  el.append(...children);
  return el;
}
function tile(title, body) {
  const el = element('div', '', 'info-tile');
  el.append(element('strong', title), element('p', body));
  return el;
}
function button(label, fn) {
  const el = element('button', label, 'info-action button-primary');
  el.type = 'button';
  el.addEventListener('click', fn);
  return el;
}
function status() {
  const el = element('p', '', 'info-feedback');
  el.setAttribute('role', 'status');
  return el;
}
function explain(el, text, isCorrect) {
  el.textContent = text;
  el.dataset.state = isCorrect ? 'success' : 'hint';
}
function journalRows(trials = []) {
  return (Array.isArray(trials) ? trials : []).flatMap((t, i) =>
    t && typeof t === 'object' && t.settings && typeof t.settings === 'object'
      ? [{ n: i + 1, settings: t.settings, measurements: t.measurements }]
      : []);
}
function table(headers, rows, caption) {
  const wrap = element('div', '', 'info-data trial-table-wrap');
  const table = element('table', '', 'trial-table');
  table.append(element('caption', caption));
  const head = element('thead');
  const body = element('tbody');
  const header = element('tr');
  for (const h of headers) {
    const th = element('th', h);
    th.scope = 'col';
    header.append(th);
  }
  head.append(header);
  for (const row of rows) {
    const tr = element('tr');
    row.forEach((v, i) => {
      const cell = element(i ? 'td' : 'th', String(v));
      if (!i) cell.scope = 'row';
      tr.append(cell);
    });
    body.append(tr);
  }
  table.append(head, body);
  wrap.append(table);
  return wrap;
}
function priorResult(host, ctx) {
  if (typeof ctx.prior?.summary === 'string') {
    host.append(element('p', 'Сохранённый результат: ' + ctx.prior.summary, 'info-chip'));
  }
}

const boats = {
  title: 'Какой груз отправить по данным?',
  concept: 'Отбор по условию, поиск максимума',
  intro: 'Из журнала нужно получить решение для доставки. Опирайтесь только на опыты, в которых лодка действительно держалась на воде, а не на расчётную теорию.',
  mount(host, ctx) {
    host.replaceChildren();
    priorResult(host, ctx);
    const rows = journalRows(ctx.trials).flatMap(t => {
      const width = number(t.settings.width);
      const cargo = number(t.settings.cargo);
      const result = modelMeasure(t, 'Результат');
      return t.settings.shape === 'boat' && width > 0 && cargo >= 0 &&
        ['плавает', 'на пределе', 'тонет'].includes(result) ? [{ n: t.n, width, cargo, result }] : [];
    });
    if (rows.length) host.append(table(['Опыт', 'Ширина', 'Груз', 'Что произошло'],
      rows.map(t => [t.n, pretty(t.width) + ' см', pretty(t.cargo) + ' г', t.result]), 'Проверенные лодки из журнала'));
    const successes = rows.filter(t => t.result === 'плавает');
    const max = successes.length ? Math.max(...successes.map(t => t.cargo)) : 0;
    if (max <= 0) {
      host.append(tile('Нужно успешное испытание с грузом',
        'Вернитесь к физическому опыту. Запустите лодку с небольшим положительным грузом и найдите условия, в которых она именно плавает, а не находится у края бортиков.'));
      return;
    }
    const cargoCards = [
      {id:'map',label:'Карты',weight:Math.round(max * 0.3),utility:7},
      {id:'rope',label:'Верёвка',weight:Math.round(max * 0.5),utility:10},
      {id:'sensor',label:'Датчик',weight:Math.round(max * 0.65),utility:9},
      {id:'battery',label:'Батареи',weight:Math.round(max * 0.4),utility:7}
    ].map(card => ({...card,weight:Math.max(1,card.weight)}));
    const [evidenceField, evidence] = field('boat-proof', 'Какая запись подтверждает наибольший груз?',
      [['', 'Выберите опыт'], ...rows.map(t => [String(t.n), '№ ' + t.n + ' · ' + pretty(t.cargo) + ' г · ' + t.result])]);
    const choices = cargoCards.map(card => {
      const label = element('label', '', 'info-field info-tile');
      const box = element('input');
      box.type = 'checkbox';
      box.name = 'cargo-choice';
      box.value = card.id;
      label.append(box, element('strong', card.label),
        element('span', pretty(card.weight) + ' г · ' + card.utility + ' баллов пользы'));
      return {box,label,card};
    });
    const setTotals = cards => cards.reduce((sum,c) => ({mass:sum.mass+c.weight,utility:sum.utility+c.utility}), {mass:0,utility:0});
    const bestUtility = Math.max(...Array.from({length:2 ** cargoCards.length}, (_, mask) =>
      setTotals(cargoCards.filter((_, i) => mask & (1 << i))))
      .filter(x => x.mass <= max).map(x => x.utility));
    const totals = element('p', '', 'info-chip');
    totals.setAttribute('aria-live', 'polite');
    const chosenCards = () => choices.filter(x => x.box.checked).map(x => x.card);
    const refreshTotals = () => {
      const {mass,utility} = setTotals(chosenCards());
      totals.textContent = 'Выбрано: ' + pretty(mass) + ' г, ' + utility + ' баллов пользы.';
    };
    for (const {box} of choices) box.addEventListener('change',refreshTotals);
    refreshTotals();
    const feedback = status();
    const check = button('Проверить решение', () => {
      const proof = rows.find(t => String(t.n) === evidence.value);
      const cards = chosenCards();
      if (!proof || !cards.length) {
        explain(feedback, 'Выберите запись журнала и хотя бы один предмет.', false);
        return;
      }
      if (proof.result !== 'плавает') {
        explain(feedback, 'Нужна запись, где лодка плавает. Положение у самого края не берём как подтверждённый запас.', false);
        return;
      }
      if (proof.cargo !== max) {
        explain(feedback, 'Есть успешный опыт с большим грузом. Сравните только строки со словом «плавает».', false);
        return;
      }
      const {mass,utility} = setTotals(cards);
      if (mass > proof.cargo) {
        explain(feedback, 'Набор превышает подтверждённую массу на ' + pretty(mass - proof.cargo) + ' г. Это не значит, что лодка обязательно утонет: пока просто нет нужного опыта.', false);
        return;
      }
      if (utility !== bestUtility) {
        explain(feedback, 'По массе подходит, но можно собрать более полезный набор. Сравните суммы баллов у наборов, которые укладываются в ограничение.', false);
        return;
      }
      explain(feedback, 'Верно. Баллы пользы максимальны, а масса укладывается в подтверждённую опытом. Если наборы набирают одинаковый максимум, подходят оба.', true);
      ctx.complete({summary: 'По опыту № ' + proof.n + ' выбран набор «' + cards.map(c=>c.label).join(', ')
        + '»: ' + pretty(mass) + ' г и ' + utility + ' баллов пользы. Подтверждённый груз для лодки шириной '
        + pretty(proof.width) + ' см: ' + pretty(proof.cargo) + ' г.',
        artifact: {task: 'verified-cargo', trial: proof.n, widthCm: proof.width, verifiedCargoG: proof.cargo,
          chosenCargoG: mass, utility, cargoCards: cards.map(c => c.id)}});
    });
    host.append(element('p', 'Сложите массы и баллы выбранных предметов. Соберите самый полезный набор, который не тяжелее груза, уже подтверждённого опытом.'),
      evidenceField, grid(...choices.map(x=>x.label)), totals, check, feedback);
  }
};

const stirred = key => key === 'yes' ? 'Да' : 'Нет';
const sugar = {
  title: 'Почините таблицу и сравните опыты',
  concept: 'Типы данных, единицы, фильтр и сопоставление записей',
  intro: 'В копии журнала потерялась единица времени, одна запись продублировалась, а в другой не указано размешивание. Исправьте таблицу и выберите две строки для сравнения температуры.',
  mount(host, ctx) {
    host.replaceChildren();
    priorResult(host, ctx);
    const rows = journalRows(ctx.trials).flatMap(t => {
      const temperature = number(t.settings.temperature);
      const mixing = t.settings.mixing;
      const duration = measureNumber(t, 'Второй стакан');
      return Number.isFinite(temperature) && ['no', 'yes'].includes(mixing) && duration > 0
        ? [{n:t.n, temperature, mixing, duration}] : [];
    });
    if (!rows.length) {
      host.append(tile('Нет данных для восстановления','Запустите опыт с растворением сахара, затем вернитесь к таблице.'));
      return;
    }
    const feedback = status();
    const comparison = element('div');
    comparison.hidden = true;
    const damaged = rows.at(-1);
    const duplicate = {row:rows.length+1,source:damaged.n,temperature:damaged.temperature,mixing:damaged.mixing,duration:damaged.duration};
    const incomplete = {row:rows.length+2,source:'неизвестен',temperature:damaged.temperature,mixing:null,duration:damaged.duration};
    const copy = [...rows.map((t,i) => ({...t,row:i+1,source:t.n})),duplicate,incomplete];
    let records = makeTable(false,false);
    function makeTable(repaired,cleaned) {
      return table(['Строка копии','№ опыта','Температура воды','Размешивание','Время второго стакана','Статус'],
        copy.map(t => [t.row,t.source,pretty(t.temperature) + ' °C',t.mixing ? stirred(t.mixing) : 'нет данных',
          pretty(t.duration) + (!repaired && t.source === damaged.n ? ' [единица потеряна]' : ' усл. с'),
          cleaned && t === duplicate ? 'исключена: дубликат' : cleaned && t === incomplete ? 'исключена: нет данных' : 'в копии']),
        'Копия журнала с данными второго стакана');
    }
    const [fixField, fix] = field('fix-unit', 'Какая единица потерялась в записях опыта № ' + damaged.n + '?',
      [['', 'Выберите единицу'], ['celsius', '°C'], ['seconds', 'с настоящего опыта'], ['model-time', 'усл. с']]);
    // The later imported row repeats the same source experiment number, unlike a valid repeat experiment.
    const options = [['','Выберите строку'], ...[...copy].reverse().map(t => [String(t.row),'Строка ' + t.row])];
    const [duplicateField, duplicateInput] = field('sugar-duplicate','Какую строку исключить как повторную копию опыта?',options);
    const [incompleteField, incompleteInput] = field('sugar-missing','Какую строку исключить из-за пропуска?',options);
    const repair = button('Восстановить запись', () => {
      if (fix.value !== 'model-time') {
        explain(feedback, 'Температура записана в градусах. Время здесь условное: журнал показывает результат учебной модели, а не показание настоящего секундомера.', false);
        return;
      }
      const corrected = makeTable(true,false);
      records.replaceWith(corrected);
      records = corrected;
      fix.disabled = true;
      repair.disabled = true;
      cleanup.hidden = false;
      explain(feedback, 'Единица восстановлена: условные секунды.', true);
    });
    const cleanFeedback = status();
    const clean = button('Отметить исключённые строки', () => {
      if (duplicateInput.value !== String(duplicate.row)) {
        explain(cleanFeedback,'Найдите повторную копию по номеру опыта. Оригинальную строку оставьте, её повтор внизу исключите.',false);
        return;
      }
      if (incompleteInput.value !== String(incomplete.row)) {
        explain(cleanFeedback,'Найдите строку, где неизвестно, размешивали воду или нет. Не подставляйте «нет» вместо пропуска.',false);
        return;
      }
      const cleaned = makeTable(true,true);
      records.replaceWith(cleaned);
      records = cleaned;
      duplicateInput.disabled = true;
      incompleteInput.disabled = true;
      clean.disabled = true;
      comparison.hidden = false;
      explain(cleanFeedback,'Повтор и строка с пропуском исключены из сравнения. Физический журнал не изменился.',true);
    });
    const cleanup = element('div');
    cleanup.hidden = true;
    cleanup.append(element('p','Проверьте номера опытов и заполненность полей. Отметьте отдельно повторную и неполную строки копии; оригиналы останутся в журнале.'),
      grid(duplicateField,incompleteField),clean,cleanFeedback);
    const suitable = rows.some(a => rows.some(b => a.mixing === b.mixing && a.temperature !== b.temperature));
    if (!suitable) {
      comparison.append(tile('Пары для проверки пока нет',
        'Вернитесь к опыту. Оставьте размешивание таким же, как в любой записанной строке, но измените температуру. Так в новой паре изменится только один параметр.'));
    } else {
      const sampleOptions = [['','Выберите опыт'], ...rows.map(t => [String(t.n), '№ ' + t.n + ' · ' + pretty(t.temperature) + ' °C · размешивание: ' + stirred(t.mixing).toLowerCase()])];
      const [aField, a] = field('sugar-a','Первая запись',sampleOptions);
      const [bField, b] = field('sugar-b','Вторая запись',sampleOptions);
      const pairStatus = status();
      comparison.append(element('p','Выберите две записи, где размешивание одинаковое, а температура различается.'),
        grid(aField,bField), button('Сравнить записи', () => {
          const left = rows.find(t => String(t.n) === a.value);
          const right = rows.find(t => String(t.n) === b.value);
          if (!left || !right || left === right) {
            explain(pairStatus,'Выберите две разные записи из журнала.',false);
            return;
          }
          if (left.mixing !== right.mixing || left.temperature === right.temperature) {
            explain(pairStatus,'Проверьте оба столбца: размешивание должно совпадать, температура — нет.',false);
            return;
          }
          const [cool, warm] = [left,right].sort((x,y) => x.temperature - y.temperature);
          const delta = cool.duration - warm.duration;
          const difference = delta > 0 ? ' В более тёплой воде модель показала на ' + pretty(delta) + ' усл. с меньше.'
            : delta === 0 ? ' В округлённых данных время одинаково.' : ' В данных журнала более тёплая вода показала большее время; повторите опыт и проверьте запись.';
          const statement = 'Опыты № ' + cool.n + ' и № ' + warm.n + ': ' + pretty(cool.temperature) + ' и ' + pretty(warm.temperature)
            + ' °C при одинаковом размешивании; время ' + pretty(cool.duration) + ' и ' + pretty(warm.duration) + ' усл. с.' + difference;
          explain(pairStatus,statement,true);
          ctx.complete({summary:'В копии восстановлена единица времени: усл. с. ' + statement,
            artifact:{task:'repair-and-compare',repairedTrial:damaged.n,unit:'условная секунда',
              excludedCopyRows:[{row:duplicate.row,reason:'duplicate'},{row:incomplete.row,reason:'missing-mixing'}],comparedTrials:[cool.n,warm.n],
              temperaturesC:[cool.temperature,warm.temperature],timesModelSeconds:[cool.duration,warm.duration],mixing:cool.mixing}});
        }), pairStatus);
    }
    host.append(records,fixField,repair,feedback,cleanup,comparison);
  }
};

const materialLabels = {wood:'Дерево (сосна)',plastic:'Пластик (полипропилен)',metal:'Металл (алюминий)'};
const materials = Object.entries(materialLabels);
const edges = Array.from({length:13},(_,i) => 2 + i * 0.5);

const cubes = {
  title: 'От контрпримера к фильтру',
  concept: 'Контрпример, условие фильтра, проверка на новых данных',
  intro: 'Проверьте правило «все большие кубики из сосны тонут». Большим здесь считаем кубик с ребром от 6 см. Затем настройте фильтр, который отберёт плавающие кубики, и испытайте его.',
  mount(host, ctx) {
    host.replaceChildren();
    priorResult(host, ctx);
    const rows = journalRows(ctx.trials).flatMap(t => {
      const material = t.settings.material;
      const edge = number(t.settings.edge);
      const density = measureNumber(t,'Плотность материала');
      const result = modelMeasure(t,'Результат');
      return Object.hasOwn(materialLabels,material) && edge >= 2 && edge <= 8 && density > 0 &&
        (result === 'тонет' || result.startsWith('плавает')) ? [{n:t.n,material,edge,density,result}] : [];
    });
    if (rows.length) host.append(table(['Опыт','Материал','Ребро','Плотность','Что произошло'],rows.map(t =>
      [t.n,materialLabels[t.material],pretty(t.edge) + ' см',pretty(t.density) + ' г/см³',t.result]), 'Проверенные кубики из журнала'));
    const isProof = t => t.material === 'wood' && t.edge >= 6 && t.result.startsWith('плавает');
    if (!rows.some(isProof)) {
      host.append(tile('Нужен большой кубик из сосны',
        'Вернитесь к физическому опыту. Выберите дерево (сосна), задайте ребро не меньше 6 см и внесите наблюдение в журнал. Затем решите, опровергает ли оно исходное правило.'));
      return;
    }
    const [proofField, proof] = field('cube-proof','Какой опыт опровергает правило?',
      [['','Выберите опыт'], ...rows.map(t => [String(t.n),'№ ' + t.n + ' · ' + materialLabels[t.material] + ' · ' + pretty(t.edge) + ' см'])]);
    const [columnField, column] = field('cube-column','Столбец для фильтра',
      [['','Выберите столбец'],['edge','Ребро'],['mass','Масса'],['density','Плотность материала']]);
    const [operatorField, operator] = field('cube-operator','Знак сравнения',
      [['','Выберите знак'],['<','Меньше (<)'],['>','Больше (>)'],['=','Равно (=)']]);
    const [thresholdField, threshold] = field('cube-threshold','Значение для сравнения',
      [['','Выберите значение'],['0.5','0,5'],['1','1'],['6','6']]);
    const [materialField, material] = field('cube-material','Материал пробного кубика',[['','Выберите материал'], ...materials]);
    const [edgeField, edge] = field('cube-edge','Ребро пробного кубика',[['','Выберите ребро'], ...edges.map(n=>[String(n),pretty(n) + ' см'])]);
    const hasUnseen = materials.some(([key]) => edges.some(n => !rows.some(t => t.material === key && t.edge === n)));
    const feedback = status();
    const [predictionField, prediction] = field('cube-prediction','Что должен сделать ваш фильтр?',
      [['','Сделайте прогноз'], ['keep','Оставить: кубик плавает'], ['discard','Не включать: кубик тонет']]);
    const check = button('Запустить контрольный опыт', () => {
      const evidence = rows.find(t => String(t.n) === proof.value);
      if (!evidence || !isProof(evidence)) {
        explain(feedback,'Контрпример должен быть из сосны, иметь ребро от 6 см и плавать. Найдите такую строку.',false);
        return;
      }
      if (![column.value,operator.value,threshold.value].every(Boolean)) {
        explain(feedback,'Соберите фильтр: выберите столбец, знак и значение.',false);
        return;
      }
      if (column.value !== 'density' || operator.value !== '<' || threshold.value !== '1') {
        explain(feedback,'Посмотрите на столбец плотности: у плавающих кубиков она меньше плотности воды (1 г/см³). Размер сам по себе не разделяет результаты.',false);
        return;
      }
      if (!material.value || !edge.value || !prediction.value) {
        explain(feedback,'Выберите материал, размер и сделайте прогноз фильтра.',false);
        return;
      }
      const testEdge = number(edge.value);
      const seen = rows.some(t => t.material === material.value && t.edge === testEdge);
      if (seen && hasUnseen) {
        explain(feedback,'Такая пара материала и размера уже есть в журнале. Возьмите любую ещё не проверенную пару.',false);
        return;
      }
      const observation = ctx.compute({material:material.value,edge:testEdge});
      const density = measureNumber(observation,'Плотность материала');
      const outcome = modelMeasure(observation,'Результат');
      const keep = density < 1;
      const floats = outcome.startsWith('плавает');
      if (!Number.isFinite(density) || (outcome !== 'тонет' && !floats) || keep !== floats) {
        explain(feedback,'Результат модели не удалось сопоставить с фильтром. Попробуйте выбрать другой кубик.',false);
        return;
      }
      const tested = 'Кубик: ' + materialLabels[material.value] + ', ребро ' + pretty(testEdge) + ' см, плотность ' + pretty(density)
        + ' г/см³. Симуляция: ' + outcome + '.';
      if ((prediction.value === 'keep') !== keep) {
        explain(feedback,'Сверьте прогноз: ' + tested + ' Фильтр оставляет только строки с плотностью меньше 1 г/см³.',false);
        return;
      }
      const matched = rows.filter(t => t.density < 1).map(t => t.n);
      explain(feedback,tested + (keep ? ' Фильтр оставляет этот кубик.' : ' Фильтр не включает этот кубик.')
        + ' В журнале фильтр оставляет записи: ' + matched.map(n=>'№ ' + n).join(', ') + '.',true);
      ctx.complete({summary:'Опыт № ' + evidence.n + ' опроверг правило о больших сосновых кубиках. Проверен фильтр «плотность < 1 г/см³». ' + tested,
        artifact:{task:'counterexample-and-filter',counterexampleTrial:evidence.n,densityThreshold:1,operator:'<',
          keptTrials:matched,validation:{material:material.value,edgeCm:testEdge,density,outcome,seen,kept:keep}}});
    });
    host.append(proofField,element('p','Соберите правило отбора: выберите столбец, знак и порог. Порог задаётся в единицах выбранного столбца.'),
    grid(columnField,operatorField,thresholdField),element('p',hasUnseen
      ? 'Для проверки возьмите пару «материал + размер», которой ещё не было в журнале.'
      : 'В журнале уже есть все варианты. Повторите один из опытов для контрольной проверки.'),
    grid(materialField,edgeField,predictionField),check,feedback);
  }
};

export const materialsInfo = {2:boats,5:sugar,9:cubes};
