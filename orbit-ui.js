// Static starfield, independent of WebGL. Only redraw on viewport changes.
export function sky(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  function render() {
    let seed = 9783;
    const rng = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      ratio = Math.min(devicePixelRatio, 1.45);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.scale(ratio, ratio);
    const mist = (x, y, r, rgb, alpha) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (let i = 0; i < 1900; i++) {
      const k = rng(),
        x = k * w,
        y = h * (1.16 - 0.95 * k + (rng() + rng() + rng() - 1.5) * 0.23);
      mist(x, y, Math.min(w, h) * (0.012 + 0.12 * rng()), i % 3 ? '36,107,194' : '104,75,166', 0.019 * rng());
    }
    for (let i = 0; i < (w * h) / 510; i++) {
      const x = rng() * w,
        y = rng() * h,
        k = rng() ** 8,
        opacity = 0.12 + k * 0.7 + rng() * 0.23;
      const r = 0.35 + k * 0.66;
      ctx.fillStyle = 'rgba(201,228,255,' + opacity + ')';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (k > 0.96) {
        mist(x, y, 12, '102,184,255', 0.38);
        ctx.fillStyle = '#c6eeffa3';
        ctx.fillRect(x - 0.35, y - 5, 0.7, 10);
        ctx.fillRect(x - 4, y - 0.35, 8, 0.7);
      }
    }
  }
  render();
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(render, 150);
  });
}

export const stationNames = {
  1: 'Полёт мяча',
  2: 'Пластилиновая лодка',
  3: 'Маятник',
  4: 'Свет и тень',
  5: 'Сахар в воде',
  6: 'Два эскалатора',
  9: 'Плавучесть кубика',
  10: 'Шарик на горке',
};
const glyphs = {
  1: '<circle cx="18" cy="8" r="4"/><path d="M2 18Q5 4 12 6M4 21h16"/>',
  2: '<path d="M2 11h20l-4 7H6zM12 4v7m0-7 6 3h-6M2 21q2-2 5 0t5 0 5 0 5 0"/>',
  3: '<path d="M4 3h16M12 3l-6 12m6-12 7 15M12 20q4 0 8-2"/><circle cx="5" cy="17" r="3"/>',
  4: '<circle cx="6" cy="12" r="3"/><path d="M11 9l7-4m-7 10 7 4m3-16v18M14 9v6"/>',
  5: '<path d="M4 6h16l-2 15H6zM6 12q2-2 6 0t7 0M17 2l-5 12M9 16h1m4 1h1"/>',
  6: '<path d="M2 16h5L18 5h4v4h-3L8 20H2z"/><circle cx="7" cy="5" r="2"/><path d="M5 13V9h4v3"/>',
  9: '<use href="#cube"/>',
  10: '<path d="M3 8v12h18M3 8q6 11 15 12"/><circle cx="10" cy="8" r="4"/>',
};
export const glyph = (id) => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">' + glyphs[id] + '</svg>';
const nodes = [
  [19, 32],
  [39, 18],
  [63, 20],
  [82, 40],
  [57, 45],
  [33, 52],
  [46, 77],
  [73, 70],
];
export function plotRoute(ids, draft, escape) {
  const map = document.querySelector('#map-nodes'),
    list = document.querySelector('#station-list');
  const path = 'M' + nodes.map(([x, y]) => x + ' ' + y).join(' L');
  map.innerHTML = '<svg aria-hidden="true" viewBox="0 0 100 100"><path d="' + path + '"/></svg>';
  list.replaceChildren();
  for (const [j, id] of ids.entries()) {
    const [x, y] = nodes[j],
      number = String(id).padStart(2, '0'),
      d = draft(id),
      bonus = id === 5;
    const saved = Boolean(d.saved),
      played = Boolean(d.informatics?.summary);
    const label = stationNames[id],
      status =
        (bonus ? 'Дополнительная станция. ' : '') +
        (saved ? 'Вывод сохранён. ' : '') +
        (played ? 'Игра пройдена.' : '');
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'map-pin';
    node.style.left = x + '%';
    node.style.top = y + '%';
    node.dataset.lab = id;
    node.textContent = number;
    node.setAttribute('aria-label', number + '. ' + label + '. ' + status);
    node.title = label;
    if (saved) node.classList.add('done');
    map.append(node);
    const li = document.createElement('li');
    li.value = id;
    li.innerHTML =
      '<button class="station" type="button" data-lab="' +
      id +
      '"><span class="station-number">' +
      number +
      '</span>' +
      glyph(id) +
      '<span class="station-name">' +
      escape(label) +
      (bonus ? ' <small>доп.</small>' : '') +
      '</span>' +
      '<span class="station-badges"><span class="sr-only">' +
      escape(status) +
      '</span>' +
      (saved ? '<span title="Вывод сохранён">✓<span> Вывод</span></span>' : '') +
      (played ? '<span title="Игра пройдена">✓<span> Игра</span></span>' : '') +
      '</span>' +
      '<svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></button>';
    list.append(li);
    const row = li.firstChild;
    for (const el of [node, row]) {
      for (const event of ['pointerenter', 'focus', 'pointerleave', 'blur'])
        el.addEventListener(event, () => {
          const on = ['pointerenter', 'focus'].includes(event);
          node.classList.toggle('lit', on);
          row.classList.toggle('lit', on);
        });
    }
  }
}

export const components = [
  ['Ввод', 'Круглый сенсор за экраном получает число. Например, дальность броска мяча в метрах.'],
  [
    'Хранение',
    'Модуль на груди запоминает результат вместе с углом и скоростью броска. Так можно сравнить два опыта.',
  ],
  ['Вывод', 'На экране виден результат. По двум записям ЛУМА может показать, какой бросок был дальше.'],
];
export const questions = [
  'Какая догадка изменилась после опыта? Назовите число, которое вас убедило.',
  'Как ещё можно проверить ваш вывод, изменив только одно условие?',
  'Как объяснить одно открытие другой команде с помощью рисунка или примера?',
  'Как вы разделили работу и что помогло вам договориться об общем выводе?',
];
