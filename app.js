import { mountBall, ballEvidence } from './ball-station.js';
import { sky, plotRoute, components, questions, stationNames, glyph } from './orbit-ui.js?v=orbit-1';
import { experimentView, journalView, readings, comparison, modelView } from './station-view.js?v=orbit-1';
import { quests } from './quest.js?v=orbit-1';
import { createLore, portrait } from './lore.js?v=comic-2';
import { motionPuzzles } from './puzzles-motion.js?v=orbit-1';
import { materialsPuzzles } from './puzzles-materials.js?v=orbit-1';
import { shadowPuzzles } from './puzzles-shadow.js?v=orbit-1';
import { forecastGuide } from './forecast.js?v=dual-mission-1';
import { mountAiReview, reviewHistory } from './ai-review.js?v=review-history-1';
import { stationLore } from './station-lore.js?v=dual-mission-1';
import { stationTheory } from './station-theory.js?v=atlas-story-1';
import { labs as motionLabs } from './lab-motion.js?v=orbit-1';
import { labs as materials } from './lab-materials.js?v=orbit-1';
const informatics = { ...motionPuzzles, ...materialsPuzzles, ...shadowPuzzles };
const labs = { ...motionLabs, ...materials },
  ids = [1, 2, 3, 4, 5, 6, 9, 10];
const $ = (s) => document.querySelector(s),
  escape = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
const key = 'zov-zemli-expedition-v3',
  obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
let state;
try {
  state = obj(JSON.parse(localStorage.getItem(key)));
} catch {
  state = {};
}
state.drafts = obj(state.drafts);
state.story = obj(state.story);
let active = null,
  hero,
  lore,
  timer,
  labView,
  viewToken = 0,
  currentPart = 'physics',
  puzzleState = null;
let ball;
let coachHelp = false;
const activities = ['physics', 'game', 'journal'];
const shortQuestions = {
  1: ['Как далеко улетит мяч при этой скорости и угле?', 'Мяч улетит дальше, чем в прошлом опыте?'],
  2: ['Что будет с пластилином?', 'Что произойдёт теперь?'],
  3: ['Сколько времени займут 10 полных колебаний?', 'Как изменится время десяти качаний?'],
  4: ['Тень будет больше фигурки?', 'Как изменится высота тени?'],
  5: ['В каком стакане сахар растворится быстрее?', 'Как изменится время растворения во втором стакане?'],
  6: ['Кто первым доберётся до верха?', 'Кто финиширует первым в новых условиях?'],
  9: ['Кубик утонет или будет плавать?', 'Что будет с этим кубиком?'],
  10: ['Какой путь шарик пройдёт по столу?', 'Теперь шарик по столу прокатится дальше или ближе?'],
};
const gameHelp = {
  1: 'Сравни метры на карточках. Код берётся из угла самого дальнего броска.',
  2: 'Нужны два разных значка. Смотри, сколько граммов выдержала лодка.',
  3: 'Край справа и край слева чередуются. Между ними груз всегда проходит центр.',
  4: 'Сверь полоску слева направо: 1 тёмная клетка, 0 светлая.',
  5: 'Смотри на два значка: градусы должны измениться, а ложка остаться как была.',
  6: 'Одна стрелка — переход на соседнюю точку. Работают и стрелки клавиатуры.',
  9: 'Нажми «Испытать в воде» и посмотри, где остановится кубик: у поверхности или на дне.',
  10: 'Найди расстояние на линейке от нуля. Если измерение округлено, используй число на карточке.',
};
function coach(mood, message) {
  const face = $('#station-coach-face'),
    line = $('#station-coach-copy');
  if (!face || !line) return;
  const allowed = ['curious', 'thinking', 'uncertain', 'surprised', 'happy'];
  const state = allowed.includes(mood) ? mood : 'curious';
  if (face.dataset.mood !== state) {
    face.dataset.mood = state;
    face.innerHTML = portrait(true, state);
  }
  if (message && line.textContent !== message) line.textContent = message;
}
function resetCoachHelp() {
  coachHelp = false;
  const hint = $('#station-coach-hint'),
    btn = $('#station-coach-button');
  hint.hidden = true;
  hint.textContent = '';
  btn.setAttribute('aria-expanded', 'false');
}
function helpText() {
  if (ball && currentPart === 'physics') return ball.hint();
  const q = quests[active],
    d = draft(active);
  if (ball && currentPart === 'game' && !puzzleState) return 'Проведите два опыта с одной скоростью, меняя угол.';
  if (currentPart === 'game') return gameHelp[active];
  if (currentPart === 'journal')
    return d.trials.length < 2
      ? 'Чтобы сравнить результаты, нужны хотя бы два запуска.'
      : 'Напиши: «Мы изменили… и увидели…». Назови одно число из опыта.';
  const values = currentValues(active, d);
  const hint = forecastGuide(active, values, d.trials.at(-1)?.settings ?? null);
  return d.trials.length ? hint.question : q.hint + ' Выбери догадку и нажми «Провести опыт».';
}
let pendingPreview;
function clearLab() {
  clearTimeout(pendingPreview);
  viewToken++;
  labView?.dispose();
  labView = null;
}
function clearPuzzle() {
  puzzleState?.controller.abort();
  puzzleState?.cleanup?.();
  puzzleState = null;
}
const panel = $('#panel');
const dataQuestions = {
  1: 'При одинаковой скорости расположите результаты по дальности. Какой угол дал максимум из проверенных?',
  2: 'Найдите пару опытов с одним и тем же грузом и разной шириной. Что изменилось в результате?',
  3: 'Подберите пары опытов отдельно для длины, массы и места. В каких парах изменилось время десяти колебаний?',
  4: 'Сравните опыты с одной и той же лампой и стеной. Как меняется отношение высоты тени к высоте фигурки?',
  5: 'Сравните две пары опытов: в одной меняйте только температуру, в другой только перемешивание. Что меняется на условной шкале?',
  6: 'Сравните времена при неподвижных и работающих эскалаторах. Отдельно отметьте случай, когда участник не дошёл до верха.',
  9: 'Найдите две строки для одного материала и разных размеров. Меняются ли масса, плотность и результат одинаковым образом?',
  10: 'Расположите записи по высоте горки. Сравните только расстояния по столу: какую закономерность видно?',
};
function toast(s) {
  const e = $('#toast');
  e.textContent = s;
  e.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (e.hidden = true), 3200);
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    $('#save-note').textContent = 'Автосохранение недоступно. Скачайте данные из атласа до закрытия страницы.';
    return false;
  }
}
const loadedDrafts = new WeakSet();
function draft(n) {
  const d = obj(state.drafts[n]);
  state.drafts[n] = d;
  if (!loadedDrafts.has(d)) {
    loadedDrafts.add(d);
    d.values = obj(d.values);
    // In older builds, moving a control could mutate the last trial's settings.
    // Its printed conditions are the original snapshot used to compute that trial.
    const migrate = (list) =>
      (Array.isArray(list) ? list : [])
        .filter((x) => x && typeof x === 'object')
        .slice(n === 1 ? 0 : -50)
        .map((t) => {
          const settings = { ...obj(t.settings) },
            conditions = Array.isArray(t.conditions) ? t.conditions : [];
          for (const c of labs[n].controls) {
            const value = conditions.find((x) => x?.label === c.label)?.value;
            if (typeof value !== 'string') continue;
            if (c.type === 'select') {
              const option = c.options.find((o) => o.label === value);
              if (option) settings[c.id] = option.value;
            } else {
              const numeric =
                c.unit && value.endsWith(' ' + c.unit) ? value.slice(0, -c.unit.length - 1) : !c.unit ? value : '';
              if (/^-?\d+(?:[,.]\d+)?$/.test(numeric))
                settings[c.id] = valid(c, Number(numeric.replace(',', '.')));
            }
          }
          return { ...t, settings: Object.keys(settings).length ? settings : null };
        });
    d.trials = migrate(d.trials);
    if (d.saved && typeof d.saved === 'object') d.saved.trials = migrate(d.saved.trials);
  }
  return d;
}
const pad = (n) => String(n).padStart(2, '0');
const fmt = (c, v) =>
  c.type === 'select'
    ? (c.options.find((o) => String(o.value) === String(v))?.label ?? v)
    : String(v).replace('.', ',') + (c.unit ? ' ' + c.unit : '');
