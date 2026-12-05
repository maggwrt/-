const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};

const finitePositive = v => typeof v === 'number' && Number.isFinite(v) && v > 0;
const format = value => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(value);

function estimate(trial, compute) {
  let measurements = trial?.measurements;
  if (trial?.settings && typeof compute === 'function') {
    try { measurements = compute(trial.settings)?.measurements ?? measurements; } catch { /* use the saved trial */ }
  }
  const measurement = measurements?.find(x => x.label === 'Высота тени');
  const cm = Number(String(measurement?.value ?? '').match(/\d+(?:[,.]\d+)?/)?.[0]?.replace(',', '.'));
  return finitePositive(cm) ? cm : null;
}

// We view the model's flat shadow head-on. Only its height is measured in the
// physical experiment; the half-width / height ratio is a raster-view assumption.
function raster(n, height, frame) {
  const width = height / 2;
  const cell = frame / n;
  return Array.from({ length:n }, (_, r) => Array.from({ length:n }, (_, c) => {
    const x = -frame / 2 + (c + .5) * cell;
    const y = frame / 2 - (r + .5) * cell;
    return Math.abs(x) <= width / 2 && Math.abs(y) <= height / 2 ? '1' : '0';
  }).join(''));
}

function gridImage(rows, caption) {
  const figure = el('figure', '', 'info-data');
  figure.style.margin = '0';
  const picture = el('div', '', 'info-grid');
  picture.setAttribute('role','img');
  const shaded = rows.join('').split('1').length - 1;
  picture.setAttribute('aria-label',caption + ': ' + rows.length + ' на ' + rows.length + ', тёмных клеток ' + shaded);
  Object.assign(picture.style,{
    display:'grid',gridTemplateColumns:'repeat(' + rows.length + ', minmax(0, 1fr))',
    gap:'2px',padding:'4px',aspectRatio:'1 / 1',width:'100%',maxWidth:'9.7rem',
    background:'#aab9be',border:'1px solid #72848c',borderRadius:'.35rem',boxSizing:'border-box'
  });
  for (const bit of rows.join('')) {
    const tile = el('span', '', 'info-tile');
    tile.style.cssText = 'min-width:0;min-height:0;border:0;border-radius:1px;padding:0;aspect-ratio:1/1;background:' + (bit === '1' ? '#294050' : '#f4f4e5');
    tile.setAttribute('aria-hidden','true');
    picture.append(tile);
  }
  figure.append(picture, el('figcaption',caption,'small'));
  return figure;
}

function pack(trials, compute) {
  return (Array.isArray(trials) ? trials : []).map((trial,index) => ({ index, trial, height:estimate(trial,compute) }))
    .filter(x => x.height !== null);
}

