import { glyph } from './orbit-ui.js?v=orbit-1';

const questions = {
  1: 'При одинаковой скорости какой из проверенных углов дал самый дальний бросок? Назови расстояние.',
  2: 'Какой груз выдержала лодка? Укажи ширину лодки и сравни два испытания.',
  3: 'Как изменилось время десяти колебаний? Укажи, что вы меняли, а что оставили прежним.',
  4: 'Какая тень получилась при каждом положении фигурки? Во сколько раз она выше самой фигурки?',
  5: 'Сравни время растворения в двух опытах. Менялась температура или перемешивание? Время в этой модели условное.',
  6: 'Какое направление движения ступеней помогло участнику? Сравни время подъёма в двух опытах.',
  9: 'Какие кубики остались на поверхности? Объясни результат с помощью плотности и назови размер кубиков.',
  10: 'Укажи две высоты горки. Какой путь по столу прошёл шарик в каждом случае?',
};
const teamwork = {
  1: 'По очереди предложите угол для третьего броска. Договоритесь, какой из вариантов проверить и почему.',
  2: 'Один из вас выбирает груз, другой проверяет расчёт. Вместе решите, какой запас оставить до края лодки.',
  3: 'Один из вас отмечает начало колебания, другой — конец. Объясните друг другу, почему это полный цикл.',
  4: 'Нарисуйте установку для удвоения тени. Обменяйтесь рисунками и проверьте их по модели.',
  5: 'Предложите две проверки. Выберите ту, в которой меняется только одно условие, и объясните свой выбор.',
  6: 'Один из вас защищает маршрут А, другой — Б. Какие показания помогут договориться?',
  9: 'Придумайте правило сортировки кубиков. Попросите товарища найти пример, который его опровергнет.',
  10: 'Один из вас рисует карту остановок, другой сверяет отметки с журналом. Обсудите расхождения.',
};
const legends = {
  1: 'Мятная стрелка задаёт направление броска. Точки на оранжевой линии отмечают мяч через равные промежутки времени.',
  2: 'Мятная линия отмечает уровень воды. Один тёмный груз весит 10 г.',
  3: 'На экране одно колебание — от края до другого края и обратно. В журнале есть и время десяти колебаний.',
  4: 'Свет распространяется очень быстро. Лучи показаны в замедленном виде. Сравни высоту ракеты и тени.',
  5: 'Слева вода 20 °C без перемешивания. У каждого стакана свой таймер в условных секундах.',
  6: 'А в синем, Б в оранжевом. Сравни пройденный путь в момент первого финиша.',
  9: 'Мятная линия отмечает поверхность воды. Смотри, какая доля кубика погружена.',
  10: 'Измеряй путь от конца желоба до мятного кольца. Высота горки показана в увеличенном масштабе.',
};
const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

export function experimentView(id, d, lab, quest, theory, story, controls) {
  return `<section class="workbench">
   <form id="experiment-form" class="stage-panel">
    <h2 id="physics-title" tabindex="-1">Условия опыта</h2>
    <div class="experiment-presets" aria-label="Готовые условия">${quest.pick.map((text, i) => '<button type="button" aria-pressed="false" data-quest-preset="' + i + '">' + escape(text) + '</button>').join('')}</div>
    <details class="puzzle-fold"><summary>Изменить настройки</summary><div class="research-fields">${controls}</div></details>
    <div class="question-card">
      <p class="eyebrow">Твой прогноз</p><h3 id="forecast-question"></h3>
      <div class="forecast-picks" role="group" aria-labelledby="forecast-question"></div>
      <details class="puzzle-fold"><summary>Написать свою догадку</summary>
        <label class="sr-only" for="forecast">Своя догадка</label><textarea id="forecast" maxlength="500" rows="2" placeholder="Думаю, что…">${escape(d.forecast)}</textarea>
      </details>
    </div>
    <p id="forecast-error" role="status"></p>
    <button class="button-primary" type="submit">Провести опыт <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></button>
   </form>
   <div class="lab-column">
    <section id="model-result" class="stage-panel" tabindex="-1" aria-label="Виртуальный опыт"></section>
    <div class="puzzle-row" id="after-experiment" hidden>
      <button type="button" id="try-another" class="button-secondary">Изменить условие →</button>
      <button type="button" class="button-secondary" data-switch-part="journal">К выводу →</button>
      <button type="button" class="text-link" data-switch-part="game">К игре →</button>
    </div>
    <details class="puzzle-fold puzzle-theory"><summary>Короткая теория · ${escape(theory.term)}</summary>
      <p>${escape(theory.text)}</p><p><strong>Как проверить</strong> · ${escape(theory.check)}</p>
      <p class="small">${escape(lab.guidance)}</p>
    </details>
    <details class="puzzle-fold puzzle-theory"><summary>Зачем это экспедиции?</summary>
      <p>${escape(story.brief)}</p><p>${escape(story.mission)}</p></details>
   </div>
 </section>`;
}
export function journalView(id, d, extended) {
  return `<section class="stage-panel journal-panel">
   <div><h2 id="journal-title" tabindex="-1">Журнал опытов</h2><p>${questions[id]}</p>
   <div id="research-journal"></div>
   <details class="puzzle-fold"><summary>Задача для исследователей</summary><p>${escape(extended)}</p></details></div>
   <div><div class="team-prompt"><p class="eyebrow">Обсудите в паре</p><p>${teamwork[id]}</p></div><form id="conclusion-form">
     <label class="field">Вывод команды<textarea id="conclusion" maxlength="1600" rows="5" required placeholder="Мы изменили… и заметили…">${escape(d.conclusion)}</textarea></label>
     <button class="button-primary" type="submit">Сохранить в атлас</button>
     <p class="small" id="conclusion-status" role="status"></p>
   </form>
   <aside class="station-recovered" id="station-recovered" hidden>
     <p id="recovered-text"></p>
     <button class="text-link" type="button" data-lore-action="diary" data-lore-station="${id}">Открыть запись в дневнике →</button>
     <button type="button" data-open="finale" class="button-primary" hidden>Финал экспедиции →</button>
   </aside>
   <button type="button" class="button-secondary" data-switch-part="physics">Вернуться к опыту</button>
   <button type="button" class="text-link" data-switch-part="game">Сыграть с ЛУМОЙ →</button></div>
 </section>`;
}