function valid(c, v) {
  if (c.type === 'select') return c.options.find((o) => String(o.value) === String(v))?.value ?? c.value;
  const n = Number(v ?? c.value);
  return Number.isFinite(n) ? Math.min(c.max, Math.max(c.min, n)) : c.value;
}
function control(c, i, v) {
  const tag =
    c.type === 'select'
      ? '<select id="research-control-' +
        i +
        '" data-control="' +
        escape(c.id) +
        '">' +
        c.options
          .map(
            (o) =>
              '<option value="' +
              escape(o.value) +
              '"' +
              (String(v) === String(o.value) ? ' selected' : '') +
              '>' +
              escape(o.label) +
              '</option>',
          )
          .join('') +
        '</select>'
      : '<input type="range" id="research-control-' +
        i +
        '" data-control="' +
        escape(c.id) +
        '" data-out="value-' +
        i +
        '" min="' +
        c.min +
        '" max="' +
        c.max +
        '" step="' +
        (c.step ?? 1) +
        '" value="' +
        escape(v) +
        '">';
  return (
    '<label class="field" for="research-control-' +
    i +
    '"><span>' +
    escape(c.label) +
    (c.type !== 'select' ? ': <output id="value-' + i + '">' + escape(fmt(c, v)) + '</output>' : '') +
    '</span>' +
    tag +
    '</label>'
  );
}
function closeMenu() {
  const h = $('#site-header');
  h.classList.remove('is-menu-open');
  h.dataset.menuOpen = 'false';
  $('[data-menu-toggle]').setAttribute('aria-expanded', 'false');
}
const core = ids.filter((i) => i !== 5);
const restored = () => core.every((i) => draft(i).saved?.conclusion?.trim());
// Old saves have no last location. Keep a partial introduction, otherwise offer the open map.
function destination() {
  const { place, contact, introSeen } = state.story;
  const match = /^station-(\d+)(?:\/(game|journal))?$/.exec(place);
  if (match && ids.includes(Number(match[1]))) {
    const id = Number(match[1]);
    const part = match[2] || 'physics';
    const section = { physics: 'Опыт', game: 'Игра', journal: 'Журнал' }[part];
    return { id, part, label: section + ' · № ' + String(id).padStart(2, '0') + ' · ' + stationNames[id] };
  }
  if (place === 'finale' && restored()) return { page: 'finale', label: 'Финал экспедиции' };
  if (place !== 'route' && contact && !introSeen) {
    const scenes = new Map([
      ['2038', 'Земля 2.0'],
      ['2045', 'Записи ЛУМЫ'],
      ['2048', 'Письмо для вас'],
      ['school', 'Приглашение'],
      ['origin', 'Земля 2.0'],
      ['labs', 'Лаборатории'],
      ['fault', 'Сбой обновления'],
      ['signal', 'Дешифратор'],
      ['crew', 'План опыта'],
      ['program', 'Первая программа'],
      ['map', 'Выход на карту'],
    ]);
    return { label: 'Пролог · ' + (scenes.get(contact.scene) || 'Связь с ЛУМОЙ') };
  }
  if (
    place === 'route' ||
    introSeen ||
    ids.some((i) => draft(i).saved || draft(i).trials.length || draft(i).informatics?.summary)
  )
    return { page: 'route', label: 'Карта станций' };
  return {};
}
function remember(place) {
  if (state.story.place === place) return;
  state.story.place = place;
  save();
}
function cards() {
  const count = core.filter((i) => draft(i).saved).length;
  const digital = core.filter((i) => draft(i).informatics?.summary).length;
  $('#home-status-progress').textContent = 'Атлас · ' + count + ' из 7';
  $('.progress-track').innerHTML = core
    .map((i) => '<i class="' + (draft(i).saved ? 'ready' : '') + '"></i>')
    .join('');
  const { label } = destination();
  $('#hero-cta').textContent = label ? 'Продолжить экспедицию' : 'Начать экспедицию';
  $('[data-replay]').hidden = !label;
  $('#flight-brief').textContent = label
    ? 'Сохранено · ' + label
    : 'Ваш клуб пригласили в научную экспедицию. Подключитесь к лабораториям вместе с ЛУМОЙ.';
  $('#extra-page').textContent = '№ 05 · дополнительная' + (draft(5).saved ? ' ✓' : '');
  $('#archive-progress').textContent = 'Выводы ' + count + '/7 · Игры ' + digital + '/7';
  $('#route-guide').textContent = restored()
    ? 'Атлас восстановлен. Открой финал или продолжи играть.'
    : count || digital
      ? 'Выбери станцию. № 05 можно пройти дополнительно.'
      : 'Начни с полёта мяча или выбери любую станцию. № 05 — дополнительная.';
  $('#route [data-open="finale"]').hidden = !restored();
  plotRoute(ids, draft, escape);
}
const comparisonChoices = {
  1: ['Мяч улетит дальше.', 'Мяч улетит ближе.', 'Дальность не изменится.'],
  2: ['Предмет останется на поверхности.', 'Вода дойдёт до края лодки.', 'Предмет утонет.'],
  3: ['На 10 качаний уйдёт меньше времени.', 'На 10 качаний уйдёт больше времени.', 'Время не изменится.'],
  4: ['Тень станет выше.', 'Тень станет ниже.', 'Высота тени останется прежней.'],
  5: [
    'Сахар во втором стакане растворится быстрее, чем в прошлом опыте.',
    'Сахар во втором стакане растворится медленнее.',
    'Время не изменится.',
  ],
  6: ['А придёт раньше Б.', 'Б придёт раньше А.', 'Финишируют одновременно.', 'Б не доберётся до верха.'],
  9: ['Кубик будет плавать.', 'Кубик утонет.'],
  10: ['По столу шарик прокатится дальше.', 'По столу шарик прокатится меньше.', 'Путь по столу не изменится.'],
};
function currentValues(id, d) {
  return Object.fromEntries(labs[id].controls.map((c) => [c.id, valid(c, d.values[c.id])]));
}
function forecastChoices(id) {
  if (id === 2 && draft(id).values.shape === 'piece') return ['Кусок останется на поверхности.', 'Кусок утонет.'];
  return draft(id).trials.length ? comparisonChoices[id] : quests[id].predict;
}
function syncForecastPicks(id) {
  const value = $('#forecast')?.value;
  document
    .querySelectorAll('[data-forecast-pick]')
    .forEach((x) =>
      x.setAttribute('aria-pressed', String(forecastChoices(id)[Number(x.dataset.forecastPick)] === value)),
    );
}
function updateForecast(id, d) {
  const question = $('#forecast-question'),
    buttons = $('.forecast-picks'),
    mode = id === 2 && d.values.shape === 'piece' ? 'piece' : d.trials.length ? 'next' : 'first';
  if (id === 2) {
    for (const input of document.querySelectorAll('[data-control="width"],[data-control="cargo"]')) {
      input.closest('.field').hidden = mode === 'piece';
    }
  }
  $('#forecast').placeholder = forecastGuide(id, currentValues(id, d), d.trials.at(-1)?.settings ?? null).starter;
  question.textContent = shortQuestions[id][d.trials.length ? 1 : 0];
  if (mode === 'piece') question.textContent = 'Что произойдёт со сплошным куском пластилина?';
  if (buttons.dataset.mode !== mode) {
    buttons.innerHTML = forecastChoices(id)
      .map(
        (text, i) =>
          '<button type="button" class="button-secondary" aria-pressed="false" data-forecast-pick="' +
          i +
          '">' +
          escape(text) +
          '</button>',
      )
      .join('');
    buttons.dataset.mode = mode;
  }
  syncForecastPicks(id);
  syncPresets(id, d);
  if (coachHelp) $('#station-coach-hint').textContent = helpText();
}
function settingsLabels(id, values) {
  return labs[id].controls
    .filter((c) => id !== 2 || values.shape !== 'piece' || c.id === 'shape')
    .map((c) => ({ label: c.label, value: fmt(c, values[c.id]) }));
}
function syncPresets(id, d) {
  const values = currentValues(id, d);
  document.querySelectorAll('[data-quest-preset]').forEach((e) => {
    const preset = quests[id].settings[Number(e.dataset.questPreset)];
    e.setAttribute(
      'aria-pressed',
      String(Object.entries(preset).every(([k, v]) => String(values[k]) === String(v))),
    );
  });
}
function applyQuestPreset(id, d, i) {
  const preset = quests[id].settings[i];
  if (!preset) return;
  labs[id].controls.forEach((c, j) => {
    if (!(c.id in preset)) return;
    const control = $('#research-control-' + j),
      v = valid(c, preset[c.id]);
    control.value = v;
    d.values[c.id] = v;
    if (c.type !== 'select') $('#value-' + j).value = fmt(c, v);
  });
  if ($('#forecast').value) {
    $('#forecast').value = '';
    d.forecast = '';
  }
  save();
  updateForecast(id, d);
  preview(id, d);
  coach('curious', 'Условия выставлены. Как думаешь, что произойдёт?');
}
function renderInformatics(id, d, { replay = false } = {}) {
  clearPuzzle();
  const mission = informatics[id],
    section = $('#informatics-view');
  if (!mission || !section) return;
  const safeTrials = id === 1 ? ball.safeTrials() : null;
  if (id === 1 && !d.informatics && !safeTrials.length) {
    section.innerHTML = '<header class="puzzle-title"><h2 id="info-title" tabindex="-1">Код от сейфа</h2><p>Для кода нужны два броска под разными углами с одной скоростью. ЛУМА возьмёт их из журнала.</p><button class="button-primary" data-switch-part="physics">К броскам →</button></header>';
    return;
  }
  section.innerHTML =
    '<header class="puzzle-title"><p class="eyebrow">Информатика · ' +
    escape(mission.concept) +
    '</p><h2 id="info-title" tabindex="-1">' +
    escape(mission.title) +
    '</h2><p>' +
    escape(mission.intro) +
    '</p></header><div id="puzzle-host"></div><div id="puzzle-finished" class="puzzle-row" hidden><p id="info-saved" class="puzzle-saved" role="status"></p><button class="text-link" type="button" id="puzzle-replay">Сыграть заново</button><button type="button" class="button-secondary" data-action="route">К карте станций →</button></div>';
  const host = $('#puzzle-host');
  host.dataset.game = String(id);
  const controller = new AbortController();
  puzzleState = { controller, cleanup: null };
  const alive = () => active === id && host.isConnected && !controller.signal.aborted;
  const updateStatus = () => {
    const note = $('#info-saved'),
      record = d.informatics;
    $('#puzzle-finished').hidden = !record?.summary || replay;
    note.textContent = record?.summary ? '✓ Игра сохранена в атласе.' : '';
  };
  updateStatus();
  $('#puzzle-replay').onclick = () => {
    renderInformatics(id, d, { replay: true });
    coach('curious', 'Сыграем ещё раз. Предыдущий результат остаётся в атласе.');
    $('#info-title')?.focus({ preventScroll: true });
  };
  const complete = (record) => {
    if (!alive() || typeof record?.summary !== 'string' || !record.summary.trim()) return false;
    const old = d.informatics,
      item = {
        title: mission.title,
        concept: mission.concept,
        summary: record.summary.trim(),
        artifact: record.artifact ?? null,
        revision: 'puzzle-deck',
      };
    if (old?.revision === 'puzzle-deck') {
      const preferReal = old.artifact?.source === 'trials' && item.artifact?.source !== 'trials';
      d.informatics = preferReal
        ? { ...old, practice: item }
        : {
            ...item,
            ...(old.previous ? { previous: old.previous } : {}),
            ...(old.practice ? { practice: old.practice } : {}),
          };
    } else {
      d.informatics = { ...item, ...(old?.summary ? { previous: old } : {}) };
    }
    const ok = save();
    replay = false;
    updateStatus();
    lore?.sync();
    lore?.playCue('checkpoint');
    if (currentPart === 'game') coach('happy', 'Получилось! Сохраняю находку в атлас.');
    if (!ok)
      host.insertAdjacentHTML(
        'beforeend',
        '<p class="puzzle-feedback">Браузер не сохранил результат. Можно скачать атлас до закрытия страницы.</p>',
      );
    return ok;
  };
  const cleanup = mission.mount(host, {
    trials: safeTrials?.length ? safeTrials : d.trials.slice(),
    compute: (v) => labs[id].compute(v),
    prior: replay ? null : (d.informatics ?? null),
    signal: controller.signal,
    complete,
    react: (m, msg) => {
      if (alive() && currentPart === 'game') coach(m, msg);
    },
  });
  if (typeof cleanup === 'function') puzzleState.cleanup = cleanup;
}
function showPart(part, { focus = false, update = false } = {}) {
  if (!activities.includes(part) || active === null) return;
  const old = currentPart;
  currentPart = part;
  remember('station-' + active + (part === 'physics' ? '' : '/' + part));
  const sections = { physics: '#physics-view', game: '#informatics-view', journal: '#station-journal' };
  for (const id of activities) $(sections[id]).hidden = id !== part;
  document
    .querySelectorAll('[data-part]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.part === part)));
  if (update && part !== old)
    history.pushState(null, '', '#station-' + active + (part === 'physics' ? '' : '/' + part));
  if (part === 'game' && !puzzleState) renderInformatics(active, draft(active));
  resetCoachHelp();
  const d = draft(active);
  if (part === 'game') {
    const ready = d.informatics?.revision === 'puzzle-deck';
    coach(
      ready ? 'happy' : 'curious',
      ready ? 'У тебя уже есть запись в атласе. Игру можно открыть снова.' : 'Если застрянешь, нажми «Подсказка».',
    );
  }
  if (ball) ball.show(part);
  else if (part === 'physics') {
    coach(
      'curious',
      d.trials.length ? 'Измени одно условие и сравни результаты.' : quests[active].first + ' Выбери прогноз.',
    );
    if (old !== part || !$('#model-result').hasChildNodes()) resumeModel(d);
  } else clearLab();
  if (part === 'journal')
    coach(
      d.saved ? 'happy' : 'thinking',
      d.saved ? 'Вывод уже в атласе.' : 'Что изменилось и что осталось прежним?',
    );
  if (focus) {
    const heading = $(part === 'game' ? '#info-title' : part === 'journal' ? '#journal-title' : '#physics-title');
    heading?.focus({ preventScroll: true });
    $('#station-parts').scrollIntoView({ block: 'start' });
  }
}
const views = {
  home: '#home-view',
  route: '#route',
  station: '#mission-view',
  luma: '#luma-view',
  finale: '#finale-view',
};
let heroLoading = false;
function switchView(name) {
  document.body.dataset.view = name;
  const dock = name === 'luma' || name === 'finale' ? $(views[name]) : $('.flight-controls');
  dock.append($('#pause'));
  for (const [key, selector] of Object.entries(views)) $(selector).hidden = key !== name;
  const link = $('#site-nav [data-action="route"]');
  if (name === 'route') link.setAttribute('aria-current', 'page');
  else link.removeAttribute('aria-current');
  if (hero) hero.setView(name);
  else if (!heroLoading && name !== 'station') heroStart();
}
function page(name, focus = true, update = true, track = true) {
  ball?.dispose();
  ball = null;
  $('#hero-reply').textContent = '';
  if (name === 'finale' && !restored()) name = 'route';
  if (track && (name === 'route' || name === 'finale')) remember(name);
  clearLab();
  clearPuzzle();
  closeMenu();
  if (panel.open) panel.close();
  active = null;
  const titles = {
    home: 'Перезагрузка',
    route: 'Карта станций',
    luma: 'Внутри ЛУМЫ',
    finale: 'Финал экспедиции',
  };
  document.title = 'Зов Земли — ' + titles[name];
  if (update && location.hash !== '#' + name) history.pushState(null, '', '#' + name);
  cards();
  if (name === 'finale') {
    const experiments = ids.reduce((n, id) => n + draft(id).trials.length, 0);
    const games = ids.filter((i) => draft(i).informatics?.summary).length;
    $('#finale-stats').textContent =
      'Команда «' +
      (state.team || 'Исследователи') +
      '», спасибо за помощь! Все семь основных выводов в атласе. Опытов в журнале — ' +
      experiments +
      ', пройдено игр — ' +
      games +
      ' из 8.' +
      (draft(5).saved ? ' Восстановлена и дополнительная страница.' : '');
    question = 0;
    reflect();
    if (update) lore?.playCue('signal');
  }
  if (name === 'luma') chooseComponent(0);
  pauseScene();
  switchView(name);
  scrollTo(0, 0);
  if (focus) $(name === 'home' ? '#hero-title' : '#' + name + '-title').focus({ preventScroll: true });
}
function station(id, update = true, part = 'physics') {
  if (!ids.includes(id)) return page('route');
  ball?.dispose();
  ball = null;
  clearPuzzle();
  clearLab();
  if (panel.open) panel.close();
  active = id;
  currentPart = 'physics';
  if (update) history.pushState(null, '', '#station-' + id + (part === 'physics' ? '' : '/' + part));
  switchView('station');
  const l = labs[id],
    d = draft(id),
    q = quests[id],
    story = stationLore[id],
    theory = stationTheory[id];
  if (!Object.keys(d.values).length) d.values = { ...q.settings[0] };
  document.title = 'Станция ' + pad(id) + ' · ' + l.title + ' — Зов Земли';
  $('#mission-number').textContent = 'Станция ' + pad(id) + (id === 5 ? ' · Дополнительно' : '');
  $('#mission-place').textContent = story.location;
  $('#mission-page-title').textContent = l.title;
  $('#informatics-view').replaceChildren();
  $('#mission-view').classList.toggle('ball-lab', id === 1);
  $('[data-part="game"]').textContent = id === 1 ? 'Сейф' : 'Игра';
  $('#station-journal').innerHTML = journalView(id, d, dataQuestions[id]);
  if (id === 1) {
    ball = mountBall({
      d, save, escape, coach, resetCoachHelp, clearLab, clearPuzzle,
      conditions: (values) => settingsLabels(1, values),
      play: (trial, scene, count, landed) => mountModel(1, trial, scene, false, count, landed),
      recorded: () => lore.playCue('decoded'),
    });
  } else {
    $('#physics-view').innerHTML = experimentView(
      id,
      d,
      l,
      q,
      theory,
      story,
      l.controls.map((c, i) => control(c, i, valid(c, d.values[c.id]))).join(''),
    );
  }
  showPart(part);
  if (!ball) {
    journal(d);
    updateForecast(id, d);
  }
  showRecovered(id, d);
  scrollTo(0, 0);
  $('#mission-page-title').focus({ preventScroll: true });
}
function showRecovered(id, d) {
  const box = $('#station-recovered');
  box.hidden = !d.saved;
  $('#recovered-text').textContent = d.saved ? stationLore[id].recovered : '';
  box.querySelector('[data-open="finale"]').hidden = !restored();
}
function route() {
  const hash = location.hash,
    match = /^#station-(\d+)(?:\/(game|journal))?$/.exec(hash);
  if (match && ids.includes(Number(match[1]))) {
    const id = Number(match[1]),
      part = match[2] || 'physics';
    if (active === id) {
      if (currentPart !== part) showPart(part, { focus: true });
      return;
    }
    return station(id, false, part);
  }
  let name = hash.slice(1);
  if (hash === '#mission' || hash.startsWith('#station-') || (hash === '#finale' && !restored())) {
    name = 'route';
    history.replaceState(null, '', '#route');
  }
  if (name === 'main') {
    history.replaceState(null, '', '#home');
    name = 'home';
  }
  page(['route', 'luma', 'finale'].includes(name) ? name : 'home', false, false);
}
function resumeModel(d) {
  const last = d.trials.at(-1),
    values = currentValues(active, d);
  const matches = last?.settings && Object.entries(values).every(([k, v]) => v === last.settings[k]);
  if (matches && !d.forecast) result(last, labs[active].compute(last.settings).scene);
  else preview(active, d);
}
function preview(id, d) {
  const values = currentValues(id, d);
  const conditions = settingsLabels(id, values);
  result({ settings: values, conditions }, null, true);
}
let webgl = true;
function result(t, scene, preview = false) {
  clearLab();
  const id = active,
    count = draft(id).trials.length;
  $('#after-experiment').hidden = preview;
  $('#after-experiment [data-switch-part="journal"]').hidden = count < 2;
  const next = $('#try-another');
  next.hidden = count > 1;
  const following = quests[id].settings.findIndex((setting) =>
    Object.entries(setting).every(([k, v]) => v === t.settings?.[k]),
  );
  next.dataset.preset = following < 0 ? '' : String(1 - following);
  next.textContent =
    following < 0 ? 'Изменить условие →' : 'Второй опыт · ' + quests[id].pick[1 - following] + ' →';
  mountModel(id, t, scene, preview, count);
}
function mountModel(id, t, scene, preview, count, landed) {
  const el = $('#model-result');
  el.innerHTML = modelView(id, t, scene, preview, count);
  const token = viewToken,
    host = el.querySelector('.lab-mount'),
    fallback = el.querySelector('.lab-fallback'),
    mode = el.querySelector('.lab-mode'),
    actions = el.querySelector('.lab-actions'),
    toggle = el.querySelector('.lab-toggle'),
    time = el.querySelector('#time-control');
  const show = (enabled, available = true) => {
    host.hidden = !enabled;
    fallback.hidden = enabled;
    actions.hidden = !enabled;
    toggle.hidden = !available || preview;
    toggle.textContent = enabled ? '2D-схема' : 'Вернуться к 3D';
    mode.textContent = enabled ? '3D-модель' : preview ? 'Модель' : '2D-схема';
  };
  const unavailable = () => {
    if (token !== viewToken) return;
    labView = null;
    show(false, false);
    if (landed) {
      const ms = Number.parseFloat(t.measurements[2].value.replace(',', '.')) * 1000;
      setTimeout(() => { if (token === viewToken) landed(); }, motion.matches ? 0 : ms);
    }
    if (preview) {
      const still = document.createElement('img');
      still.src = 'assets/lab-' + id + '.webp';
      still.alt = 'Пример установки со стартовыми условиями';
      fallback.replaceChildren(still);
      mode.textContent = 'Пример установки';
    }
  };
  if (!webgl || !t.settings) {
    unavailable();
    return;
  }
  show(true, false);
  import('./lab-3d.js?v=orbit-1')
    .then(({ showLab3D }) => {
      if (token !== viewToken) return;
      const onProgress = (p, caption) => {
        if (!time || token !== viewToken) return;
        if (p === 1) landed?.();
        time.value = Math.round(p * 100);
        time.setAttribute('aria-valuetext', time.value + ' %. ' + caption);
      };
      labView = showLab3D(host, id, t.settings, t, unavailable, { preview, onProgress });
      if (!labView) {
        unavailable();
        return;
      }
      show(true);
      if (time) {
        time.oninput = () => labView?.seek(Number(time.value) / 100);
        actions.querySelector('[data-lab-replay]').textContent = motion.matches ? 'К началу' : 'Повторить';
      }
      toggle.onclick = () => {
        const enabled = host.hidden;
        show(enabled);
        if (enabled) labView?.replay();
      };
      actions.onclick = (event) => {
        const b = event.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-lab-replay')) {
          if (motion.matches) {
            labView?.seek(0);
            time?.focus({ preventScroll: true });
          } else labView?.replay();
        } else labView?.turn(Number(b.dataset.labTurn) * 0.38);
      };
    })
    .catch(unavailable);
}

