import { machine, commands, instruction } from './ball-machine.js';
import { illustration, icon } from './ball-art.js';
import { labs } from './lab-motion.js?v=orbit-1';

const frames = [
  [
    'Пропала страница!',
    'После сбоя в атласе остались всего два слова — «скорость» и «угол». Как бросить мяч подальше? Следующей команде нужны наши измерения.',
    'Что такое скорость?',
  ],
  [
    'Момент старта',
    'Начальная скорость показывает, как быстро мяч движется в момент броска. Скорость измеряем в метрах в секунду (м/с). Чем длиннее стрелка, тем быстрее старт.',
    'А угол?',
  ],
  [
    'Куда направить мяч?',
    'Угол отсчитывают от горизонтальной линии до стрелки броска. При 90° мяч полетит прямо вверх. А если наклонить стрелку?',
    'Как сравнить броски?',
  ],
  [
    'Меняем что-то одно',
    'Скорость оставим прежней, изменим угол. Пунктир — путь мяча, его траектория. Дальность измеряем по земле. Здесь воздух не тормозит мяч, а старт и финиш на одной высоте.',
    'Сделать прогноз',
  ],
];
const names = {
  angle: 'Задать угол',
  speed: 'Задать скорость',
  throw: 'Бросить мяч',
  measure: 'Измерить дальность',
  record: 'Записать результат',
};
const bank = ['throw', 'speed', 'record', 'angle', 'measure'];
const unit = (op) => (op === 'angle' ? '°' : ' м/с');
const describe = ({ op, value }) => names[op] + (value != null ? ' ' + value + unit(op) : '');
const distance = (t) =>
  t.measurements?.find((m) => m?.label === 'Дальность')?.value ??
  String(t.summary || '').match(/\d+(?:[.,]\d+)? м(?=\s|$|[.,])/u)?.[0] ??
  '—';
const codeText = (t) => (Array.isArray(t.program) ? t.program.map(describe).join(' → ') : '');
export function ballEvidence(trials, esc) {
  const lines = trials
    .map((t, i) =>
      codeText(t)
        ? `<p>№${i + 1} · ${esc(codeText(t))} · <strong>${esc(distance(t))}</strong>${t.reason ? '<br>' + esc(t.reason) : ''}</p>`
        : '',
    )
    .join('');
  return lines
    ? `<details class="puzzle-fold"><summary>Программы ЛУМЫ и измерения</summary>${lines}</details>`
    : '';
}

const button = (id, label, style = 'button-secondary') =>
  `<button type="button" class="${style}" data-ball="${id}">${label}</button>`;
const primary = (id, label) => button(id, label, 'button-primary');
const title = (text) => `<h2 id="physics-title" tabindex="-1">${text}</h2>`;
const reading = (t, esc) => `${esc(t.settings.angle)}° · ${esc(t.settings.speed)} м/с`;
const question = 'Долетит до 10 метров?';
const initial = ['Меньше 10 м', 'Ровно 10 м', 'Больше 10 м'];
const relative = ['Ближе', 'Так же далеко', 'Дальше'];
const validSettings = (t) =>
  t?.settings &&
  labs[1].controls.every(
    (c) => Number.isFinite(t.settings[c.id]) && t.settings[c.id] >= c.min && t.settings[c.id] <= c.max,
  );