export function readings(items) {
  return (
    '<dl class="readings">' +
    (Array.isArray(items) ? items : [])
      .filter((item) => item && typeof item === 'object')
      .map((item) => '<div><dt>' + escape(item.label) + '</dt><dd>' + escape(item.value) + '</dd></div>')
      .join('') +
    '</dl>'
  );
}
const conditions = (t) => t.conditions?.map((v) => escape(v?.value)).join(' · ') || '';
export function modelView(id, trial, scene, preview, count) {
  const label = preview ? 'Подготовка' : 'Опыт ' + count;
  const figure = scene
    ? '<div class="research-scene lab-fallback">' + scene + '</div>'
    : '<div class="lab-fallback standby">' +
      glyph(id) +
      '<p>Выбери прогноз и запусти модель. Здесь появится схема опыта.</p></div>';
  return `<div class="lab-bar">
     <span class="eyebrow">${label}</span>
     <span class="lab-mode small" role="status">2D-схема</span>
     <button type="button" class="text-link lab-toggle" hidden>2D-схема</button>
   </div>
   <div class="lab-mount" role="img" aria-label="Виртуальная модель. ${escape(legends[id])}" hidden></div>
   ${figure}
   <div class="lab-actions" hidden>
    <div class="transport">
     <button type="button" class="circle-btn" data-lab-turn="-1" aria-label="Повернуть сцену влево" title="Повернуть влево">↶</button>
     <button type="button" class="circle-btn" data-lab-turn="1" aria-label="Повернуть сцену вправо" title="Повернуть вправо">↷</button>
     ${
       preview
         ? '<span class="small">Поверни модель, чтобы рассмотреть её.</span>'
         : '<input type="range" min="0" max="100" value="0" aria-label="Ход опыта" id="time-control"><button type="button" class="text-link" data-lab-replay>Повторить</button>'
     }
    </div>
    <p class="lab-legend small">${legends[id]}</p>
   </div>
   <div class="model-report">
    <p class="conditions">${conditions(trial)}</p>
    ${
      preview
        ? ''
        : '<p class="result-summary" role="status">' +
          escape(trial.summary) +
          '</p><details class="puzzle-fold"><summary>Показания и прогноз</summary>' +
          readings(trial.measurements) +
          '<p>Твой прогноз · ' +
          escape(trial.forecast) +
          '</p></details>'
    }
   </div>`;
}
export function comparison(trials) {
  if (trials.length < 2) return '';
  const [a, b] = trials.slice(-2);
  const labelsA = new Map((a.conditions || []).map((c) => [c?.label, c?.value]));
  const changed = (b.conditions || []).filter((c) => c?.value !== labelsA.get(c?.label));
  const warning =
    changed.length === 0
      ? 'Условия совпадают. Для сравнения измени одно условие.'
      : changed.length > 1
        ? 'Изменилось несколько условий. Как узнать, какое из них повлияло на результат?'
        : 'Изменилось одно условие — ' + escape(changed[0].label.toLowerCase()) + '.';
  const labels = new Set([...(a.measurements || []), ...(b.measurements || [])].map((x) => x?.label));
  const val = (t, label) => escape(t.measurements?.find((m) => m?.label === label)?.value ?? '—');
  return `<table class="comparison"><caption>Последние два опыта</caption>
  <thead><tr><th scope="col">Что сравнить</th><th scope="col">№ ${trials.length - 1}</th><th scope="col">№ ${trials.length}</th></tr></thead>
  <tbody><tr><th scope="row">Условия</th><td>${conditions(a)}</td><td>${conditions(b)}</td></tr>
  ${[...labels].map((label) => '<tr><th scope="row">' + escape(label) + '</th><td>' + val(a, label) + '</td><td>' + val(b, label) + '</td></tr>').join('')}
  </tbody></table><p class="compare-note">${warning}</p>`;
}
