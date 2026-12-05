/** Interactive informatics tasks for experiments 1, 3, 6, 10. */
const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const fmt = (v) => number.format(v);
const numeric = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const match = String(v ?? '').trim().match(/^([-−+]?\d+(?:[.,]\d+)?)/u);
  return match ? Number(match[1].replace('−', '-').replace(',', '.')) : null;
};
const resultNumber = (trial, label) => numeric(trial?.measurements?.find(row => row?.label === label)?.value);
const readTrial = (ctx, trial) => {
  try { return ctx.compute(trial.settings); } catch { return null; }
};
const el = (tag, text = '', className = '') => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const add = (host, ...children) => { host.append(...children); return host; };
const p = (text, className) => el('p', text, className);
const button = (label, handler, className = 'info-action') => {
  const btn = el('button', label, className);
  btn.type = 'button';
  btn.addEventListener('click', handler);
  return btn;
};
const select = (label, options, value = '') => {
  const field = el('label', '', 'info-field');
  const input = el('select');
  const prompt = el('option', 'Выберите вариант…');
  prompt.value = '';
  input.append(prompt);
  for (const [id, text] of options) {
    const opt = el('option', text);
    opt.value = id;
    input.append(opt);
  }
  input.value = value;
  add(field, el('span', label), input);
  return { field, input };
};
const status = () => {
  const node = p('', 'info-feedback');
  node.setAttribute('role', 'status');
  node.setAttribute('aria-live', 'polite');
  return node;
};
const message = (node, text, good = false) => {
  node.textContent = text;
  node.dataset.state = good ? 'success' : 'error';
};
const tile = (...nodes) => add(el('div', '', 'info-tile'), ...nodes);
const grid = (...nodes) => add(el('div', '', 'info-grid'), ...nodes);
const pretty = (v, suffix) => fmt(v) + ' ' + suffix;
const table = (headers, rows, caption) => {
  const t = el('table');
  t.className = 'trial-table';
  const cap = el('caption', caption);
  const tr = el('tr');
  for (const h of headers) {
    const th = el('th', h); th.scope = 'col'; tr.append(th);
  }
  t.append(cap, add(el('thead'), tr));
  const body = el('tbody');
  for (const row of rows) {
    body.append(add(el('tr'), ...row.map((v, i) => {
      const cell = el(i ? 'td' : 'th', String(v));
      if (!i) cell.scope = 'row';
      return cell;
    })));
  }
  return add(el('div', '', 'info-data trial-table-wrap'), add(t, body));
};
function missing(host, text) {
  host.append(p(text, 'info-feedback'));
}
function rehydrate(prior, task) {
  const saved = prior?.artifact;
  return saved?.task === task ? saved : null;
}
function chart(points) {
  const NS = 'http://www.w3.org/2000/svg';
  const shape = (tag, attrs, content) => {
    const node = document.createElementNS(NS, tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (content) node.textContent = content;
    return node;
  };
  const drawing = shape('svg', { viewBox:'0 0 640 290', role:'img', 'aria-label':'Точечный график: путь шарика по столу в зависимости от высоты желоба', width:640, height:290 });
  drawing.style.maxWidth = '100%';
  drawing.style.height = 'auto';
  const xa = 74, ya = 224, w = 517, h = 165;
  const ymax = Math.max(20, Math.ceil(Math.max(...points.map(q=>q[1])) / 20) * 20);
  const x = v => xa + v / 4 * w;
  const y = v => ya - (v / ymax) * h;
  drawing.append(shape('rect', { x:0, y:0, width:640, height:290, rx:16, fill:'#eff7eb' }));
  for (let i=0; i<=4; i++) {
    const v=ymax / 4 * i;
    drawing.append(shape('line', { x1:xa, y1:y(v), x2:xa+w, y2:y(v), stroke:'#abc8b9' }));
    drawing.append(shape('text', { x:xa-11, y:y(v)+5, fill:'#284541', 'text-anchor':'end', 'font-size':14 }, fmt(v)));
  }
  for(let i=0;i<=4;i++) {
    drawing.append(shape('line', { x1:x(i), y1:ya, x2:x(i), y2:ya-h, stroke:'#abc8b9' }));
    drawing.append(shape('text', { x:x(i), y:ya+22, fill:'#284541', 'text-anchor':'middle', 'font-size':14 }, fmt(i)));
  }
  drawing.append(shape('path', { d:'M'+xa+' '+(ya-h)+'V'+ya+'H'+(xa+w+10), fill:'none', stroke:'#264946', 'stroke-width':2 }));
  drawing.append(shape('text', { x:xa, y:37, fill:'#284541', 'font-size':17, 'font-weight':700 }, 'Путь по столу, см (Y)'));
  drawing.append(shape('text', { x:xa+w, y:269, fill:'#284541', 'text-anchor':'end', 'font-size':17, 'font-weight':700 }, 'Высота желоба, см (X)'));
  for (const [vx,vy] of points) {
    const marker = shape('circle', { cx:x(vx), cy:y(vy), r:7, fill:'#ad4822', stroke:'#fff7db', 'stroke-width':2 });
    marker.append(shape('title', {}, pretty(vx,'см')+' → '+pretty(vy,'см')));
    drawing.append(marker);
  }
  return drawing;
}

const ballBlocks = {
  source: 'Открыть броски с одной скоростью.',
  start: 'Взять дальность первого броска за рекорд.',
  update: 'Сравнить с остальными. Если бросок дальше, обновить рекорд.',
  finish: 'Показать угол броска, который дал рекорд.'
};
function mountBall(host, ctx) {
  const groups = new Map();
  ctx.trials.forEach((trial, i) => {
    const speed = numeric(trial.settings?.speed), angle = numeric(trial.settings?.angle);
    const distance = resultNumber(trial, 'Дальность');
    if (speed === null || angle === null || distance === null) return;
    if (!groups.has(speed)) groups.set(speed, []);
    groups.get(speed).push({i:i+1,speed,angle,distance});
  });
  const comparable = [...groups].filter(([,rows]) => new Set(rows.map(r => r.angle)).size >= 2);
  if (!comparable.length) {
    missing(host,'Нужны два броска. Оставь одну скорость, а угол измени: например, выбери стартовые настройки «Угол 25°» и «Угол 45°» и запусти оба опыта.');
    return;
  }
  const prior = rehydrate(ctx.prior,1);
  let speed = comparable.some(([value]) => value === prior?.speed) ? prior.speed : comparable.at(-1)[0];
  const order = Array.isArray(prior?.order) && prior.order.length === 4 && new Set(prior.order).size === 4 && prior.order.every(k=>Object.hasOwn(ballBlocks,k))
    ? [...prior.order] : ['source','start','finish','update'];
  const source = select('Броски при скорости',comparable.map(([v])=>[String(v),pretty(v,'м/с')]),String(speed));
  const sourceData=el('div'), demo=el('p','','record-demo'), trace=el('ol','','record-trace');
  demo.id='record-demo';trace.hidden=true;
  const options=select('Два разных угла дали рекорд. Какой ответ показать?', [
    ['first','Только первый угол.'],['all','Оба угла.'],['last','Только последний угол.']
  ],prior?.tie||'');
  const feedback=status(), list=el('ol','','trial-list record-blocks');
  const current=()=>groups.get(speed);
  const drawRows=()=>{
    const rows=current();
    sourceData.replaceChildren(table(['Опыт','Скорость','Угол','Дальность'],rows.map(r=>[r.i,pretty(r.speed,'м/с'),pretty(r.angle,'°'),pretty(r.distance,'м')]),'Ваши броски'));
    const [a,b]=rows;
    const change=b.distance>a.distance?'рекорд обновится':b.distance===a.distance?'дальность та же, рекорд повторился':'рекорд пока останется прежним';
    demo.textContent='Как это работает: сначала запоминаем '+pretty(a.distance,'м')+'. Сравниваем с '+pretty(b.distance,'м')+': '+change+'. Ответ показываем только после всех сравнений.';
  };
  const clear=()=>{feedback.textContent='';trace.replaceChildren();trace.hidden=true;};
  const render=focus=>{
    list.replaceChildren(...order.map((k,i)=>{
      const up=button('↑ Выше',()=>rearrange(i,-1));up.disabled=i===0;up.setAttribute('aria-label','Переместить блок '+(i+1)+' вверх');up.dataset.move=k+'up';
      const down=button('↓ Ниже',()=>rearrange(i,1));down.disabled=i===order.length-1;down.setAttribute('aria-label','Переместить блок '+(i+1)+' вниз');down.dataset.move=k+'down';
      return add(el('li'),el('span',ballBlocks[k]),up,down);
    }));
    if(focus){
      const buttons=[...list.querySelectorAll('button')];
      (buttons.find(b=>b.dataset.move===focus&&!b.disabled)||buttons.find(b=>b.dataset.move?.startsWith(focus.replace(/(?:up|down)$/,''))&&!b.disabled))?.focus();
    }
  };
  function rearrange(i,d){
    const k=order[i];[order[i],order[i+d]]=[order[i+d],order[i]];render(k+(d<0?'up':'down'));clear();
  }
  source.input.addEventListener('change',()=>{
    if(!source.input.value){source.input.value=String(speed);return;}
    speed=Number(source.input.value);drawRows();clear();
  });
  options.input.addEventListener('change',clear);
  const run=button('Запустить алгоритм',()=>{
    clear();
    const wrong=order.findIndex((value,i)=>value!==['source','start','update','finish'][i]);
    if(wrong!==-1){
      const hints=[
        'На шаге 1 табло ещё не знает, какие броски взять. Начни с команды «Открыть броски».',
        'На шаге 2 табло ещё не запомнило ни одной дальности. Сначала возьми рекорд из первой строки.',
        'На шаге 3 табло пытается показать ответ слишком рано. Перемести «Сравнить с остальными» выше команды «Показать угол».',
        'Показывай угол последней командой.'
      ];
      message(feedback,hints[wrong]);return;
    }
    if(options.input.value!=='all'){
      message(feedback,'Порядок верный! Осталось настроить случай ничьей: если оба броска одинаково дальние, ни один из двух углов не должен пропасть.');return;
    }
    const rows=current(), first=rows[0];let best=first.distance;
    const log=['Опыт №'+first.i+': записали '+pretty(best,'м')+' как первый рекорд.'];
    for(const row of rows.slice(1)){
      const previous=best;best=Math.max(best,row.distance);
      log.push('Опыт №'+row.i+': '+pretty(row.distance,'м')+(row.distance>previous?' → новый рекорд.':row.distance===previous?' → та же дальность.':' → рекорд остаётся '+pretty(best,'м')+'.'));
    }
    const angles=[...new Set(rows.filter(r=>r.distance===best).map(r=>r.angle))].sort((a,b)=>a-b);
    const angleText=angles.map(v=>pretty(v,'°')).join(', ');
    trace.replaceChildren(...log.map(line=>el('li',line)),el('li','Табло показывает '+angleText+'.'));trace.hidden=false;
    const summary='При '+pretty(speed,'м/с')+' рекорд '+pretty(best,'м')+'; '+(angles.length>1?'углы ':'угол ')+angleText+'.';
    message(feedback,summary,true);
    ctx.complete({summary,artifact:{task:1,speed,best,angles,order:[...order],tie:'all',testedTrials:rows.map(r=>r.i)}});
  });
  drawRows();render();
  const heading=el('div','','record-goal');
  heading.append(el('strong','Почини табло: оно показывает ответ раньше, чем проверит все броски.'),p('Стрелки «Выше» и «Ниже» меняют порядок команд. Поставь сравнение перед показом угла, реши, что делать при ничьей, и нажми «Запустить алгоритм».'));
  host.append(heading,grid(tile(source.field,sourceData,demo),tile(list,options.field,run,feedback,trace)));
}

function mountCounter(host, ctx) {
  const examples = ctx.trials.map((trial,i)=>({trial,i:i+1,period:resultNumber(trial,'Одно колебание')})).filter(r=>r.period!==null && r.period>0);
  if (!examples.length) { missing(host,'Нужен хотя бы один опыт маятника. В лаборатории запишите результат секундомера, затем вернитесь к программе счётчика.'); return; }
  const latest = examples.at(-1);
  const prior = rehydrate(ctx.prior,3);
  const rule = select('Какое событие прибавляет 1?', [['either','Любое пересечение середины'],['right','Пересечение середины вправо'],['left','Пересечение середины влево'],['edges','Достижение любого крайнего положения']], prior?.rule || 'either');
  const scenes = [
    ['right','→ вправо (старт)',0],['edgeRight','край справа',.25],['left','← влево',.5],['edgeLeft','край слева',.75],['right','→ вправо',1],
    ['edgeRight','край справа',1.25],['left','← влево',1.5],['edgeLeft','край слева',1.75],['right','→ вправо',2]
  ];
  let step = 0, count = 0;
  let log = [], practiced = false;
  const target = select('На каком числе колебаний должен остановиться счётчик?', [['2','2 (тренировка)'],['10','10 (рабочий режим)'],['20','20']], prior?.target ? String(prior.target) : '');
  const tick = (selected,event) => selected==='either' && ['left','right'].includes(event) || selected===event || selected==='edges' && event.startsWith('edge');
  const screen = el('div', '', 'info-data');
  const output = status();
  const redraw = () => {
    const frame = scenes[step];
    const suffix=frame[0]==='left'?' ←':frame[0]==='right'?' →':'';
    const visual=el('div','', 'info-chip');
    visual.style.cssText='max-width:22rem;margin-block:.6rem;letter-spacing:.03em';
    visual.textContent = frame[0]==='edgeLeft' ? '● ─────┆───── ○'
      : frame[0]==='edgeRight' ? '○ ─────┆───── ●' : '○ ─────●───── ○'+suffix;
    visual.setAttribute('aria-hidden','true');
    const rows = log.map((x, i) => [i+1,x.point,pretty(x.time,'с'),String(x.count)]);
    screen.replaceChildren(visual,p('Событие: '+frame[1]+'. Счётчик: '+count+'.'),table(['Кадр','Событие','Время','Счётчик'], rows, 'Журнал программы'));
  };
  const refresh = () => {
    step=0;
    count=0;
    log=[{point:scenes[0][1],time:0,count:0}];
    advance.disabled=false;
    verify.disabled=true;
    certified.disabled=true;
    practiced=false;
    output.textContent='';
    redraw();
  };
  const advance = button('Следующее событие', () => {
    if (step>=scenes.length-1) return;
    const [evt, point, cycles]=scenes[++step];
    const selected=rule.input.value;
    if (tick(selected,evt)) count++;
    log.push({point,time:latest.period*cycles,count});
    redraw();
    advance.disabled=step===scenes.length-1;
    verify.disabled=!advance.disabled;
    if(advance.disabled) verify.focus();
  });
  const verify = button('Проверить счётчик', () => {
    if(step!==scenes.length-1) return;
    if(rule.input.value!=='right'||count!==2){
      message(output,'Не совпало с учебным правилом: считаем только возвращения в ту же точку с тем же направлением, что и при старте. Найдите событие, которое повторяет старт, и прогоните счётчик снова.');
      return;
    }
    practiced=true;
    certified.disabled=false;
    message(output,'Тренировка пройдена: за два полных колебания счётчик показал 2. Теперь настройте рабочую остановку и проверьте её.',true);
  });
  const certified = button('Запустить рабочую проверку', () => {
    if(!practiced) return;
    if(target.input.value!=='10'){
      message(output,'Для сравнения с лабораторным секундомером программа должна остановиться на десятом полном колебании.');
      return;
    }
    const selected=rule.input.value;
    const goal=Number(target.input.value);
    const sequence=['edgeRight','left','edgeLeft','right'];
    let total=0, stopCycle=null;
    for(let i=1;i<=44;i++){
      if(stopCycle===null && tick(selected,sequence[(i-1)%4])){
        total++;
        if(total===goal) stopCycle=i/4;
      }
    }
    if(stopCycle!==10||total!==10){
      message(output,'Рабочая проверка не совпала с журналом. Проверьте правило счёта.');
      return;
    }
    const modelTime=resultNumber(latest.trial,'Десять колебаний')??latest.period*10;
    const summary='Опыт №'+latest.i+': после 10 колебаний счётчик остановился (секундомер — '+pretty(modelTime,'с')+'). Следующее пересечение вправо не изменило счёт.';
    message(output,summary,true);
    ctx.complete({summary,artifact:{task:3,trial:latest.i,rule:'right',period:latest.period,count:total,target:goal,stopCycle,modelTime,verifiedThroughCycle:11,practiceLog:log.map(x=>({...x}))}});
  });
  rule.input.addEventListener('change',refresh);
  target.input.addEventListener('change',()=> {output.textContent='';});
  refresh();
  host.append(grid(tile(p('На старте счётчик равен нулю: груз проходит середину вправо. Прокрутите события с исходным правилом, затем отладьте его так, чтобы два полных колебания не превращались в четыре.'),p('Темп взят из вашего опыта №'+latest.i+'; кнопка проигрывает события модели по одному.'),rule.field,advance,verify,target.field,certified,output),tile(screen)));
}

function mountRoute(host, ctx) {
  const times = model => ({tA:resultNumber(model,'Время А'),tB:resultNumber(model,'Время Б')});
  const rows=ctx.trials.map((trial,i) => {
    if (!trial.settings || !['belt','runnerA','runnerB'].every(k=>numeric(trial.settings[k])!==null)) return null;
    const model=readTrial(ctx,trial);
    if (!model) return null;
    const {tA,tB}=times(model);
    if (tA===null) return null;
    return {i:i+1,tA,tB,settings:trial.settings};
  }).filter(Boolean);
  if (!rows.length) { missing(host,'Запишите хотя бы один опыт с эскалаторами, чтобы алгоритм получил настоящие данные вашего журнала.'); return; }
  const WALK_TIME=22;
  const compare=(row)=>{
    const routes=[['a',row.tA],['b',row.tB],['walk',WALK_TIME]].filter(([,t])=>t!==null);
    const best=Math.min(...routes.map(([,t])=>t));
    return routes.filter(([,t])=>t===best).map(([k])=>k);
  };
  const names={a:'эскалатор А',b:'эскалатор Б',walk:'пеший обход'};
  const choices=[['a','Эскалатор А'],['b','Эскалатор Б'],['walk','Пеший обход'],['tie','Несколько маршрутов одинаково быстры']];
  const answers=routes=>routes.length>1?'tie':routes[0];
  const prior=rehydrate(ctx.prior,6);
  const latest=rows.find(r=>r.i===prior?.trial)||rows.at(-1);
  const pick=select('Какой опыт использовать?',rows.map(r=>[String(r.i),'Опыт №'+r.i]),String(latest.i));
  let chosen=latest;
  const data=el('div');
  const fork=el('ul','','info-data');
  const checkData=el('div');
  const outcome=select('Какой маршрут быстрее в этом опыте?',choices,prior?.route || '');
  const when=select('Какое условие программа должна проверить первым?', [['time','У кого меньше время?'],['finish','У каких маршрутов есть конечное время финиша?'],['speed','Одинаковая ли скорость бега по ступеням?']],prior?.guard || '');
  const fallback=select('Какой маршрут выбрать в проверке запасной ветки?',choices,prior?.fallback || '');
  const output=status();
  // Prefer an actual dead-end trial; otherwise run the same physical model on a labeled test case.
  const real=rows.filter(r=>r.tB===null);
  const preset={belt:.5,runnerA:.2,runnerB:.2};
  let check=real.find(r=>compare(r)[0]==='walk')||real.at(-1);
  if(!check) check={...times(ctx.compute(preset)),i:null,settings:preset};
  const draw=()=> {
    const {settings:s,tA,tB,i}=chosen;
    data.replaceChildren(table(['Маршрут','Результат'],[['А · ступени вверх',pretty(tA,'с')],['Б · ступени вниз',tB===null?'Не финиширует':pretty(tB,'с')],['Пеший обход',pretty(WALK_TIME,'с')]],'Опыт №'+i+' · ступени: '+pretty(Number(s.belt),'м/с')));
    const show = [ ['A','А ↑',tA], ['B','Б ↓',tB], ['Walk','Обход',WALK_TIME] ];
    fork.replaceChildren(...show.map(([key,title,t])=>{
      const branch=el('li','', 'info-chip');
      branch.dataset.route=key;
      branch.style.margin='.2rem';
      branch.textContent='Старт → '+title+' → '+(t===null?'нет финиша':pretty(t,'с'));
      return branch;
    }));
    checkData.replaceChildren(p(check.i===null?'Этот контрольный пример запускает модель на заданных условиях; в ваш журнал он не добавляется.':'Ветка проверяется по вашему опыту №'+check.i+'.'),
      table(['Маршрут','Проверочное время'],[['А',pretty(check.tA,'с')],['Б','Не финиширует'],['Пеший обход',pretty(WALK_TIME,'с')]],'Проверка запасной ветки: Б не финиширует'));
  };
  pick.input.addEventListener('change',()=>{
    if(!pick.input.value){pick.input.value=String(chosen.i); return;}
    chosen=rows.find(r=>String(r.i)===pick.input.value);
    draw(); output.textContent='';
  });
  for (const f of [outcome,when,fallback]) f.input.addEventListener('change',()=> {output.textContent='';});
  const run=button('Проверить маршрутизацию',()=>{
    const routes=compare(chosen), alternate=compare(check);
    const route=answers(routes), backup=answers(alternate);
    if(when.input.value!=='finish'){
      message(output,'Прежде чем сравнивать числа, убедитесь, что времена финиша существуют. «Не финиширует» не является временем.');
      return;
    }
    if(outcome.input.value!==route || fallback.input.value!==backup){
      message(output,'Сверьте выбор с обеими таблицами. Сравнивайте все доступные времена, включая обход, а недоступный маршрут исключите.');
      return;
    }
    const describe=r=>r.map(k=>names[k]).join(' и ');
    const summary='Опыт №'+chosen.i+': быстрее '+describe(routes)+'. В проверке без финиша Б программа выбрала '+describe(alternate)+', не подставляя ноль.';
    message(output,summary,true);
    ctx.complete({summary,artifact:{task:6,trial:chosen.i,tA:chosen.tA,tB:chosen.tB,walkTime:WALK_TIME,route,routes,guard:'finish',fallback:backup,fallbackRoutes:alternate,fallbackTrial:check.i,fallbackSettings:{...check.settings}}});
  });
  draw();
  host.append(grid(tile(p('Подберите кратчайший по времени маршрут. Для пешего обхода в задаче задан учебный норматив 22 с; симулятор эскалаторов его не измеряет.'),pick.field,fork,data),
    tile(when.field,outcome.field,checkData,fallback.field,run,output)));
}
function mountChart(host,ctx) {
  const byHeight=new Map();
  ctx.trials.forEach((trial,i) => {
    const height=numeric(trial.settings?.height), distance=resultNumber(trial,'Путь по столу');
    if(height>=1&&height<=4&&distance!==null&&distance>=0) byHeight.set(height,{height,distance,i:i+1});
  });
  const points=[...byHeight.values()].sort((a,b)=>a.height-b.height);
  if(points.length<2){missing(host,'Графику нужны минимум две разные высоты. Проведите опыты с разными высотами желоба и вернитесь к построению.');return;}
  const prior=rehydrate(ctx.prior,10);
  const axes=[['height','Высота верхнего края желоба, см'],['distance','Путь по столу, см'],['index','Номер записи в журнале']];
  const x=select('Горизонтальная ось (X)',axes,prior?.x||'');
  const y=select('Вертикальная ось (Y)',axes,prior?.y||'');
  const feedback=status();
  const drawing=el('div','', 'info-data');
  const make=button('Построить график',()=>{
    drawing.replaceChildren();
    if(x.input.value!=='height'||y.input.value!=='distance'){
      message(feedback,'На X ставим то, что меняли в опыте. На Y — то, что измеряли. Проверьте два поля.');
      return;
    }
    const graph=points.map(({height,distance})=>[height,distance]);
    drawing.append(chart(graph),p('Каждая точка — последняя запись из вашего журнала для этой высоты.'));
    const first=points[0],last=points.at(-1);
    const summary='Построен график по '+points.length+' разным высотам: X — высота желоба, Y — путь по столу. Например, '+pretty(first.height,'см')+' → '+pretty(first.distance,'см')+', а '+pretty(last.height,'см')+' → '+pretty(last.distance,'см')+'.';
    message(feedback,summary,true);
    ctx.complete({summary,artifact:{task:10,x:'height',y:'distance',points,reviewedTrials:points.map(p=>p.i)}});
  });
  for(const field of [x,y]) field.input.addEventListener('change',()=>{drawing.replaceChildren();feedback.textContent='';});
  host.append(grid(tile(table(['№ опыта','Высота желоба','Путь по столу'],points.map(r=>[r.i,pretty(r.height,'см'),pretty(r.distance,'см')]),'Числа из журнала')),tile(p('Превратите таблицу в график: одна точка означает один результат сравнения.'),x.field,y.field,make,feedback)),drawing);
}

export const motionInfo = {
  1: {title:'Программа ищет самый дальний бросок',concept:'Алгоритм поиска максимума',intro:'Программа должна найти самый дальний бросок, даже если его нет в первой строке.',mount:mountBall},
  3: {title:'Отладка счётчика колебаний',concept:'События, повторение и проверка программы',intro:'Программа не должна считать полколебания за целое. Найдите ошибку и проверьте исправление.',mount:mountCounter},
  6: {title:'Диспетчер двух маршрутов',concept:'Условие и запасная ветка алгоритма',intro:'Составьте правило выбора маршрута, которое не сломается, если один из участников не финиширует.',mount:mountRoute},
  10:{title:'От таблицы к графику',concept:'Представление экспериментальных данных',intro:'Постройте график по своему журналу и проверьте, как путь по столу связан с высотой желоба.',mount:mountChart},
};
