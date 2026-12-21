// Four deterministic virtual experiments for «Зов Земли». SI units in physics, cm in tabletop controls.
const gEarth = 9.81;
const fmt = (n, digits = 2) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(n);
const unit = (n, u, digits = 2) => fmt(n, digits) + ' ' + u;
const numeric = (v, min, max, fallback) => {
  const x = Number(v);
  return v == null || v === '' || !Number.isFinite(x) ? fallback : Math.min(max, Math.max(min, x));
};
const range = (id, label, min, max, step, value, unit) => ({ id, label, type: 'range', min, max, step, value, unit });
const measure = (label, value) => ({ label, value });
const svg = (label, body, bg = '#eaf5ee') => '<svg viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + label + '"><rect width="640" height="280" rx="18" fill="' + bg + '"/>' + body + '</svg>';
const label = (x, y, text, extras = '') => '<text x="' + x + '" y="' + y + '" fill="#173c39" font-size="16" font-family="system-ui,sans-serif" ' + extras + '>' + text + '</text>';
const line = (x1, y1, x2, y2, extras = '') => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" ' + extras + '/>';
const circle = (x, y, r, extras = '') => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" ' + extras + '/>';
const motionOK = () => typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const ballPath = (velocity, angle) => {
  const theta = angle * Math.PI / 180;
  const sin = Math.sin(theta);
  const xSpeed = angle === 90 ? 0 : velocity * Math.cos(theta);
  const ySpeed = velocity * sin;
  const duration = 2 * ySpeed / gEarth;
  const maxHeight = ySpeed ** 2 / (2 * gEarth);
  const distance = xSpeed * duration;
  return { duration, maxHeight, distance, velocity, points: Array.from({ length: 41 }, (_, i) => {
    const t = duration * i / 40;
    return [xSpeed * t, Math.max(0, ySpeed * t - gEarth * t * t / 2)];
  }) };
};
const ballScene = (data) => {
  const x0 = 45;
  const y0 = 224;
  // Keep both axes on the same scale. Trials at the same speed share it.
  const sx = 337 / (data.velocity ** 2 / gEarth);
  const sy = sx;
  const coords = data.points.map(([x, y]) => [Math.round(x0 + sx * x), Math.round(y0 - sy * y)]);
  const d = 'M' + coords.map(pair => pair.join(' ')).join(' L');
  const end = coords.at(-1)[0];
  const animation = motionOK() && data.duration > 0
    ? '<circle r="8" fill="#ef8c45"><animateMotion dur="' + data.duration.toFixed(2) + 's" path="' + d + '" fill="freeze"/></circle>' : '';
  return svg('Траектория мяча и место приземления', '<path d="M0 224h640v56H0z" fill="#d0e5c7"/>' +
    line(0, y0, 640, y0, 'stroke="#568661" stroke-width="2"') +
    '<path d="' + d + '" fill="none" stroke="#226b68" stroke-width="3" stroke-dasharray="6 5"/>' +
    circle(x0, y0, 7, 'fill="#fff9de" stroke="#396f64" stroke-width="3"') +
    circle(end, y0, 5, 'fill="#b85628"') + animation +
    label(32, 32, 'Вид сбоку · траектория') +
    label(605, 32, unit(data.distance,'м'), 'text-anchor="end"') +
    label(24, 257, end === x0 ? 'Старт и приземление' : 'Старт') +
    (end > x0 ? label(Math.max(end,108), 257, 'Приземление') : ''));
};

const pendulumScene = (length, mass, moon, period) => {
  const cx = 320;
  const cy = 59;
  const arm = 75 + 96 * (length - .2) / 1.8;
  const bob = 11 + 12 * (mass - 50) / 450;
  const angle = 10;
  const animation = motionOK()
    ? '<animateTransform attributeName="transform" type="rotate" values="10 320 59;-10 320 59;10 320 59" dur="' + period.toFixed(3) +
      's" repeatCount="1" calcMode="spline" keySplines=".35 0 .65 1;.35 0 .65 1"/>' : '';
  return svg('Маятник: нить и груз', '<path d="M235 46h170v13H235z" fill="#527871"/>' +
    circle(cx, cy, 5, 'fill="#102f36"') +
    line(cx, cy, cx, cy + arm + 17, 'stroke="#79a59a" stroke-dasharray="5 6"') +
    '<g transform="rotate(' + angle + ' 320 59)">' + animation +
    line(cx, cy, cx, cy + arm, 'stroke="#2c5d5e" stroke-width="3"') +
    circle(cx, cy + arm, bob, 'fill="#eda16a" stroke="#904519" stroke-width="2"') + '</g>' +
    '<rect x="28" y="215" width="157" height="42" rx="12" fill="#fffdf3"/>' +
    label(43, 242, moon ? 'Место: Луна' : 'Место: Земля'), moon ? '#e5e9f2' : '#e8f4ec');
};

