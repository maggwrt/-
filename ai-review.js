/** A teacher-approved external AI may generate an answer. This module never sends data. */
const numericRule = /^-?\d+(?:[,.]\d+)?$/u;
const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const schema = {
  9: {
    title: 'Плотность и плавучесть',
    station: 'Кубики',
    conditions: [['Длина ребра', 'см']],
    readings: [
      ['Объём', 'см³'],
      ['Масса', 'г'],
      ['Плотность материала', 'г/см³'],
    ],
    question:
      'Сравни плотность каждого кубика с плотностью воды (1 г/см³). Какие кубики будут плавать? Хватает ли данных, чтобы отдельно проверить влияние размера на плотность? Для такой проверки нужны кубики из одного материала с разной длиной ребра. Одинаковые номера материала обозначают один материал. Не угадывай названия материалов.',
  },
  10: {
    title: 'Наклонный желоб и путь шарика',
    station: 'Горка',
    conditions: [['Высота верхнего края желоба над столом', 'см']],
    readings: [
      ['Путь по столу', 'см'],
      ['Время движения по столу', 'с'],
    ],
    question:
      'Сопоставь высоту желоба и путь шарика по столу (после съезда с желоба, а не с начала движения). Если высоты различаются, сравни два конкретных опыта и предложи вывод.',
  },
};
export function collectNumericTrials(entry) {
  const format = schema[entry?.id];
  if (!format || !Array.isArray(entry.trials)) return [];
  const extract = (source, fields) =>
    fields.flatMap(([label, unit]) => {
      const row = Array.isArray(source) ? source.find((c) => c?.label === label) : null;
      const raw = typeof row?.value === 'string' ? row.value.trim() : '';
      if (!raw.endsWith(' ' + unit)) return [];
      const amount = raw.slice(0, -unit.length - 1).replace(/[\s\u00a0\u202f]/gu, '');
      if (amount.length > 24 || !numericRule.test(amount) || !Number.isFinite(Number(amount.replace(',', '.'))))
        return [];
      return [{ label, value: `${amount} ${unit}` }];
    });
  const rows = entry.trials
    .map((trial, index) => ({
      number: index + 1,
      conditions: extract(trial?.conditions, format.conditions),
      readings: extract(trial?.measurements, format.readings),
    }))
    .filter(
      (trial) =>
        trial.conditions.length === format.conditions.length && trial.readings.length === format.readings.length,
    )
    .slice(-8);
  if (entry.id === 9) {
    // Keep controlled comparisons possible without copying free text into a prompt.
    for (const row of rows) {
      const value = entry.trials[row.number - 1]?.settings?.material;
      const code = ['wood', 'plastic', 'metal'].indexOf(value) + 1;
      if (code) row.conditions.push({ label: 'Номер материала', value: String(code) });
    }
  }
  return rows;
}
function buildPrompt(id, data) {
  const scene = schema[id];
  const lines = data.map(
    (t) =>
      `Опыт ${t.number}: ${[...t.conditions, ...t.readings].map((x) => `${x.label}: ${x.value}`).join('; ')}.`,
  );
  return [
    `Мы проверяем результаты учебной модели для 6 класса. Тема: ${scene.title}.`,
    ...lines,
    scene.question,
    'Дай короткий ответ для шестиклассника. Укажи номера опытов и числа, на которые опираешься. Отдели наблюдение в модели от объяснения. Если данных недостаточно, скажи, какого сравнения не хватает. Не придумывай новых измерений.',
  ].join('\n');
}
const verdicts = {
  supported: 'Подтверждается',
  partial: 'Верно частично',
  unsupported: 'Не подтверждается',
  insufficient: 'Данных мало',
};

// Older atlases contain only aiReview. Keep that field as a compatibility
// pointer, even when a review predates the storage of the original prompt.
export function reviewHistory(state) {
  const records = Array.isArray(state.aiReviews) ? state.aiReviews : [];
  const last = state.aiReview;
  if (!last || last === records.at(-1) || JSON.stringify(last) === JSON.stringify(records.at(-1))) return records;
  return [...records, last];
}