function journal(d) {
  $('#research-journal').innerHTML = d.trials.length
    ? comparison(d.trials) +
      '<ol class="compact-journal">' +
      d.trials
        .map(
          (t, i) =>
            '<li><details><summary><strong>Опыт ' +
            (i + 1) +
            '</strong><span>' +
            escape(t.summary) +
            '</span></summary><div class="journal-notes"><div><strong>Условия</strong>' +
            readings(t.conditions) +
            '</div><div><strong>Твоя догадка</strong><p>' +
            escape(t.forecast) +
            '</p><strong>Показания</strong>' +
            readings(t.measurements) +
            '</div></div></details></li>',
        )
        .join('') +
      '</ol>'
    : '<p>Записей пока нет. Сначала сделай прогноз и проведи опыт.</p>';
  $('#conclusion-form button').disabled = d.trials.length < 2;
  $('#conclusion-status').textContent =
    d.trials.length < 2
      ? 'Для вывода нужны два опыта.'
      : d.saved
        ? 'Вывод сохранён.'
        : 'Что изменилось? Сравни два опыта.';
}
function open(title, label, html) {
  $('#panel-label').textContent = label;
  $('#panel-body').innerHTML =
    '<section class="dialog-content"><h2 id="panel-title">' + escape(title) + '</h2>' + html + '</section>';
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  $('#close-panel').focus({ preventScroll: true });
}
function entries() {
  return ids.flatMap((id) => {
    const d = draft(id);
    if (!d.saved && !d.informatics?.summary && !d.trials.length) return [];
    return [
      {
        id,
        title: labs[id].title,
        model: id === 5 ? 'условная' : 'виртуальная',
        conclusion: d.saved?.conclusion ?? null,
        trials: d.trials,
        conclusionTrials: d.saved?.trials ?? null,
        informatics: d.informatics ?? null,
      },
    ];
  });
}
function gameEvidence(record) {
  if (record?.revision !== 'puzzle-deck') return '';
  return (
    { trials: 'По своим опытам. ', example: 'Учебный пример. ', mixed: 'Своё наблюдение и учебный пример. ' }[
      record.artifact?.source
    ] ?? ''
  );
}
function atlas() {
  const e = entries(),
    count = ids.filter((i) => i !== 5 && draft(i).saved).length;
  const exportable = e.length || reviewHistory(state).length;
  const items = e
    .map(
      (x) =>
        '<details class="atlas-entry"><summary>' +
        glyph(x.id) +
        '<span>' +
        pad(x.id) +
        ' · ' +
        escape(stationNames[x.id]) +
        '</span><small>' +
        (x.conclusion ? 'Вывод ✓ ' : '') +
        (x.informatics?.summary ? 'Игра ✓' : '') +
        '</small></summary>' +
        '<p><strong>Физика</strong> · ' +
        escape(x.conclusion || 'Вывод пока не сохранён.') +
        '</p>' +
        (x.id === 1 ? ballEvidence(x.conclusionTrials ?? x.trials, escape) : '') +
        '<p><strong>' + (x.id === 1 ? 'Дополнительный сейф' : 'Информатика') + '</strong> · ' +
        (x.informatics?.summary
          ? escape(gameEvidence(x.informatics) + x.informatics.summary)
          : 'Миссия ещё не завершена.') +
        '</p>' +
        '<button class="text-link" type="button" data-lab="' +
        x.id +
        '" data-to="journal">Журнал станции →</button></details>',
    )
    .join('');
  open(
    'Атлас открытий',
    'Команда «' + (state.team || 'Исследователи') + '»',
    '<p class="atlas-progress">Восстановлено основных страниц · ' +
      count +
      ' из 7</p>' +
      '<div class="atlas-actions">' +
      (restored()
        ? '<button type="button" class="button-primary" data-open="finale">Финал экспедиции →</button>'
        : '') +
      (exportable
        ? '<button class="button-secondary" data-export type="button">Скачать атлас · JSON ↓</button>'
        : '') +
      '</div>' +
      (items ||
        '<p>Проведи опыты, сравни показания и запиши вывод в журнале. Здесь появятся твои открытия и пройденные игры.</p><button type="button" class="button-primary" data-action="route">К карте станций →</button>') +
      '<div class="atlas-toolbox"><p class="eyebrow">Общая проверка</p><h3>Можно ли доверять ответу ИИ?</h3><p>Возьмите вывод о кубиках или горке. Сравните ответ из одобренной учителем нейросети с журналом.</p><button class="button-secondary" type="button" data-open="ai">Открыть проверку →</button></div>' +
      '<p class="small">Атлас хранится в этом браузере. Чтобы передать его учителю, скачай файл.</p>',
  );
}