const shadowScene = (figure, screen, height) => {
  const originX = 64;
  const y = 126;
  const scale = 445 / 160;
  const xF = originX + figure * scale;
  const xS = originX + screen * scale;
  // Common vertical scale for both object and shadow; max magnification is 160 / 20.
  const half = 84 * 10 / 80;
  const halfShadow = half * height / 10;
  return svg('Лампа, фигурка и размер тени на стене', '<path d="M' + originX + ' ' + y + ' L' + xS + ' ' + (y - halfShadow) +
    ' L' + xS + ' ' + (y + halfShadow) + ' Z" fill="#f3c767" fill-opacity=".29"/>' +
    line(originX, y, xS, y - halfShadow, 'stroke="#b56c25" stroke-dasharray="6 4"') +
    line(originX, y, xS, y + halfShadow, 'stroke="#b56c25" stroke-dasharray="6 4"') +
    '<rect x="' + xS + '" y="25" width="19" height="202" rx="3" fill="#a5a9a0"/>' +
    line(xS + 2, y - halfShadow, xS + 2, y + halfShadow, 'stroke="#243d48" stroke-width="8" stroke-linecap="round"') +
    circle(originX, y, 15, 'fill="#ffc961" stroke="#b16726" stroke-width="2"') +
    '<rect x="' + (xF - 4) + '" y="' + (y - half) + '" width="8" height="' + 2 * half + '" rx="2" fill="#346f5e"/>' +
    label(63, 253, 'Лампа', 'text-anchor="middle"') +
    label(xF, (xS-xF<68||xF-originX<80)?227:253, 'Фигурка', 'text-anchor="middle"') +
    label(xS + 3, 253, 'Стена'), '#f7f3e7');
};

const rampScene = (h, distance, v0, time) => {
  const xA = 39;
  const xB = 191;
  const xC = xB + 380 * distance / 80;
  const tableY = 201;
  const yA = tableY - h * 23;
  const roller = motionOK() ? (() => {
    const rampTime = 0.6;
    const snapshots = [[0, xA, yA - 9], [rampTime, xB, tableY - 9]];
    for (let i = 1; i <= 20; i++) {
      const t = time * i / 20;
      const frac = (v0 * t - .5 * .35 * t * t) / (distance / 100);
      snapshots.push([rampTime + t, xB + (xC - xB) * Math.max(0, Math.min(1, frac)), tableY - 9]);
    }
    const last = rampTime + time;
    const times = snapshots.map(it => (it[0] / last).toFixed(4)).join(';');
    return '<circle r="9" fill="#ec884b" stroke="#9e4e25" stroke-width="2"><animate attributeName="cx" values="' +
      snapshots.map(it => it[1].toFixed(2)).join(';') + '" keyTimes="' + times + '" dur="' + last.toFixed(3) +
      's" fill="freeze"/><animate attributeName="cy" values="' + snapshots.map(it => it[2].toFixed(2)).join(';') +
      '" keyTimes="' + times + '" dur="' + last.toFixed(3) + 's" fill="freeze"/></circle>';
  })() : '';
  return svg('Желоб, стол и расстояние от края желоба до остановки шарика',
    '<path d="M18 201h608v44H18z" fill="#dec3a0"/>' +
    '<path d="M' + xA + ' ' + yA + ' L' + xB + ' ' + tableY + ' H618" fill="none" stroke="#547b69" stroke-width="4"/>' +
    line(xA, yA + 4, xA, tableY, 'stroke="#777a74" stroke-width="4"') +
    line(xB, 211, xC, 211, 'stroke="#8e4d24" stroke-width="3"') +
    line(xB, 207, xB, 219, 'stroke="#8e4d24" stroke-width="2"') +
    line(xC, 207, xC, 219, 'stroke="#8e4d24" stroke-width="2"') +
    circle(xC, tableY - 9, 8, 'fill="#fff9eb" stroke="#975029" stroke-width="2" stroke-dasharray="3 2"') + roller +
    label(40, 35, 'Высота горки показана крупнее') +
    label(190, 239, 'Отсюда измеряем путь', 'text-anchor="middle"') +
    label(545, 266, 'Вид сбоку · схема', 'text-anchor="middle"'), '#ecf4ed');
};

