// Simplified teaching models for «Зов Земли». No external dependencies.
const range = (id, label, min, max, step, value, unit) => ({ id, label, type: 'range', min, max, step, value, unit });
const select = (id, label, value, options) => ({ id, label, type: 'select', value, options: options.map(([value, label]) => ({ value, label })) });
const num = (x, min, max, fallback) => x !== '' && x != null && Number.isFinite(Number(x))
  ? Math.min(max, Math.max(min, Number(x))) : fallback;
const fmt = (n, digits = 1) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(n);
const measure = (label, value) => ({ label, value: String(value) });
const SVG = (title, body) => '<svg viewBox="0 0 640 264" role="img" aria-label="' + title
  + '" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="638" height="262" rx="22" fill="#f3f8f6" stroke="#bfd3cc"/>'
  + '<g font-family="system-ui,sans-serif" font-size="16" fill="#19383a">' + body + '</g></svg>';
const tag = (x, y, label, fill = '#19383a', size = 17) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" fill="' + fill
  + '" font-weight="650" font-size="' + size + '">' + label + '</text>';
const water = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" fill="#c6e8ed"/>'
  + '<path d="M' + (x + 5) + ' ' + y + ' h' + (w - 10) + '" stroke="#4e98a7" stroke-width="2" stroke-dasharray="8 5"/>';
const boatLength = 12;
const rimHeight = 3;
const clayMass = 80;
const clayDensity = 1.65;
const waterDensity = 1;

function boatScene(width, cargo, immersed, sinks, compact) {
  const x = 420, waterline = 114, boatWidth = compact ? 54 : width * 16;
  const bottom = sinks ? 199 : waterline + immersed * 14;
  const depth = compact ? 37 : rimHeight * 14;
  const x0 = x - boatWidth / 2, x1 = x + boatWidth / 2;
  const hull = compact
    ? '<ellipse cx="' + x + '" cy="' + (bottom - depth/2) + '" rx="27" ry="' + depth/2 + '" fill="#ad624b" stroke="#703d34" stroke-width="3"/>'
    : '<path d="M' + x0 + ' ' + (bottom - depth) + ' V' + (bottom - 8) + ' Q' + x0 + ' ' + bottom + ' ' + (x0 + 8) + ' ' + bottom
    + ' H' + (x1 - 8) + ' Q' + x1 + ' ' + bottom + ' ' + x1 + ' ' + (bottom - 8) + ' V' + (bottom - depth)
    + '" fill="' + (sinks ? '#abd5db' : '#f6dfbd') + '" stroke="#914f38" stroke-width="6" stroke-linecap="round"/>';
  const stack = compact ? '' : Array.from({ length: Math.round(cargo / 10) }, (_, i) =>
    '<rect x="' + (x - 20 + (i % 5) * 8) + '" y="' + (bottom - 9 - Math.floor(i / 5) * 6) + '" width="7" height="5" rx="1" fill="#475872"/>').join('');
  return SVG('Схема опыта с пластилином и водой',
    tag(420, 42, compact ? 'Кусок пластилина' : 'Поперечный разрез лодки')
    + water(254, waterline, 332, 91) + hull + stack + tag(420, 235, sinks ? 'Тонет' : immersed===rimHeight ? 'На пределе' : 'Держится на воде', sinks ? '#923c31' : '#226359')
    + '<rect x="35" y="70" width="176" height="124" rx="17" fill="#fffdf5" stroke="#ddc999"/>'
    + tag(123, 108, 'Пластилин') + tag(123, 145, clayMass + ' г', '#914f38', 24)
    + tag(123, 172, 'масса постоянна', '#49615b', 14));
}