function ai() {
  open(
    'Проверка ответа нейросети',
    'Общая миссия',
    '<div id="ai-review-host"></div><p><button class="text-link" type="button" data-open="atlas">← Вернуться в атлас</button></p>',
  );
  mountAiReview($('#ai-review-host'), { entries: entries().filter((x) => x.conclusion), state, save });
}
function download() {
  const a = document.createElement('a'),
    u = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              team: state.team || 'Исследователи',
              entries: entries(),
              aiReview: state.aiReview ?? null,
              aiReviews: reviewHistory(state),
            },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
    );
  a.href = u;
  a.download = 'zov-zemli-atlas.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
function team() {
  open(
    'Наша команда',
    'Работа вместе',
    '<p>Договоритесь, кто предлагает способ проверки, кто ведёт журнал, кто сравнивает данные и кто помогает согласовать общий вывод. На следующем задании можно поменяться ролями.</p><form id="team-form" class="research-fields"><label class="field">Название команды без фамилий<input id="team-name" maxlength="50" value="' +
      escape(state.team) +
      '"></label><button class="button-primary">Сохранить название</button></form>',
  );
}
function teacher() {
  open(
    'Памятка учителю',
    'Для учителя',
    '<p>Попросите группы сделать прогноз до запуска модели, сравнить опыты, сыграть по своим данным и выгрузить атлас. Если данных пока нет, головоломка работает на учебном примере.</p><h3>Наблюдение за 4К</h3><p>Фиксируйте, кто предлагает варианты проверки, объясняет расхождение, аргументирует вывод и помогает договориться. Обсудите четыре навыка на примерах из работы команды. Автоматических оценок здесь нет.</p><ul><li><b>Критическое мышление</b> — ученик отличает наблюдение от догадки и называет подтверждающее число.</li><li><b>Креативность</b> — предлагает другой способ проверки.</li><li><b>Коммуникация</b> — объясняет результат своими словами и уточняет мысль товарища.</li><li><b>Кооперация</b> — согласует роли и участвует в общем решении.</li></ul><p>Запишите конкретное действие и обсудите с группой, что попробовать в следующий раз.</p><h3>Проверка нейросети</h3><p>Выберите одобренный школой сервис. Не передавайте имена и другие личные данные. Один ученик составляет запрос, второй сверяет числа с журналом, третий ищет, не выходит ли вывод за пределы данных, четвёртый помогает команде согласовать итог.</p><h3>Данные модели</h3><p>Полученные числа описывают упрощённые модели, а не физические измерения. В задании №5 даже шкала времени условная.</p><p class="note">Результаты хранятся в браузере команды. Перед сменой группы попросите скачать атлас. Для каждой группы используйте отдельный профиль браузера.</p>',
  );
}
const panels = { atlas, team, teacher, ai, luma: () => page('luma'), finale: () => page('finale') };
let question = 0,
  paused = false,
  replyTimer;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