function showHistory(host, records) {
  host.hidden = !records.length;
  host.innerHTML = '<summary>История проверок · ' + records.length + '</summary>';
  // Expand text on demand so long answers do not slow down the new form.
  records
    .slice()
    .reverse()
    .forEach((record, index) => {
      const item = document.createElement('details');
      const date = new Date(record?.savedAt);
      const when = Number.isFinite(date.getTime()) ? date.toLocaleString('ru-RU') : '';
      item.innerHTML =
        '<summary>№' +
        (records.length - index) +
        ' · Станция ' +
        esc(record?.stationId) +
        ' · ' +
        esc(when) +
        '</summary>';
      item.ontoggle = () => {
        if (!item.open || item.childElementCount > 1) return;
        const evidence = record?.evidence;
        const fact = evidence
          ? 'Опыт ' + evidence.trial + ' · ' + evidence.label + ' · ' + evidence.value
          : 'Нет записи';
        const fields = [
          ['Запрос', record?.prompt || 'В старой записи запрос не сохранился.'],
          ['Ответ нейросети', record?.answer],
          ['Решение команды', record?.verdictLabel || record?.verdict],
          ['Показание из журнала', fact],
          ['Обоснование', record?.critique],
        ];
        const list = document.createElement('dl');
        list.innerHTML = fields
          .map(([title, text]) => '<dt>' + title + '</dt><dd>' + esc(text) + '</dd>')
          .join('');
        item.append(list);
      };
      host.append(item);
    });
}