function waterRate(temp, stirred) {
  // Invented response curve for a qualitative comparison, not a physical rate law.
  return Math.round(100 / (1 + (temp - 20) / 55) / (stirred ? 1.65 : 1));
}
function sugarScene(waterTemp, stirred, seconds) {
  const referenceSeconds = waterRate(20, false);
  const drawGlass = (x, temp, mix, finish) => {
    const color = temp > 45 ? '#f5b69a' : '#96ccd9';
    const remaining = Math.max(0, 1 - 36 / finish) * 24;
    return '<path d="M' + (x - 64) + ' 64 L' + (x - 50) + ' 173 Q' + (x - 49) + ' 185 ' + (x - 38) + ' 185 H'
      + (x + 38) + ' Q' + (x + 49) + ' 185 ' + (x + 50) + ' 173 L' + (x + 64) + ' 64" fill="#fff" stroke="#345967" stroke-width="3"/>'
      + '<path d="M' + (x - 58) + ' 105 H' + (x + 58) + ' L' + (x + 50) + ' 170 Q' + (x + 49) + ' 182 ' + (x + 38)
      + ' 182 H' + (x - 38) + ' Q' + (x - 49) + ' 182 ' + (x - 50) + ' 170 Z" fill="' + color + '"/>'
      + (mix ? '<path d="M' + (x + 39) + ' 54 l-54 84 m-13 12 c24 13 44 14 67 0" fill="none" stroke="#535d69" stroke-width="4" stroke-linecap="round"/>' : '')
      + (remaining > 0 ? '<rect x="' + (x - remaining / 2) + '" y="' + (172 - remaining) + '" width="' + remaining + '" height="' + remaining + '" rx="3" fill="#fff7de" stroke="#b89964"/>' : '')
      + tag(x, 211, temp + ' °C · ' + (mix ? 'размешиваем' : 'без ложки'), '#31545b', 14)
      + tag(x, 237, finish + ' усл. с', '#25564a', 18);
  };
  return SVG('Модель: сахар в двух стаканах после 36 условных секунд',
    tag(320, 24, 'Через 36 условных секунд', '#49615b', 14) + tag(170, 48, 'Для сравнения') + tag(470, 48, 'Ваш опыт')
    + drawGlass(170, 20, false, referenceSeconds) + drawGlass(470, waterTemp, stirred, seconds));
}

const stairLength = 24;
function raceScene(u, tA, tB) {
  const finiteTimes = [tA, tB].filter(Number.isFinite);
  const moment = finiteTimes.length ? Math.min(...finiteTimes) : 0;
  const render = (x, y, motion, time, label, color) => {
    const progress = Number.isFinite(time) ? Math.min(1, moment / time) : 0;
    const px = x + 224 * progress, py = y - 100 * progress;
    const stairs = Array.from({ length: 8 }, () => ' h28 v-12.5').join('');
    return '<path d="M' + x + ' ' + y + stairs + ' h24" fill="none" stroke="#c5d2cc" stroke-width="9"/>'
      + '<path d="M' + (x - 2) + ' ' + (y + 10) + ' l224 -100" stroke="' + color + '" stroke-width="3" stroke-dasharray="6 6"/>'
      + '<circle cx="' + px + '" cy="' + (py - 17) + '" r="10" fill="' + color + '" stroke="#fff" stroke-width="2"/>'
      + tag(x + 124, y + 28, label + ': ' + motion, color, 15);
  };
  const label = u === 0 ? 'лента стоит' : 'лента вверх';
  const label2 = u === 0 ? 'лента стоит' : 'лента вниз';
  const timeLabel = finiteTimes.length ? 'Положение в момент первого финиша' : 'Никто не добрался до верха';
  return SVG('Два эскалатора одинаковой длины',
    tag(320, 38, timeLabel) + render(35, 202, label, tA, 'А', '#21637a') + render(355, 202, label2, tB, 'Б', '#a54832'));
}

const materials = {
  wood: { label: 'Дерево (сосна)', density: 0.55, fill: '#b5723e' },
  plastic: { label: 'Пластик (полипропилен)', density: 0.90, fill: '#429f91' },
  metal: { label: 'Металл (алюминий)', density: 2.70, fill: '#758194' }
};
function cubeScene(edge, material, ratio, sinks) {
  const size = edge * 10, x = 275, waterline = 112;
  const y = sinks ? 219 - size : waterline - size * (1 - ratio);
  const dx = size * 0.20;
  return SVG('Кубик в воде',
    tag(320, 42, material.label) + water(74, waterline, 492, 109)
    + '<rect x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" rx="2" fill="' + material.fill + '" stroke="#283c45" stroke-width="2"/>'
    + '<path d="M' + x + ' ' + y + ' l' + dx + ' ' + (-dx) + ' h' + size + ' l' + (-dx) + ' ' + dx + ' Z" fill="#e2ece4" stroke="#283c45" stroke-width="2"/>'
    + '<path d="M' + (x + size) + ' ' + y + ' l' + dx + ' ' + (-dx) + ' v' + size + ' l' + (-dx) + ' ' + dx + ' Z" fill="' + material.fill + '" stroke="#283c45" stroke-width="2"/>'
    + '<rect x="76" y="' + waterline + '" width="488" height="109" fill="#7fbfce" fill-opacity="0.28" rx="4"/>'
    + '<path d="M76 112 H564" stroke="#4e98a7" stroke-width="2" stroke-dasharray="8 5"/>'
    + tag(320, 237, 'Ребро: ' + fmt(edge) + ' см · ' + (sinks ? 'тонет' : 'плавает'), sinks ? '#923c31' : '#226359'));
}