function reflect() {
  $('#reflect-question').textContent = question + 1 + ' / 4 · ' + questions[question];
  $('#next-reflection').textContent = question === 3 ? 'Первый вопрос ↺' : 'Следующий вопрос →';
}
function chooseComponent(n) {
  document
    .querySelectorAll('[data-component]')
    .forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.component) === n)));
  const [name, description] = components[n];
  $('#part-description').innerHTML = '<strong>' + name + '</strong><p>' + description + '</p>';
  $('#luma-view').dataset.partIndex = n;
  hero?.setComponent(n);
}
function pauseScene() {
  hero?.setPaused(paused || Boolean(document.querySelector('dialog[open]')));
}
function pauseButton() {
  const b = $('#pause');
  b.hidden = !hero || motion.matches;
  b.setAttribute('aria-pressed', String(paused));
  b.title = paused ? 'Продолжить движение' : 'Остановить движение';
  b.setAttribute('aria-label', b.title);
  document.body.classList.toggle('still', paused);
}
async function heroStart() {
  heroLoading = true;
  const fallback = () => {
    hero = null;
    $('#hero-greet').removeAttribute('aria-description');
    document.body.classList.remove('orbital', 'flying');
    pauseButton();
  };
  if (!webgl) return;
  try {
    const { createExpeditionScene } = await import('./scene.js?v=orbit-1');
    hero = await createExpeditionScene($('#hero-scene'), {
      onError: fallback,
      onFlight: (value) => document.body.classList.toggle('flying', value),
    });
    hero.setView(document.body.dataset.view);
    hero.setComponent(Number($('#luma-view').dataset.partIndex) || 0);
    document.body.classList.add('orbital');
    $('#hero-greet').setAttribute('aria-description', 'Стрелки влево и вправо поворачивают Землю.');
    lore.sync();
    pauseButton();
    pauseScene();
  } catch {
    fallback();
  }
}
$('#next-reflection').onclick = () => {
  question = (question + 1) % questions.length;
  reflect();
};
$('#pause').onclick = () => {
  paused = !paused;
  pauseScene();
  pauseButton();
};
motion.addEventListener('change', () => {
  pauseButton();
  const replay = $('[data-lab-replay]');
  if (replay) replay.textContent = motion.matches ? 'К началу' : 'Повторить';
});
$('#hero-greet').onclick = () => {
  hero?.greet();
  lore?.playCue('startup');
  $('#hero-reply').textContent = 'Привет! Я ЛУМА. Начнём с полёта мяча?';
  clearTimeout(replyTimer);
  replyTimer = setTimeout(() => ($('#hero-reply').textContent = ''), 4200);
};
let drag = null;
$('#home-view .planet-anchor').addEventListener('pointerdown', (e) => {
  drag = e.clientX;
  e.currentTarget.setPointerCapture(e.pointerId);
});
$('#home-view .planet-anchor').addEventListener('lostpointercapture', () => (drag = null));
document.addEventListener('pointermove', (e) => {
  if (!hero || active !== null) return;
  if (drag !== null) {
    hero.turn((e.clientX - drag) / 220);
    drag = e.clientX;
  }
  if (e.pointerType !== 'touch' && !motion.matches)
    hero.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#site-header').classList.contains('is-menu-open')) {
    closeMenu();
    $('[data-menu-toggle]').focus();
  }
  if (document.querySelector('dialog[open]')) return;
  if (document.body.dataset.view === 'luma' && e.key === 'Escape') page('home');
  if (
    document.body.dataset.view === 'home' &&
    e.target === $('#hero-greet') &&
    ['ArrowLeft', 'ArrowRight'].includes(e.key)
  ) {
    e.preventDefault();
    hero?.turn(e.key === 'ArrowRight' ? 0.2 : -0.2);
  }
});