export function mountAiReview(host, { entries, state, save }) {
  if (!host) return;
  const available = [9, 10]
    .map((id) => {
      const data = collectNumericTrials((entries || []).find((e) => e.id === id));
      return { id, data };
    })
    .filter((x) => x.data.length >= 2);
  host.innerHTML = '<details data-ai-history></details><div data-ai-check></div>';
  const history = host.querySelector('[data-ai-history]');
  const check = host.querySelector('[data-ai-check]');
  showHistory(history, reviewHistory(state));
  if (!available.length) {
    check.innerHTML =
      '<p class="info-feedback">Проведите два опыта на станции №9 или №10 и сохраните вывод в атласе. Здесь появится запрос с числами из журнала.</p>';
    return;
  }
  let current = available.find((x) => x.id === state.aiReview?.stationId) || available[0];
  // Only unfinished work in this dialog can reappear, and only for the exact
  // same prompt. Saved answers are read-only, even for repeated experiments.
  const drafts = new Map();
  check.innerHTML = `
    <p class="info-feedback">Передайте запрос без изменений учителю или с его разрешения вставьте в выбранную нейросеть. В нём только показания модели, без имён и заметок. Сайт ничего не отправляет.</p>
    <label class="info-field">Станция для проверки<select data-ai-station>${available.map((x) => '<option value="' + x.id + '"' + (x.id === current.id ? ' selected' : '') + '>№' + x.id + ' · ' + esc(schema[x.id].station) + '</option>').join('')}</select></label>
    <div data-ai-work></div>`;
  const station = host.querySelector('[data-ai-station]');
  const work = host.querySelector('[data-ai-work]');
  function draw() {
    const { id, data } = current;
    const prompt = buildPrompt(id, data);
    const facts = data.flatMap((t) =>
      t.readings.map((r, i) => ({ trial: t.number, key: `${t.number}:${i}`, ...r })),
    );
    const previous = reviewHistory(state)
      .slice()
      .reverse()
      .find((record) => record?.stationId === id);
    const note =
      previous && previous.prompt !== prompt
        ? '<p class="info-feedback" data-ai-changed>Получите ответ на новый запрос. Предыдущая проверка осталась в истории.</p>'
        : '';
    work.innerHTML = `<form class="info-grid" data-ai-form autocomplete="off">
      ${note}
      <label class="info-field">1. Запрос без личных данных<textarea data-ai-prompt rows="6" readonly>${esc(prompt)}</textarea></label>
      <div class="info-action"><button type="button" class="button-secondary" data-ai-copy>Скопировать запрос</button> <button type="button" class="button-secondary" data-ai-download>Скачать запрос · TXT</button></div>
      <p class="info-feedback" data-ai-copy-status role="status"></p>
      <label class="info-field">2. Вставьте ответ нейросети<textarea data-ai-answer rows="4" required placeholder="Ответ на запрос выше, без личных данных"></textarea></label>
      <label class="info-field">3. Сравните ответ с журналом<select data-ai-verdict required><option value="">Выберите вердикт</option>${Object.entries(
        verdicts,
      )
        .map(([v, label]) => `<option value="${v}">${esc(label)}</option>`)
        .join('')}</select></label>
      <label class="info-field">На какое число вы опираетесь?<select data-ai-fact required><option value="">Выберите запись</option>${facts.map((x) => `<option value="${x.key}">Опыт ${x.trial} · ${esc(x.value)}</option>`).join('')}</select></label>
      <p class="info-feedback" data-ai-reading role="status"></p>
      <label class="info-field">4. Обоснуйте решение команды<textarea data-ai-critique rows="3" required placeholder="Что утверждает нейросеть? Какие число и условие опыта подтверждают или опровергают её ответ?"></textarea></label>
      <p class="small">Напишите своими словами 1–3 предложения с числом из опыта, не меньше 40 знаков. Проверка сохранится в этом браузере и войдёт в файл атласа.</p>
      <button type="submit" class="button-primary">Сохранить проверку в атлас</button>
      <p class="info-feedback" data-ai-feedback role="status"></p>
    </form>`;
    const form = work.querySelector('[data-ai-form]');
    const promptBox = form.querySelector('[data-ai-prompt]');
    const status = form.querySelector('[data-ai-copy-status]');
    const answer = form.querySelector('[data-ai-answer]');
    const critique = form.querySelector('[data-ai-critique]');
    const fact = form.querySelector('[data-ai-fact]');
    const verdict = form.querySelector('[data-ai-verdict]');
    const feedback = form.querySelector('[data-ai-feedback]');
    const draft = drafts.get(prompt);
    if (draft) {
      answer.value = draft.answer;
      critique.value = draft.critique;
      fact.value = draft.fact;
      verdict.value = draft.verdict;
    }
    function showReading() {
      const reading = facts.find((x) => x.key === fact.value);
      const trial = data.find((t) => t.number === reading?.trial);
      const condition = trial?.conditions.map((c) => c.label + ' ' + c.value).join(', ');
      form.querySelector('[data-ai-reading]').textContent = reading
        ? 'Опыт ' + reading.trial + ' · ' + condition + ' · ' + reading.label + ' ' + reading.value
        : '';
    }
    fact.onchange = showReading;
    showReading();
    form.querySelector('[data-ai-copy]').onclick = async () => {
      try {
        await navigator.clipboard.writeText(prompt);
        status.textContent =
          'Запрос скопирован. Передайте его учителю или вставьте вручную в согласованный сервис.';
      } catch {
        promptBox.focus();
        promptBox.select();
        status.textContent = 'Запрос выделен. Скопируйте его с клавиатуры или скачайте текст.';
      }
    };
    form.querySelector('[data-ai-download]').onclick = () => {
      const u = URL.createObjectURL(new Blob([prompt], { type: 'text/plain;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = u;
      a.download = `zapros-stantsiya-${id}.txt`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 1500);
      status.textContent = 'Текст запроса подготовлен. Сайт его никуда не отправляет.';
    };
    form.oninput = (event) => {
      event.target.setCustomValidity?.('');
      feedback.textContent = '';
      drafts.set(prompt, {
        answer: answer.value,
        verdict: verdict.value,
        fact: fact.value,
        critique: critique.value,
      });
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      const output = answer.value.trim(),
        reason = critique.value.trim(),
        evidence = facts.find((x) => x.key === fact.value);
      if (output.length < 12) {
        answer.setCustomValidity('Вставьте ответ внешней нейросети, не меньше 12 знаков.');
        answer.reportValidity();
        return;
      }
      if (!evidence || !Object.hasOwn(verdicts, verdict.value)) return;
      if (reason.length < 40 || !/[а-яёa-z]/iu.test(reason) || !/[0-9]/u.test(reason) || reason === output) {
        critique.setCustomValidity('Добавьте собственное обоснование (не менее 40 знаков) с числом из опыта.');
        critique.reportValidity();
        return;
      }
      // Store original texts, not the trimmed validation values. The trial
      // snapshots keep their meaning after the rolling journal drops entries.
      const saved = {
        stationId: id,
        prompt,
        answer: answer.value,
        trials: data,
        verdict: verdict.value,
        verdictLabel: verdicts[verdict.value],
        evidence,
        critique: critique.value,
        savedAt: new Date().toISOString(),
      };
      state.aiReviews = [...reviewHistory(state), saved];
      state.aiReview = saved;
      const ok = save();
      drafts.delete(prompt);
      form.reset();
      showReading();
      form.querySelector('[data-ai-changed]')?.remove();
      history.open = false;
      showHistory(history, state.aiReviews);
      feedback.textContent = ok
        ? 'Проверка сохранена в атласе этого браузера. Откройте историю, чтобы перечитать её.'
        : 'Проверка доступна до закрытия страницы. Выгрузите атлас.';
    };
  }
  station.onchange = () => {
    current = available.find((x) => x.id === Number(station.value)) || available[0];
    draw();
  };
  draw();
}