export function mountBall({
  d,
  save,
  escape: esc,
  coach,
  resetCoachHelp,
  clearLab,
  clearPuzzle,
  conditions,
  play,
  recorded,
}) {
  const $ = (selector) => document.querySelector(selector);
  const root = $('#physics-view');
  const listeners = new AbortController();
  if (d.conclusion == null && d.saved?.conclusion) $('#conclusion').value = d.saved.conclusion;
  $('#station-journal [data-switch-part="game"]').textContent = 'Дополнительно · Код от сейфа →';
  const latest = () => d.trials.at(-1);
  const series = () => d.trials.filter((t) => validSettings(t) && t.settings.speed === 12);
  const angles = () => new Set(series().map((t) => t.settings.angle));
  // Use the last comparable pair, even after a separate test of speed.
  function safeTrials() {
    const bySpeed = new Map();
    let end = 0;
    d.trials.forEach((t, i) => {
      if (!validSettings(t) || distance(t) === '—') return;
      const prev = bySpeed.get(t.settings.speed);
      if (prev && prev.settings.angle !== t.settings.angle && distance(prev) !== distance(t)) end = i + 1;
      bySpeed.set(t.settings.speed, t);
    });
    return d.trials.slice(0, end);
  }
  const complete = () => angles().size >= 3;
  const canSave = () => complete() || Boolean(d.saved) || d.trials.filter((t) => !t.program).length >= 2;
  // Only the editor is durable. Never resume a running program or replay a write.
  const pending = d.forecast && validSettings({ settings: d.values });
  const f = (d.flight ??= {
    phase: pending ? 'plan' : validSettings(latest()) ? 'result' : 'comic',
    frame: 0,
    order: [],
    reason: '',
    ...(pending ? { extra: 'legacy', settings: { ...d.values } } : {}),
  });
  let timer,
    runner,
    busy = false,
    auto = false,
    part;
  function mode() {
    if (f.extra === 'legacy' || f.extra === 'repeat') return f.extra;
    if (complete()) return f.extra || 'angle';
    if (!angles().has(25)) return 'first';
    if (!angles().has(45)) return 'second';
    return 'third';
  }
  function reference() {
    if (f.extra === 'legacy') return null;
    return complete() || f.extra === 'repeat' ? latest() : series().at(-1);
  }
  function prepare(extra) {
    f.extra = extra;
    const prev = reference()?.settings;
    f.settings = {
      angle: mode() === 'first' ? 25 : mode() === 'second' ? 45 : (prev?.angle ?? 45),
      speed: prev?.speed ?? 12,
    };
    f.reason = '';
  }
  if (!f.settings) prepare();
  function stop() {
    clearTimeout(timer);
    clearLab();
    runner = null;
    busy = auto = false;
  }
  function go(phase) {
    stop();
    f.phase = phase;
    save();
    render();
    focusStep();
  }
  function focusStep() {
    $('#physics-title').focus({ preventScroll: true });
    const anchor = $('.station-coach').hidden ? root : $('.station-coach');
    if (anchor.getBoundingClientRect().top < 0 || root.getBoundingClientRect().bottom > innerHeight)
      anchor.scrollIntoView({ block: 'start' });
  }
  function hint() {
    if (f.phase === 'comic') return 'Нажмите на мятную кнопку, чтобы продолжить.';
    if (f.phase === 'plan')
      return 'Прогноз — ваша догадка до опыта. Выберите вариант или напишите свой. Угадывать точно не обязательно.';
    if (f.phase === 'code')
      return 'Сначала задайте оба условия в любом порядке. После броска измерьте дальность, затем запишите её. Нажмите на команду в программе, чтобы убрать её.';
    return 'Откройте журнал и сравните строки с одинаковой скоростью. Какие числа подтверждают вашу догадку?';
  }
  function render() {
    resetCoachHelp();
    $('.station-coach').hidden = f.phase === 'comic';
    root.dataset.flight = f.phase;
    if (f.phase === 'comic') {
      const [heading, body, next] = frames[f.frame];
      root.innerHTML = `<div class="bl-comic"><div class="bl-copy">
     <div class="eyebrow">ЛУМА / Кадр 0${f.frame + 1} из 04</div>${title(heading)}
     <p>${body}</p><div class="bl-row">${f.frame ? button('back', '← Назад', 'text-link') : ''}${primary('next', (f.frame === 3 && f.returnTo ? 'К опыту' : next) + ' →')}</div>
     ${button('skip', f.returnTo ? 'Вернуться к опыту' : 'Сразу к прогнозу', 'text-link')}</div>
     ${illustration(f.frame, { angle: f.frame === 1 ? 17 : 52, speed: f.frame === 1 ? 22 : 12 })}</div>`;
      return;
    }
    root.innerHTML =
      '<div class="bl-studio"><div id="bl-console"></div><div id="model-result" class="bl-stage"></div></div>';
    if (f.phase === 'plan') plan();
    else if (f.phase === 'code') editor();
    else result(true);
  }
  function diagram(settings) {
    $('#model-result').innerHTML = illustration(-1, settings);
  }
  const bar = (label) =>
    `<div class="bl-row bl-top"><span class="eyebrow">${label}</span>${button('theory', 'Комикс ↗', 'text-link')}</div>`;
  function plan() {
    const m = mode(),
      ref = reference(),
      choices = ref ? relative : initial;
    const control = ['third', 'angle'].includes(m) ? 'angle' : m === 'speed' ? 'speed' : null;
    const { angle, speed } = f.settings;
    const messages = {
      legacy: 'Сохранил ваши условия и прогноз. Соберите программу, чтобы проверить догадку.',
      first: 'Я жду команды для первого броска. Обсудите, чего вы ждёте от мяча при таких условиях.',
      second: 'Увеличим угол до 45°. Скорость оставим прежней, чтобы проверить только влияние угла.',
      third:
        'Предложите по углу и договоритесь, какой проверить. По двум броскам нельзя судить обо всех углах.',
      angle: 'Измените только угол. Сравним дальность при той же скорости.',
      speed: 'Теперь оставим угол прежним. Как изменится дальность при другой скорости?',
      repeat: 'Проверим, повторится ли результат с теми же условиями.',
    };
    coach('curious', messages[m]);
    const c = labs[1].controls.find((c) => c.id === control);
    $('#bl-console').innerHTML = `${bar('Опыт ' + (d.trials.length + 1) + ' / Прогноз')}
    ${title(m === 'third' ? 'Ваш угол' : m === 'speed' ? 'Выберите скорость' : ref ? 'Сравните броски' : m === 'legacy' ? 'Ваш прогноз' : question)}
    ${ref ? `<p class="bl-prev">Было · ${reading(ref, esc)} → <strong>${esc(distance(ref))}</strong></p>` : ''}
    <div class="bl-params"><span>Угол <b id="bl-angle">${angle}°</b></span><span>Скорость <b id="bl-speed">${speed} м/с</b></span></div>
    ${c ? `<label class="bl-slider">${c.label} <input aria-label="${c.label}" type="range" id="bl-control" min="${c.min}" max="${c.max}" value="${f.settings[control]}" data-param="${control}"></label>` : ''}
    ${m === 'third' ? `<label>Почему выбрали этот угол?<input id="bl-why" maxlength="300" required placeholder="Хотим проверить…" value="${esc(f.reason)}"></label>` : ''}
    <fieldset><legend>${ref ? 'Куда мяч упадёт по сравнению с прошлым броском?' : 'Выберите прогноз или напишите свой'}</legend>
    <div class="bl-options">${choices.map((v, i) => `<button data-guess="${i}" aria-pressed="${d.forecast === v}">${v}</button>`).join('')}</div>
    <input id="bl-forecast" aria-label="Свой прогноз" maxlength="300" placeholder="Своя догадка…" value="${esc(d.forecast)}"></fieldset>
    <div class="bl-row">${primary('code', f.order.length ? 'К программе →' : 'Собрать программу →')}${latest() ? button('last', 'К результату', 'text-link') : ''}</div>
    <p role="alert" id="bl-error"></p>`;
    diagram(f.settings);
  }
  function checkPlan() {
    const reason = mode() === 'third';
    let error, field;
    if (reason && angles().has(f.settings.angle)) {
      error = 'Выберите новый угол. Мы уже проверили ' + [...angles()].join('° и ') + '°.';
      field = '#bl-control';
    } else if (['angle', 'speed'].includes(mode()) && reference().settings[mode()] === f.settings[mode()]) {
      error = 'Передвиньте ползунок, чтобы изменить условие.';
      field = '#bl-control';
    } else if (reason && !f.reason.trim()) {
      error = 'Объясните, что хотите проверить этим броском.';
      field = '#bl-why';
    } else if (!d.forecast?.trim()) {
      error = 'Сначала выберите прогноз или напишите свой.';
      field = '[data-guess]';
    }
    if (error) {
      $('#bl-error').textContent = error;
      $(field).focus();
      return;
    }
    go('code');
  }
  function editor() {
    $('#bl-console').innerHTML = `${bar('Опыт ' + (d.trials.length + 1) + ' / Программа')}
   ${title('Команды для ЛУМЫ')}
   <div class="bl-row bl-top"><span>${reading(f, esc)}</span>${button('plan', 'Изменить прогноз', 'text-link')}</div>
   <div class="bl-bank">${bank.map((op) => `<button data-add="${op}">${icon(op)}<span>${names[op]}</span></button>`).join('')}</div>
   <div class="bl-row bl-top"><strong>Порядок выполнения</strong>${button('reset', 'Очистить', 'text-link')}</div>
   <ol id="bl-order"></ol>
   <div class="bl-row bl-run">${primary('run', '▶ Запустить')}${button('step', 'По шагам')}${button('stop', 'Остановить')}</div>
   <p role="alert" id="bl-error"></p>`;
    diagram({});
    sequence();
  }
  function sequence() {
    const n = f.order.length;
    root.querySelectorAll('[data-add]').forEach((b) => (b.disabled = f.order.includes(b.dataset.add)));
    $('#bl-order').innerHTML = commands
      .map((_, i) => {
        const op = f.order[i];
        const caption = op ? describe(instruction(op, f.settings)) : '';
        return `<li>${op ? `<button data-remove="${i}" aria-label="Убрать команду ${i + 1}. ${caption}"><b>${i + 1}</b>${icon(op)}<span>${caption}</span> ×</button>` : `<span>${i + 1}</span>`}</li>`;
      })
      .join('');
    $('#bl-error').textContent = '';
    $('[data-ball="stop"]').hidden = true;
    $('[data-ball="reset"]').disabled = !n;
    $('[data-ball="step"]').disabled = $('[data-ball="run"]').disabled = n !== commands.length;
    coach(
      n === 5 ? 'happy' : 'curious',
      n === 5
        ? 'Готов! Я выполню все пять команд по порядку. Нажмите «По шагам», если хотите проверять каждую команду.'
        : 'Нажимайте карточки в нужном порядке. Я выполню команды одну за другой. Это линейный алгоритм.',
    );
  }
  function run(all) {
    if (busy || auto) return;
    if (!runner) {
      runner = machine(f.order.map((op) => instruction(op, f.settings)));
      root.classList.add('bl-running');
      $('#bl-order')
        .querySelectorAll('button')
        .forEach((b, i) => b.setAttribute('aria-label', describe(instruction(f.order[i], f.settings))));
      root.querySelectorAll('#bl-console button:not(.bl-run button)').forEach((b) => (b.disabled = true));
      $('[data-ball="stop"]').hidden = false;
      $('#bl-error').textContent = '';
      resetCoachHelp();
    }
    auto = all;
    advance();
  }
  function advance() {
    const step = runner.step();
    const { index, op, settings, error } = step;
    $('#bl-order [aria-current]')?.removeAttribute('aria-current');
    const row = $('#bl-order').children[index];
    row?.setAttribute('aria-current', 'step');
    if (error) {
      stop();
      root.classList.remove('bl-running');
      editor();
      const bad = $('#bl-order').children[index];
      bad?.classList.add('bl-wrong');
      bad?.querySelector('button').focus({ preventScroll: true });
      $('#bl-error').textContent = 'Шаг ' + (index + 1) + ' · ' + error + ' Записи нет.';
      coach('uncertain', 'Остановился. ' + error + ' Нажмите на выделенную строку, чтобы убрать её.');
      return;
    }
    const messages = {
      angle: 'Угол установлен · ' + settings.angle + '°',
      speed: 'Начальная скорость · ' + settings.speed + ' м/с',
      throw: 'Бросаю мяч. Следите за траекторией!',
      measure: 'Измерил дальность по земле · ' + step.distance,
      record: 'Записываю результат в журнал.',
    };
    coach(op === 'measure' ? 'surprised' : 'thinking', 'Шаг ' + (index + 1) + ' из 5. ' + messages[op]);
    busy = true;
    const next = $('[data-ball="step"]'),
      start = $('[data-ball="run"]');
    next.disabled = start.disabled = true;
    const current = runner;
    function finished() {
      // An interrupted or replaced run cannot write after a late animation callback.
      if (!busy || current !== runner) return;
      busy = false;
      if (step.trial) {
        const ref = reference();
        const t = {
          ...step.trial,
          forecast: d.forecast.trim(),
          conditions: conditions(settings),
          reason: f.reason.trim(),
          ...(ref ? { comparedWith: d.trials.indexOf(ref) + 1 } : {}),
        };
        d.trials.push(t);
        d.values = { ...settings };
        d.forecast = '';
        f.phase = 'result';
        save();
        recorded();
        clearPuzzle();
        runner = null;
        auto = false;
        root.classList.remove('bl-running');
        result(false);
        focusStep();
      } else if (auto) advance();
      else {
        next.disabled = start.disabled = false;
        next.textContent = 'Следующий шаг';
        start.textContent = 'До конца';
        next.focus({ preventScroll: true });
      }
    }
    if (index === 0) $('.station-coach').scrollIntoView({ block: 'start' });
    if (op === 'throw') {
      let landed = false;
      play(
        { ...step.flight, settings, conditions: conditions(settings), forecast: d.forecast },
        step.flight.scene,
        d.trials.length + 1,
        () => {
          if (landed || runner !== current) return;
          landed = true;
          timer = setTimeout(finished, 250);
        },
      );
    } else {
      if (op === 'angle' || op === 'speed') diagram(settings);
      if (op === 'measure')
        $('#model-result').insertAdjacentHTML(
          'beforeend',
          `<p class="bl-readout">Дальность · ${esc(step.distance)}</p>`,
        );
      timer = setTimeout(finished, auto ? 850 : 280);
    }
  }
  function result(restore) {
    const t = latest();
    const ref = d.trials
      .slice(0, -1)
      .reverse()
      .find(
        (prev) =>
          validSettings(prev) &&
          (prev.settings.speed === t.settings.speed || prev.settings.angle === t.settings.angle),
      );
    const count = angles().size;
    let feedback = 'Начнём сравнение углов при скорости 12 м/с. Ваши прошлые записи есть в журнале.';
    if (count === 1) feedback = 'Запись готова! Для сравнения изменим угол и сохраним скорость.';
    if (count === 2) feedback = 'Есть два угла. Придумайте, какой ещё стоит проверить и почему.';
    if (count >= 3)
      feedback = 'Сравните броски при одной скорости. Какой из проверенных углов дал наибольшую дальность?';
    if (ref && ref.settings.speed !== t.settings.speed)
      feedback = 'Угол остался прежним. Сравните дальности при двух скоростях. Подтвердилась ваша догадка?';
    coach('happy', feedback);
    root.dataset.flight = 'result';
    $('#bl-console').innerHTML = `${bar('Опыт ' + d.trials.length + ' / Записано ✓')}
    ${title('Дальность броска')}<p class="bl-distance">${esc(distance(t))}</p>
    <p>${reading(t, esc)}</p>
    <p class="bl-prev">Прогноз · ${esc(t.forecast)}</p>
    ${ref ? `<p class="bl-prev">Для сравнения · ${reading(ref, esc)} → <strong>${esc(distance(ref))}</strong></p>` : ''}
    <div class="bl-row">${complete() ? '<button class="button-primary" data-switch-part="journal">Сравнить и сделать вывод →</button>' : primary('new', mode() === 'third' ? 'Выбрать свой угол →' : 'Следующий опыт →')}</div>
    ${complete() ? `<div class="bl-row">${button('speed', 'Изменить скорость')}${button('angle', 'Изменить угол')}</div>` : ''}
    <div class="bl-row">${button('repeat', 'Повторить как новый опыт', 'text-link')}</div>`;
    $('#model-result .bl-readout')?.remove();
    if (restore) play(t, labs[1].compute(t.settings).scene, d.trials.length);
    const fallback = $('#model-result .lab-fallback');
    if (fallback.querySelector('animateMotion')) {
      fallback.insertAdjacentHTML('afterend', button('replay2d', 'Повторить полёт', 'text-link'));
    }
  }
  function journal() {
    const peak = Math.max(1, ...d.trials.map((t) => parseFloat(String(distance(t)).replace(',', '.')) || 0));
    $('#research-journal').innerHTML = d.trials.length
      ? `<div class="bl-table">
   <div><span>№</span><span>Угол</span><span>м/с</span><span>Дальность</span></div>
   ${d.trials
     .map((t, i) => {
       const length = parseFloat(String(distance(t)).replace(',', '.')) || 0;
       return `<details><summary><span>${i + 1}</span><span>${esc(t.settings?.angle ?? '—')}°</span><span>${esc(t.settings?.speed ?? '—')}</span><span><strong>${esc(distance(t))}</strong><i style="width:${(100 * length) / peak}%"></i></span></summary>
    <p>Прогноз${t.comparedWith ? ' по сравнению с №' + esc(t.comparedWith) : ''} · ${esc(t.forecast)}</p>${t.reason ? `<p>Зачем · ${esc(t.reason)}</p>` : ''}
    ${codeText(t) ? `<p>Программа · ${esc(codeText(t))}</p>` : ''}
    <p>${esc(t.measurements?.map((x) => x.label + ' ' + x.value).join(' · ') || t.summary)}</p></details>`;
     })
     .join('')}</div><p class="small">Нажмите на строку, чтобы увидеть подробности.</p>`
      : '<p>ЛУМА запишет первый бросок после выполнения программы.</p>';
    $('#station-journal .team-prompt p:last-child').textContent = complete()
      ? 'Один участник называет два броска с одинаковой скоростью, другой сверяет числа. Совпал ли результат с прогнозом? По нескольким броскам нельзя судить обо всех углах.'
      : 'Предложите по углу для третьего броска. Объясните друг другу свой выбор.';
    $('#conclusion-form button').disabled = !canSave();
    $('#conclusion-status').textContent = !canSave()
      ? 'Проверьте три разных угла при скорости 12 м/с.'
      : d.saved
        ? 'В атласе есть сохранённый вывод.'
        : 'Подкрепите вывод числами из журнала.';
  }
  root.addEventListener(
    'click',
    (event) => {
      const b = event.target.closest('button');
      if (!b) return;
      const { ball, guess, add, remove } = b.dataset;
      if (ball === 'replay2d') {
        const svg = $('#model-result .lab-fallback svg');
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) svg.setCurrentTime(0);
      } else if (guess !== undefined) {
        $('#bl-forecast').value = b.textContent;
        $('#bl-forecast').dispatchEvent(new Event('input', { bubbles: true }));
      } else if (add || remove !== undefined || ball === 'reset') {
        if (add) f.order.push(add);
        else if (remove !== undefined) f.order.splice(Number(remove), 1);
        else f.order = [];
        sequence();
        save();
        const focus = f.order.length === 5 ? $('[data-ball="run"]') : $('[data-add]:not(:disabled)');
        focus?.focus({ preventScroll: true });
      } else if (ball === 'theory') {
        f.returnTo = f.phase;
        f.frame = 0;
        go('comic');
      } else if (ball === 'back') {
        f.frame--;
        go('comic');
      } else if (ball === 'next' && f.frame < 3) {
        f.frame++;
        go('comic');
      } else if (ball === 'skip' || ball === 'next') {
        const dest = f.returnTo || 'plan';
        delete f.returnTo;
        go(dest);
      } else if (ball === 'code') checkPlan();
      else if (ball === 'plan') go('plan');
      else if (ball === 'stop') {
        root.classList.remove('bl-running');
        go('code');
      } else if (ball === 'last') go('result');
      else if (ball === 'run' || ball === 'step') run(ball === 'run');
      else if (['new', 'angle', 'speed', 'repeat'].includes(ball)) {
        d.forecast = '';
        prepare(ball === 'new' ? null : ball);
        if (ball === 'repeat') f.settings = { ...latest().settings };
        go('plan');
      }
    },
    { signal: listeners.signal },
  );
  root.addEventListener(
    'input',
    ({ target }) => {
      const param = target.dataset.param;
      if (param) {
        f.settings[param] = Number(target.value);
        $('#bl-' + param).textContent = target.value + unit(param);
        if ($('#bl-why')) $('#bl-why').value = f.reason = '';
        $('#bl-forecast').value = '';
        diagram(f.settings);
      } else if (target.id === 'bl-why') f.reason = target.value;
      else if (target.id !== 'bl-forecast') return;
      d.forecast = $('#bl-forecast').value;
      root
        .querySelectorAll('[data-guess]')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === d.forecast)));
      $('#bl-error').textContent = '';
      save();
    },
    { signal: listeners.signal },
  );
  return {
    hint,
    safeTrials,
    canSave,
    show(next) {
      if (part === next) return;
      part = next;
      stop();
      root.classList.remove('bl-running');
      $('.station-coach').hidden = false;
      if (next === 'physics') render();
      else if (next === 'journal') journal();
    },
    dispose() {
      listeners.abort();
      stop();
      root.classList.remove('bl-running');
      delete root.dataset.flight;
      $('.station-coach').hidden = false;
    },
  };
}