export const labs = {
  1: {
    title: 'Как далеко улетит мяч?',
    prompt: 'Мяч бросают с земли. Проверь, как дальность зависит от начальной скорости мяча и угла броска. Сначала оставь скорость постоянной, сравни несколько углов и найди самый дальний бросок. Затем при одном угле сравни разные скорости.',
    guidance: 'Под «силой броска» в этой модели понимаем начальную скорость мяча: численно мы меняем не силу, а скорость. Мяч вылетает с уровня земли и падает на тот же уровень. Сопротивлением воздуха пренебрегаем.',
    controls: [range('speed', 'Начальная скорость', 4, 22, 1, 12, 'м/с'), range('angle', 'Угол броска', 5, 90, 1, 30, '°')],
    compute({ speed, angle }) {
      const data = ballPath(numeric(speed, 4, 22, 12), numeric(angle, 5, 90, 30));
      return {
        summary: 'Мяч приземлился в ' + unit(data.distance, 'м') + ' по горизонтали от места броска.',
        measurements: [measure('Дальность', unit(data.distance, 'м')), measure('Высота траектории', unit(data.maxHeight, 'м')), measure('Время полёта', unit(data.duration, 'с'))],
        scene: ballScene(data),
      };
    },
  },
  3: {
    title: 'От чего зависит качание маятника?',
    prompt: 'На нитке висит груз. Выясни, что меняет темп качания. Сравни два опыта с разной длиной, затем два опыта с разной массой. Оставив нить и груз прежними, перенеси маятник с Земли на Луну.',
    guidance: 'Одно полное колебание: от крайнего положения до другого крайнего и обратно. Секундомер модели показывает время десяти полных колебаний. Отклонение небольшое (10°); трением и сопротивлением воздуха пренебрегаем.',
    controls: [
      range('length', 'Длина нити', .2, 2, .1, 1, 'м'),
      range('mass', 'Масса груза', 50, 500, 50, 150, 'г'),
      { id: 'place', label: 'Где качается маятник?', type: 'select', value: 'earth', options: [{ value: 'earth', label: 'Земля' }, { value: 'moon', label: 'Луна' }] },
    ],
    compute({ length, mass, place }) {
      const l = numeric(length, .2, 2, 1);
      const m = numeric(mass, 50, 500, 150);
      const moon = place === 'moon';
      const period = 2 * Math.PI * Math.sqrt(l / (moon ? 1.62 : gEarth));
      return {
        summary: 'Секундомер: 10 полных колебаний за ' + unit(10 * period, 'с') + '.',
        measurements: [measure('Одно колебание', unit(period, 'с')), measure('Десять колебаний', unit(10 * period, 'с'))],
        scene: pendulumScene(l, m, moon, period),
      };
    },
  },
  4: {
    title: 'Почему тень больше фигурки?',
    prompt: 'Фигурка стоит между лампой и стеной. Проверь, как меняется размер тени, если двигать только фигурку. Затем останови фигурку и перемещай только стену. Найди настройки, при которых тень будет в два раза выше фигурки.',
    guidance: 'Лампу заменяет маленький источник света. Фигурка высотой 10 см стоит вертикально; стена всегда находится за ней. Расстояния измеряем от лампы. Схема показывает вид сбоку.',
    controls: [
      range('figure', 'От лампы до фигурки', 20, 70, 5, 40, 'см'),
      range('screen', 'От лампы до стены', 80, 160, 10, 100, 'см'),
    ],
    compute({ figure, screen }) {
      const f = numeric(figure, 20, 70, 40);
      const s = numeric(screen, 80, 160, 100);
      const height = 10 * s / f;
      return {
        summary: 'Высота тени на стене — ' + unit(height, 'см') + '.',
        measurements: [measure('Высота фигурки', '10 см'), measure('Высота тени', unit(height, 'см')), measure('Тень выше фигурки во сколько раз', fmt(s / f))],
        scene: shadowScene(f, s, height),
      };
    },
  },
  10: {
    title: 'Как высота горки влияет на путь шарика?',
    prompt: 'Отпусти шарик с верхнего края наклонного желоба без толчка. Отметь, как далеко он прокатится по столу после выезда из желоба. Начни с 1 см, затем постепенно поднимай край желоба, не меняя шарик и поверхность стола.',
    guidance: 'Измеряем только путь по столу от нижнего конца желоба до остановки, не длину желоба. В модели шарик катится без проскальзывания, а стол замедляет его с постоянной величиной. Числа модели не обязаны совпадать с опытом на настоящем столе.',
    controls: [range('height', 'Высота верхнего края желоба над столом', 1, 4, .5, 1, 'см')],
    compute({ height }) {
      const h = numeric(height, 1, 4, 1);
      // Solid sphere: mgh = 7/10 mv²; tabletop effective constant rolling deceleration.
      const deceleration = .35;
      const v0 = Math.sqrt((10 / 7) * gEarth * h / 100);
      const time = v0 / deceleration;
      const distance = 100 * v0 * v0 / (2 * deceleration);
      return {
        summary: 'После выезда из желоба шарик прокатился по столу ' + unit(distance, 'см') + '.',
        measurements: [measure('Путь по столу', unit(distance, 'см')), measure('Время движения по столу', unit(time, 'с'))],
        scene: rampScene(h, distance, v0, time),
      };
    },
  },
};