document.addEventListener('click', (ev) => {
  const target = ev.target.closest('button,a');
  if (!target) {
    closeMenu();
    return;
  }
  if (target.matches('[data-menu-toggle]')) {
    const h = $('#site-header'),
      v = h.classList.toggle('is-menu-open');
    h.dataset.menuOpen = String(v);
    target.setAttribute('aria-expanded', String(v));
    if (v) $('#site-nav a').focus();
    return;
  }
  closeMenu();
  if (target.dataset.component !== undefined) {
    chooseComponent(Number(target.dataset.component));
    return;
  }
  if (active !== null && (target.dataset.part || target.dataset.switchPart)) {
    showPart(target.dataset.part || target.dataset.switchPart, { focus: true, update: true });
    return;
  }
  if (active !== null && target.id === 'station-coach-button') {
    if (coachHelp) {
      resetCoachHelp();
      return;
    }
    coachHelp = true;
    const hint = $('#station-coach-hint');
    hint.hidden = false;
    hint.textContent = helpText();
    target.setAttribute('aria-expanded', 'true');
    coach('thinking');
    return;
  }
  if (target.id === 'try-another' && active !== null) {
    if (target.dataset.preset !== '') applyQuestPreset(active, draft(active), Number(target.dataset.preset));
    else $('#experiment-form details').open = true;
    $('#physics-title').focus({ preventScroll: true });
    $('#experiment-form').scrollIntoView({ block: 'start' });
    return;
  }
  if (target.dataset.questPreset !== undefined && active !== null) {
    applyQuestPreset(active, draft(active), Number(target.dataset.questPreset));
    return;
  }
  if (target.dataset.forecastPick !== undefined && active !== null) {
    const el = $('#forecast');
    el.value = forecastChoices(active)[Number(target.dataset.forecastPick)] ?? '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }

  if (target.dataset.lab) {
    closeMenu();
    station(Number(target.dataset.lab), true, target.dataset.to || 'physics');
  } else if (target.dataset.action) {
    ev.preventDefault();
    closeMenu();
    page(target.dataset.action);
  } else if (target.dataset.open) panels[target.dataset.open]?.();
  else if (target.hasAttribute('data-export')) download();
});
document.addEventListener('input', (ev) => {
  if (active === null) return;
  const e = ev.target,
    d = draft(active);
  if (e.id === 'forecast' || e.id === 'conclusion') {
    e.setCustomValidity('');
    d[e.id] = e.value;
    save();
    if (e.id === 'forecast') {
      syncForecastPicks(active);
      $('#forecast-error').textContent = '';
      if (e.value.trim()) coach('thinking', 'Догадка записана. Теперь можно запустить опыт.');
    }
  } else if (e.dataset.control) {
    const c = labs[active].controls.find((x) => x.id === e.dataset.control);
    if (!c) return;
    d.values[c.id] = valid(c, e.value);
    const o = e.dataset.out && document.getElementById(e.dataset.out);
    if (o) o.value = fmt(c, d.values[c.id]);
    d.forecast = '';
    $('#forecast').value = '';
    clearTimeout(pendingPreview);
    pendingPreview = setTimeout(() => preview(active, d), 160);
    save();
    updateForecast(active, d);
    coach('curious', 'Условия изменились. Сделай прогноз перед запуском.');
  }
});
document.addEventListener('submit', (ev) => {
  const id = ev.target.id;
  if (!['team-form', 'experiment-form', 'conclusion-form'].includes(id)) return;
  ev.preventDefault();
  if (id === 'team-form') {
    state.team = $('#team-name').value.trim().slice(0, 50);
    if (state.story.contact && typeof state.story.contact === 'object')
      state.story.contact.draft = state.team;
    const ok = save();
    panel.close();
    if (document.body.dataset.view === 'finale') page('finale', false, false);
    toast(ok ? 'Название команды сохранено.' : 'Название доступно только до закрытия страницы.');
    return;
  }
  if (active === null) return;
  const d = draft(active),
    l = labs[active];
  if (id === 'experiment-form') {
    const el = $('#forecast'),
      f = el.value.trim();
    if (!f) {
      $('#forecast-error').textContent = 'Выбери вариант или напиши свою догадку.';
      $('.forecast-picks button')?.focus();
      coach('thinking', 'Сначала нужна твоя догадка. Здесь не оценивают, угадал ли ты.');
      return;
    }
    const vals = Object.fromEntries(l.controls.map((c, i) => [c.id, valid(c, $('#research-control-' + i).value)]));
    let x;
    try {
      x = l.compute(vals);
    } catch {
      toast('Не удалось провести опыт.');
      return;
    }
    const t = {
      settings: vals,
      forecast: f,
      conditions: settingsLabels(active, vals),
      summary: x.summary,
      measurements: x.measurements,
    };
    d.values = { ...vals };
    d.trials = [...d.trials, t].slice(-50);
    el.value = '';
    d.forecast = '';
    save();
    result(t, x.scene);
    journal(d);
    lore.playCue('decoded');
    const model = $('#model-result');
    model.focus({ preventScroll: true });
    if (model.getBoundingClientRect().bottom > innerHeight || model.getBoundingClientRect().top < 0)
      model.scrollIntoView({ block: 'start' });
    updateForecast(active, d);
    clearPuzzle();
    coach(
      d.trials.length === 1 ? 'surprised' : 'curious',
      d.trials.length === 1
        ? 'Первый результат в журнале! Выбери другие условия и сделай второй прогноз.'
        : 'Открой журнал, сравни результаты и запиши вывод.',
    );
  } else {
    const el = $('#conclusion'),
      s = el.value.trim();
    if (!s) {
      el.setCustomValidity('Запишите вывод команды.');
      el.reportValidity();
      return;
    }
    if (ball ? !ball.canSave() : d.trials.length < 2) return;
    d.conclusion = s;
    d.saved = { conclusion: s, trials: d.trials.slice() };
    const ok = save();
    showRecovered(active, d);
    lore.playCue('checkpoint');
    coach('happy', 'Вывод в атласе!');
    lore?.sync();
    $('#conclusion-status').textContent = ok
      ? 'Вывод и опыты сохранены в атласе. Запись открыта в дневнике ЛУМЫ.'
      : 'Вывод доступен до закрытия страницы. Скачайте атлас.';
  }
});
$('.skip-link').onclick = (e) => {
  e.preventDefault();
  $('#main').focus();
};
$('#close-panel').addEventListener('click', () => panel.close());
window.addEventListener('hashchange', route);
sky($('#sky'));
try {
  const probe = window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2');
  webgl = Boolean(probe);
  probe?.getExtension('WEBGL_lose_context')?.loseContext();
} catch {
  webgl = false;
}
lore = createLore({
  state,
  save,
  onMission: (replay) => page('route', true, true, !replay),
  getHeroScene: () => hero,
  announce: toast,
});
$('[data-launch]').addEventListener('click', () => {
  const target = destination();
  if (target.id) station(target.id, true, target.part);
  else if (target.page) page(target.page);
  else lore.startIntro();
});
$('#luma-lore-intro').addEventListener('close', () => {
  if (!$('#home-view').hidden) cards();
});
const dialogObserver = new MutationObserver(pauseScene);
document
  .querySelectorAll('dialog')
  .forEach((dialog) => dialogObserver.observe(dialog, { attributes: true, attributeFilter: ['open'] }));
route();