function mount(host, ctx) {
  const trials = pack(ctx.trials, ctx.compute);
  if (!trials.length) {
    host.replaceChildren(el('p','Сначала проведите опыт с лампой: для передачи кадра нужна запись о высоте тени.','info-feedback'));
    return;
  }
  const previous = ctx.prior?.artifact;
  let index = trials.findIndex(t => t.index === previous?.trialNumber - 1);
  if (index < 0) index = trials.length - 1;
  let dimension = previous?.resolution === 9 ? 9 : 5, receiver = false, built = false;
  const uid = 'shadow-code-' + (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2));
  function lineControl(label, select, suffix) {
    const wrap = el('label',label,'info-field');
    select.id = uid + suffix;
    wrap.htmlFor = select.id;
    wrap.append(select);
    return wrap;
  }
  function render(focusReceiver = false) {
    const selection = trials[index], h = selection.height;
    const frame = Math.max(12, Math.ceil(h * 1.35 / 5) * 5);
    const five = raster(5,h,frame), nine = raster(9,h,frame), target = dimension === 5 ? five : nine;
    const plate = el('section');
    const choices = el('div','','info-field');
    const trialSelect = el('select'); trialSelect.setAttribute('aria-label','Опыт из журнала');
    trials.forEach((v,i) => {
      const o = el('option','Опыт ' + (v.index + 1) + ' · высота тени ' + format(v.height) + ' см');
      o.value = String(i); o.selected = i === index; trialSelect.append(o);
    });
    const dimensions = el('select'); dimensions.setAttribute('aria-label','Размер решётки для передачи');
    [5,9].forEach(n => { const o=el('option',n + ' × ' + n + ' · ' + n*n + ' бит'); o.value=String(n); o.selected=n===dimension; dimensions.append(o); });
    const reset = () => { receiver = false; built = false; render(); };
    trialSelect.addEventListener('change',() => { index=Number(trialSelect.value); reset(); host.querySelector('#' + uid + '-trial')?.focus(); });
    dimensions.addEventListener('change',() => { dimension=Number(dimensions.value); reset(); host.querySelector('#' + uid + '-dimension')?.focus(); });
    choices.append(lineControl('Опыт из журнала',trialSelect,'-trial'),lineControl('Кадр для передачи',dimensions,'-dimension'));
    plate.append(choices,el('p','Модель измеряет высоту тени. Для растрового вида спереди считаем силуэт прямоугольным, шириной в половину его высоты. Обе решётки покрывают один и тот же кадр; тёмная клетка — 1, светлая — 0.','small'));

    const title = el('h4', receiver ? '2. Приёмник: восстановите растровый кадр' : '1. Передатчик: сравните и отправьте кадры');
    plate.append(title);
    if (!receiver) {
      const panels = el('div');
      panels.style.cssText='display:flex;flex-wrap:wrap;gap:1rem;margin-block:.6rem 1rem';
      panels.append(gridImage(five,'5 × 5 • 25 бит'),gridImage(nine,'9 × 9 • 81 бит'));
      const send = el('button','Передать код приёмнику','info-action'); send.type='button';
      send.addEventListener('click',() => { receiver=true; built=false; render(true); });
      plate.append(panels, el('p','У мелких клеток меньше ступенька на границе изображения, но для передачи нужно больше цифр. Код идёт по строкам сверху вниз, слева направо.','small'), send);
    } else {
      plate.append(el('p','Сообщение от передатчика. Перенесите код в поле, сохраняя порядок строк. До проверки исходная картинка скрыта.'));
      const message = el('pre',target.join('\n'),'info-data');message.style.cssText='width:fit-content;max-width:100%;letter-spacing:.13em;line-height:1.55';
      message.setAttribute('aria-label','Принятое сообщение: ' + target.map((r,i) => 'строка ' + (i+1) + ': ' + r.split('').join(' ')).join('; '));
      const form = el('form');
      const input = el('textarea');
      input.rows=dimension; input.cols=dimension+2; input.spellcheck=false; input.autocapitalize='off'; input.setAttribute('autocorrect','off'); input.maxLength=dimension*(2*dimension+3);
      input.style.cssText='width:min(100%,17rem);font-family:monospace;letter-spacing:.1em;line-height:1.55';
      input.placeholder='Одна строка из ' + dimension + ' цифр';
      const compare = el('select');
      for (const [value,text] of [['','Выберите ответ'],['coarse','5 × 5: точнее и больше данных'],['fine','9 × 9: точнее и больше данных'],['same','Одинаковая точность и объём']]) {
        const o=el('option',text);o.value=value;compare.append(o);
      }
      const preview = el('div');
      const feedback = el('p','','info-feedback');feedback.setAttribute('role','status');
      const submit = el('button','Восстановить изображение','info-action');submit.type='submit';
      const sendBack=el('button','Вернуться к передатчику','info-action');sendBack.type='button';
      sendBack.addEventListener('click',() => { receiver=false; built=false; render(); host.querySelector('button')?.focus(); });
      const save=el('button','Сохранить передачу','info-action');save.type='button';save.disabled=true;
      const sync = () => { save.disabled = !built || compare.value !== 'fine'; };
      input.addEventListener('input',() => { built=false;preview.replaceChildren();feedback.textContent='';sync(); });
      compare.addEventListener('change',() => {
        if (compare.value && compare.value !== 'fine') feedback.textContent='Сравните размеры клеток и количество цифр: 25 и 81.';
        else if (built) feedback.textContent='Кадр совпал. Можно сохранить передачу.';
        sync();
      });
      form.addEventListener('submit',event => {
        event.preventDefault();built=false;
        const rows=input.value.trim().split(/\r?\n/).map(x => x.replace(/[ \t]/g,''));
        if (rows.length !== dimension || rows.some(r => r.length !== dimension || /[^01]/.test(r))) {
          preview.replaceChildren();feedback.textContent='Нужно ' + dimension + ' строк по ' + dimension + ' цифр. Используйте только 0 и 1.';sync();return;
        }
        preview.replaceChildren(gridImage(rows,'Кадр приёмника'));
        const bad=rows.flatMap((r,i)=>r===target[i]?[]:[i+1]);
        built=bad.length===0;
        feedback.textContent = built ? (compare.value==='fine'?'Кадр совпал. Можно сохранить передачу.':'Кадр совпал. Ответьте на вопрос о разрешении.') : ('Проверьте строки: ' + bad.join(', ') + '.');
        sync();
      });
      save.addEventListener('click',() => {
        if (!built || compare.value !== 'fine') return;
        ctx.complete({
          summary:'Опыт ' + (selection.index+1) + ': передали тень ' + dimension + ' × ' + dimension + ' без ошибок. Решётка 9 × 9 точнее передаёт границы, но содержит 81 бит вместо 25.',
          artifact:{ trialNumber:selection.index+1, shadowHeightCm:h, resolution:dimension, frameCm:frame, rasterRows:target, comparison:'9 × 9: мельче клетки и больше бит' }
        });
        feedback.textContent='Передача сохранена.';
      });
      form.append(lineControl('Код приёмника',input,'-input'), submit, preview, lineControl('При том же кадре какой вариант позволяет точнее передать контур, но требует больше цифр?',compare,'-compare'), save, feedback);
      plate.append(message,form,sendBack);
    }
    host.replaceChildren(plate);
    if (focusReceiver) host.querySelector('textarea')?.focus();
  }
  render();
}

export const shadowInfo = {
  4: {
    title: 'Телеграмма из пикселей',
    concept: 'Растровое кодирование · разрешение',
    intro: 'ЛУМА может передать в Центр только цифры. Закодируйте тень с одного из опытов, восстановите кадр на приёмнике и сравните, что меняется при переходе с 25 до 81 клетки.',
    mount,
  },
};
