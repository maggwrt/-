// Three instructions on a fixed L-shaped service track. The highlighted card
// and the visible robot both follow the same execution state.
const commands = {
  up: ['Вверх', 'M12 20V4m-7 7 7-7 7 7'],
  link: ['Подключиться', 'M8 3v6m8-6v6M5 9h14v2a7 7 0 0 1-14 0zM12 18v4'],
  right: ['Вправо', 'M4 12h16m-7-7 7 7-7 7'],
};
const keys = Object.keys(commands);
export function restoreProgram(saved) {
  const order = Array.isArray(saved?.order) ? [...new Set(saved.order.filter((c) => keys.includes(c)))] : [];
  return { order, linked: saved?.linked === true && order.join() === 'right,up,link' };
}

export function track() {
  return `<svg class="service-track" preserveAspectRatio="none" viewBox="0 0 100 100">
    <path d="M24 74H73V29" fill="none" stroke="#052239" stroke-width="9"/>
    <path d="M24 74H73V29" fill="none" stroke="#6bf6e0" stroke-width=".8" stroke-dasharray="2 2"/>
    <path d="M46 71l3 3-3 3m24-24 3-3 3 3" stroke="#fff" stroke-width="1.5" fill="none"/>
    </svg>
    <div class="pad start"></div><div class="pad turn"></div><div class="pad dock"></div>
    <div class="terminal"><svg viewBox="0 0 52 42" fill="none" stroke="currentColor" stroke-width="3">
      <rect x="3" y="2" width="46" height="31" rx="5"/><path d="m14 10 7 7-7 7m11-1h11M26 34v6m-12 0h24"/>
    </svg>Терминал</div>`;
}

export function editor() {
  return `<div class="commands" role="group" aria-label="Выбери команды в порядке выполнения">
    ${keys
      .map(
        (c) => `<button type="button" data-command="${c}">
      <span></span><svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="${commands[c][1]}"/></svg>
      ${commands[c][0]}</button>`,
      )
      .join('')}
    </div>
    <p id="program-log" role="status" aria-atomic="true"></p>
    <div class="program-controls">
      <button type="button" class="button-primary contact-primary" data-contact="run">Запустить</button>
      <button type="button" class="contact-text" data-contact="clear">Сбросить</button>
      <button type="button" class="button-primary contact-primary" data-contact="connected" hidden>К карте →</button>
    </div>`;
}

export function mountProgram(dialog, program, checkpoint, cue) {
  const art = dialog.querySelector('.contact-art');
  const log = dialog.querySelector('#program-log');
  const cards = [...dialog.querySelectorAll('[data-command]')];
  const button = (key) => dialog.querySelector(`[data-contact="${key}"]`);
  const run = button('run'),
    clear = button('clear'),
    next = button('connected');
  const order = program.order;
  let timer,
    running = false;
  function paint(message, step = -1) {
    for (const card of cards) {
      const key = card.dataset.command;
      const index = order.indexOf(key);
      card.querySelector('span').textContent = index < 0 ? '' : index + 1;
      card.setAttribute('aria-pressed', String(index >= 0));
      card.setAttribute('aria-label', commands[key][0] + (index < 0 ? '' : ', шаг ' + (index + 1)));
      card.classList.toggle('executing', running && index === step);
      card.disabled = running;
    }
    log.textContent =
      message ||
      (program.linked
        ? 'Карта доступна! Это линейный алгоритм — я выполнил команды одну за другой.'
        : order.length
          ? order.map((key) => commands[key][0]).join(' → ')
          : 'С чего начать? Выбери первую команду.');
    art.dataset.position = program.linked ? 'linked' : running ? art.dataset.position : 'start';
    next.hidden = !program.linked;
    clear.disabled = running || !order.length;
    clear.hidden = program.linked;
    run.textContent = running ? 'Выполняю…' : program.linked ? 'Повторить' : 'Запустить';
    run.disabled = running || order.length !== keys.length;
  }
  function edit(key) {
    if (running) return;
    const index = order.indexOf(key);
    if (!key) order.length = 0;
    else if (index < 0) order.push(key);
    else order.splice(index, 1);
    program.linked = false;
    paint();
    checkpoint();
  }
  function execute() {
    if (running || order.length !== 3) return;
    program.linked = false;
    running = true;
    checkpoint();
    art.dataset.position = 'start';
    let step = 0;
    function advance() {
      if (!dialog.open) return;
      const key = order[step];
      if (!key) {
        running = false;
        program.linked = true;
        paint();
        cue('decoded');
        checkpoint();
        next.focus({ preventScroll: true });
        return;
      }
      const at = art.dataset.position;
      const label = 'Шаг ' + (step + 1) + ' · ' + commands[key][0];
      let error;
      if (key === 'right' && at === 'start') art.dataset.position = 'turn';
      else if (key === 'up' && at === 'turn') art.dataset.position = 'dock';
      else if (key === 'link' && at === 'dock') art.dataset.position = 'connecting';
      else
        error =
          key === 'link'
            ? 'Я ещё не у терминала. Перенеси подключение в конец.'
            : 'Сверху нет пути. Начни с движения вправо.';
      paint(label, step);
      cue('tune');
      timer = setTimeout(() => {
        if (error) {
          running = false;
          paint(label + '. ' + error);
          cards.find((card) => card.dataset.command === key).focus({ preventScroll: true });
        } else {
          step++;
          advance();
        }
      }, 1050);
    }
    paint('На старте. Начинаю программу.');
    timer = setTimeout(advance, 480);
  }
  cards.forEach((card) => (card.onclick = () => edit(card.dataset.command)));
  clear.onclick = () => edit();
  run.onclick = execute;
  paint();
  return () => {
    clearTimeout(timer);
    delete art.dataset.position;
  };
}