export const labs = {
  2: {
    title: 'Почему пластилин тонет, а лодка — нет?',
    prompt: 'Из одного и того же куска пластилина можно слепить широкую или узкую лодку. Что будет, если положить груз? Сначала сравни лодки с одинаковым грузом, затем выясни, при каком грузе каждая начнёт тонуть. Проверь и сам кусок пластилина.',
    controls: [
      select('shape', 'Форма пластилина', 'boat', [['boat', 'Лодка с бортиками'], ['piece', 'Сплошной кусок']]),
      range('width', 'Ширина лодки', 3, 10, 0.5, 6, 'см'),
      range('cargo', 'Груз в лодке', 0, 300, 10, 70, 'г')
    ],
    guidance: 'Длина лодки 12 см, высота бортиков 3 см. Масса пластилина всегда 80 г. В этой модели борта тонкие, вода не попадает внутрь, пока не поднялась до края. У куска пластилина нет полости: ширина и груз на него не действуют.',
    compute(values = {}) {
      const width = num(values.width, 3, 10, 6);
      const cargo = num(values.cargo, 0, 300, 70);
      const compact = values.shape === 'piece';
      const total = clayMass + (compact ? 0 : cargo);
      const maxDisplacement = compact ? clayMass / clayDensity : boatLength * width * rimHeight;
      const limit = maxDisplacement * waterDensity;
      const sinks = total > limit;
      const atRim = !compact && total === limit;
      const summary = compact
        ? 'Кусок тонет: весь пластилин вместе вытесняет меньше воды, чем нужно, чтобы удержать его массу.'
        : sinks ? 'Лодка тонет: до уровня бортиков она не вытесняет достаточно воды для такой массы.'
          : atRim ? 'Лодка на пределе: вода у самого края. В модели добавление любого груза приведёт к затоплению.'
            : 'Лодка держится на воде. Вода не доходит до края бортиков.';
      return {
        summary,
        measurements: [
          measure('Общая масса', fmt(total) + ' г'),
          measure('Максимальный вытесненный объём', fmt(maxDisplacement) + ' см³'),
          measure(compact ? 'Масса воды при полном погружении' : 'Предельный груз', fmt(compact ? limit : limit - clayMass) + ' г'),
          measure('Результат', sinks ? 'тонет' : atRim ? 'на пределе' : 'плавает')
        ],
        scene: boatScene(width, cargo, compact ? 0 : Math.min(rimHeight, total / (waterDensity * boatLength * width)), sinks, compact)
      };
    }
  },
  5: {
    title: 'Горячая вода и холодная вода',
    prompt: 'В два стакана положили одинаковые кусочки сахара. В одном стакане вода 20 °C, её не размешивают. Для второго выбери температуру и реши, размешивать ли. Чтобы понять влияние каждого условия, меняй за один опыт только один параметр.',
    controls: [
      range('temperature', 'Температура воды во втором стакане', 20, 80, 5, 60, '°C'),
      select('mixing', 'Размешивание во втором стакане', 'no', [['no', 'Без размешивания'], ['yes', 'Размешивать']])
    ],
    guidance: 'Это упрощённая иллюстрация двух тенденций, а не измерение. Условные секунды не предсказывают время в настоящем стакане. Количество воды и размер кусочков одинаковы.',
    compute(values = {}) {
      const temp = num(values.temperature, 20, 80, 60);
      const mix = values.mixing === 'yes';
      const reference = waterRate(20, false), trial = waterRate(temp, mix);
      return {
        summary: reference === trial ? 'При одинаковых условиях модель показывает одинаковое время.'
          : 'Во втором стакане сахар растворяется быстрее. Чтобы узнать причину, сравни два опыта, где менялся только один параметр.',
        measurements: [
          measure('Стакан для сравнения', reference + ' усл. с'),
          measure('Второй стакан', trial + ' усл. с'),
          measure('Разница', (reference - trial) + ' усл. с')
        ],
        scene: sugarScene(temp, mix, trial)
      };
    }
  },
  6: {
    title: 'Кто быстрее?',
    prompt: 'Оба участника стартуют внизу одновременно и бегут вверх по двум эскалаторам одинаковой длины. Под участником А ступени движутся вверх, под участником Б — вниз. Сначала сравни одинаковые скорости бега, а потом проверь, что изменится, если эскалаторы остановятся.',
    controls: [
      range('belt', 'Скорость ступеней', 0, 2, 0.1, 0.5, 'м/с'),
      range('runnerA', 'Скорость бега А по ступеням', 0.2, 3, 0.1, 1.2, 'м/с'),
      range('runnerB', 'Скорость бега Б по ступеням', 0.2, 3, 0.1, 1.2, 'м/с')
    ],
    guidance: 'Учебная модель, не опыт на настоящем эскалаторе. Длина каждого пути 24 м. Скорости постоянны. Если лента уносит участника Б вниз не медленнее его бега вверх, до верха он не доберётся.',
    compute(values = {}) {
      const u = num(values.belt, 0, 2, 0.5), a = num(values.runnerA, 0.2, 3, 1.2), b = num(values.runnerB, 0.2, 3, 1.2);
      const vA = a + u, vB = b - u;
      const tA = stairLength / vA, tB = vB > 1e-10 ? stairLength / vB : Infinity;
      const summary = !Number.isFinite(tB) ? 'А доберётся до верха, а Б не финиширует: ступени движутся вниз не медленнее, чем Б бежит вверх по ступеням.'
        : Math.abs(tA - tB) < 1e-8 ? 'Оба доберутся до верха одновременно.' : (tA < tB ? 'Участник А' : 'Участник Б') + ' доберётся до верха первым.';
      return {
        summary,
        measurements: [
          measure('Скорость А относительно здания', fmt(vA) + ' м/с вверх'),
          measure('Скорость Б относительно здания', vB < -1e-10 ? fmt(-vB) + ' м/с вниз' : vB > 1e-10 ? fmt(vB) + ' м/с вверх' : '0 м/с'),
          measure('Время А', fmt(tA) + ' с'),
          measure('Время Б', Number.isFinite(tB) ? fmt(tB) + ' с' : 'не доберётся')
        ],
        scene: raceScene(u, tA, tB)
      };
    }
  },
  9: {
    title: 'Тонет или не тонет?',
    prompt: 'Опусти в воду кубики из разных материалов. Сперва меняй материал, сохраняя размер кубика, затем проверь большой и маленький кубики из одного материала. Может ли один деревянный кубик утонуть только потому, что он больше?',
    controls: [
      select('material', 'Материал кубика', 'wood', Object.entries(materials).map(([id, material]) => [id, material.label])),
      range('edge', 'Длина ребра', 2, 8, 0.5, 4, 'см')
    ],
    guidance: 'Кубики сплошные и однородные, без полостей и покрытий. Плотность воды в модели 1 г/см³. Выбран конкретный вид пластика: другие пластики могут вести себя иначе.',
    compute(values = {}) {
      const id = Object.hasOwn(materials, values.material) ? values.material : 'wood';
      const material = materials[id];
      const edge = num(values.edge, 2, 8, 4), volume = edge ** 3;
      const ratio = material.density / waterDensity, sinks = ratio > 1;
      return {
        summary: sinks ? 'Кубик тонет: его материал плотнее воды. При изменении размера плотность остаётся той же.'
          : 'Кубик плавает: его материал менее плотный, чем вода. Если увеличить размер, масса и объём возрастут вместе, а плотность не изменится.',
        measurements: [
          measure('Объём', fmt(volume, 2) + ' см³'),
          measure('Масса', fmt(volume * material.density, 2) + ' г'),
          measure('Плотность материала', fmt(material.density, 2) + ' г/см³'),
          measure('Результат', sinks ? 'тонет' : 'плавает: под водой ' + fmt(ratio * 100, 0) + '% объёма')
        ],
        scene: cubeScene(edge, material, ratio, sinks)
      };
    }
  }
};

