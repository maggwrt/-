import {safeVisual, pendulumVisual, mazeVisual, rulerVisual, reduced} from './game-visuals.js?v=orbit-1';
import {consoleUI, el, option} from './puzzles-ui.js?v=orbit-1';

const fmt = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
const n = v => {
  const match=String(v??'').match(/^\s*([-−+]?\d+(?:[.,]\d+)?)/u);
  return match?Number(match[1].replace('−','-').replace(',','.')):null;
};
const read = (trial,label) => n(trial?.measurements?.find(m => m?.label===label)?.value);
const real = (ctx,label) => ctx.trials.map((trial,i)=>({trial,i:i+1,value:read(trial,label)})).filter(r=>r.trial?.settings && r.value!==null);
const sample = (ctx,settings,label) => {
  const trial={settings,...ctx.compute(settings)};
  return {trial,i:null,value:read(trial,label)};
};
function dataOrigin(rows) {
  const ids=rows.map(r=>r.i).filter(i=>i!==null);
  if(!ids.length) return {source:'example',name:'Учебный пример'};
  if(ids.length!==rows.length) return {source:'mixed',name:'Ваш опыт №'+ids[0]+' + учебный пример'};
  return {source:'trials',name:ids.length===1?'Ваш опыт №'+ids[0]:'Ваши опыты №'+ids.join(' и №')};
}

function mountSafe(host,ctx){
  const entries=real(ctx,'Дальность').filter(r=>n(r.trial.settings.speed)!==null&&n(r.trial.settings.angle)!==null);
  const latest=entries.at(-1);
  let a,b;
  if(latest){
    const s=latest.trial.settings;
    const match=entries.slice(0,-1).reverse().find(r=>n(r.trial.settings.speed)===n(s.speed) &&
      n(r.trial.settings.angle)!==n(s.angle)&&r.value!==latest.value);
    const alternate=match||[45,15,90].map(angle=>sample(ctx,{speed:n(s.speed),angle},'Дальность')).find(r=>r.value!==latest.value);
    [a,b]=n(s.angle)%2?[alternate,latest]:[latest,alternate];
  } else {
    a=sample(ctx,{speed:12,angle:25},'Дальность');
    b=sample(ctx,{speed:12,angle:45},'Дальность');
  }
  const {name,source}=dataOrigin([a,b]);
  const {stage,row,report,finish}=consoleUI(host,ctx,name,'Выбери код сейфа');
  const angle=r=>n(r.trial.settings.angle);
  const distance=r=>fmt.format(r.value)+' м';
  const lock=safeVisual();
  ctx.signal?.addEventListener('abort',lock.dispose,{once:true});
  const field=el('div','','safe-field');
  const max=Math.max(a.value,b.value,1);
  for(const entry of [a,b]){
    const cell=el('div','','throw-record');
    const origin=entry.i?'Опыт №'+entry.i:'Пример';
    cell.append(el('span',origin+' · '+angle(entry)+'°'),el('strong',distance(entry)));
    const track=el('span','','throw-track');
    track.style.setProperty('--distance',entry.value/max*100+'%');
    cell.append(track);
    field.append(cell);
  }
  stage.append(lock.svg,field);
  const win=a.value>b.value?a:b;
  const extra=[90,55,30].find(v=>v!==angle(a)&&v!==angle(b));
  const options=[angle(a),angle(b),extra].sort((x,y)=>x-y);
  for(const guess of options)row.append(option('Код '+guess+'°',event=>{
    lock.tryCode(guess,guess===angle(win));
    if(guess!==angle(win)){
      report(guess===extra?'Такого угла нет среди двух бросков. Сравни их дальности.':'Код не подошёл. Сравни расстояния в метрах и выбери угол более дальнего броска.');
      return;
    }
    event.currentTarget.dataset.correct='true';
    finish('Сейф открыт! При угле '+guess+'° мяч пролетел дальше — '+distance(win)+'.',{
      task:1,source,code:guess,speed:n(win.trial.settings.speed),throws:[a,b].map(r=>({trial:r.i,angle:angle(r),distance:r.value}))
    });
  }));
}

function mountBeat(host,ctx){
  const record=real(ctx,'Одно колебание').at(-1)||sample(ctx,{length:1,mass:150,place:'earth'},'Одно колебание');
  const moon=record.trial.settings.place==='moon';
  const {name,source}=dataOrigin([record]);
  const {stage,row,report,finish}=consoleUI(host,ctx,name+' · '+(moon?'Луна':'Земля'),'Какое положение пропало?');
  const instrument=pendulumVisual();
  const positions={left:'Слева',middle:'В центре',right:'Справа'};
  const repeating=['left','middle','right','middle','left','middle','right','middle','left'];
  const gap=moon?6:5;
  let chosen=null;
  const tape=el('div','','rhythm-strip');
  tape.setAttribute('role','group');
  tape.setAttribute('aria-label','Положения груза по порядку');
  const cells=repeating.map((p,i)=>{
    const cell=el('span',i===gap?'?':'','rhythm-cell');
    if (i!==gap) cell.dataset.position=p;
    cell.setAttribute('role','img');
    cell.setAttribute('aria-label','Позиция '+(i+1)+'. '+(i===gap?'Пропуск':positions[p]));
    tape.append(cell);
    return cell;
  });
  cells[gap].classList.add('rhythm-gap');
  stage.append(instrument.svg,tape);
  const placeButtons=Object.keys(positions).map(key=>{
    const button=option(positions[key],()=>{
      chosen=key;
      for(const b of placeButtons)b.setAttribute('aria-pressed',String(b===button));
      cells[gap].textContent='';
      cells[gap].dataset.position=key;
      cells[gap].setAttribute('aria-label','Позиция '+(gap+1)+'. '+positions[key]);
      instrument.position(key);
      run.disabled=false;
      report();
    });
    const symbol=el('span','','rhythm-symbol');
    symbol.dataset.position=key;
    symbol.setAttribute('aria-hidden','true');
    button.prepend(symbol);
    button.setAttribute('aria-pressed','false');
    return button;
  });
  const run=option('Запустить ритм',()=>{
    if(!chosen)return;
    const answer=repeating[gap];
    if(chosen!==answer){
      report('Сбился ритм. Сравни выбранное положение с позицией на четыре шага раньше.');
      return;
    }
    if(!reduced()){
      // Four quarter-periods make a cycle. Align each extremum with its tape cell.
      const step=record.value*250;
      instrument.position('left');
      const timers=cells.map((cell,i)=>setTimeout(()=>{
        if(!tape.isConnected||ctx.signal?.aborted)return;
        cells.forEach(c=>c.classList.remove('rhythm-lit'));
        cell.classList.add('rhythm-lit');
        instrument.svg.style.setProperty('--beat',step+'ms');
        instrument.position(repeating[i+1]??repeating[i]);
      },i*step+220));
      ctx.signal?.addEventListener('abort',()=>timers.forEach(clearTimeout),{once:true});
    }else{
      instrument.position(answer);
      cells[gap].classList.add('rhythm-lit');
    }
    finish('Ритм восстановлен! Четыре шага составляют один цикл за '+fmt.format(record.value)+' с.',{
      task:3,source,trial:record.i,position:answer,period:record.value,place:record.trial.settings.place
    });
  });
  run.disabled=true;
  run.classList.add('game-action');
  row.append(...placeButtons,run);
}

function mountMaze(host,ctx){
  const found=ctx.trials.map((trial,i)=>({trial,i:i+1})).filter(r=>{
    const s=r.trial?.settings;
    return s&&['belt','runnerA','runnerB'].every(k=>n(s[k])!==null);
  }).at(-1);
  const record=found||{trial:{settings:{belt:.8,runnerA:1.2,runnerB:.5}},i:null};
  const time=read(ctx.compute(record.trial.settings),'Время Б');
  const blocked=time===null;
  const {name,source}=dataOrigin([record]);
  const {stage,row,report,finish,panel}=consoleUI(host,ctx,name,'Программа ЛУМЫ');
  const {svg,paint}=mazeVisual(blocked);
  stage.append(svg,el('p',blocked?'Участник Б не поднялся. Прямой путь закрыт.':'Участник Б поднялся за '+fmt.format(time)+' с. Прямой путь открыт.','puzzle-caption'));
  const queue=el('div','','maze-queue');
  queue.setAttribute('role','status');
  panel.insertBefore(queue,row);
  const commands=[];
  let running=false,ended=false,scheduled=[];
  ctx.signal?.addEventListener('abort',()=>scheduled.forEach(clearTimeout),{once:true});
  const arrows={up:'↑',right:'→',down:'↓'};
  const labels={up:'Вверх',right:'Вправо',down:'Вниз'};
  const delta={up:[0,-1],right:[1,0],down:[0,1]};
  const resetPath=()=>{
    delete svg.dataset.stage;
    paint([0,1],[[0,1]]);
    report();
  };
  const keys={ArrowUp:'up',ArrowRight:'right',ArrowDown:'down'};
  const arrowButtons=Object.values(keys).map(dir=>{
    const b=option(arrows[dir],()=>{
      if(running||ended||commands.length>=4)return;
      commands.push(dir);
      resetPath();
      refresh();
      if(commands.length===4)run.focus({preventScroll:true});
    },dir);
    b.setAttribute('aria-label',labels[dir]);
    return b;
  });
  const undo=option('Назад',()=>{
    commands.pop();
    resetPath();
    refresh();
    if(!commands.length)arrowButtons[0].focus({preventScroll:true});
  });
  undo.setAttribute('aria-label','Назад — убрать последнюю команду');
  const clear=option('Сбросить',()=>{
    commands.length=0;
    resetPath();
    refresh();
    arrowButtons[0].focus({preventScroll:true});
  });
  const run=option('Пустить ЛУМУ',()=>{
    if(running||ended||!commands.length||ctx.signal?.aborted)return;
    let pos=[0,1],hit=false;
    const route=[pos];
    for(const dir of commands){
      const move=delta[dir],next=[pos[0]+move[0],pos[1]+move[1]];
      if(next[0]>2||next[1]<0||next[1]>1||(move[1]!==0&&pos[0]===1)||(blocked&&next[0]===1&&next[1]===1)){hit=true;break;}
      pos=next;
      route.push(pos);
    }
    const finishRun=()=>{
      if(ctx.signal?.aborted||!svg.isConnected)return;
      running=false;
      scheduled=[];
      refresh();
      if (host.getClientRects().length && document.activeElement===document.body) {
        (hit||commands.length===4?undo:arrowButtons[0]).focus({preventScroll:true});
      }
      if(hit){
        svg.dataset.stage='blocked';
        report('ЛУМА встретил преграду на шаге '+route.length+'. Убери лишние команды кнопкой «Назад» или сбрось программу.');
        return;
      }
      if(pos[0]!==2||pos[1]!==1){
        report(commands.length<4?'ЛУМА ещё в пути. Добавь команды и запусти снова.':'Шаги закончились. Убери лишнюю команду и измени путь.');
        return;
      }
      svg.dataset.stage='arrived';
      ended=true;
      finish('ЛУМА дошёл до флажка по программе '+commands.map(c=>arrows[c]).join('\u00a0')+'.',{
        task:6,source,trial:record.i,closed:blocked,bTime:time,commands:[...commands],reachedExit:true
      });
    };
    resetPath();
    if(reduced()){paint(pos,route);finishRun();return;}
    running=true;
    refresh();
    for(let i=1;i<route.length;i++){
      scheduled.push(setTimeout(()=>{
        queue.children[i-1].classList.add('maze-sent');
        paint(route[i],route.slice(0,i+1));
      },i*290));
    }
    scheduled.push(setTimeout(finishRun,route.length*290));
  });
  run.classList.add('game-action');
  function refresh(){
    queue.replaceChildren();
    for(let i=0;i<4;i++){
      const cmd=commands[i];
      const slot=el('span',cmd?arrows[cmd]:'·',cmd?'maze-step filled':'maze-step');
      slot.setAttribute('role','img');
      slot.setAttribute('aria-label','Шаг '+(i+1)+'. '+(cmd?labels[cmd]:'Пусто'));
      queue.append(slot);
    }
    arrowButtons.forEach(b=>b.disabled=running||commands.length>=4);
    run.disabled=undo.disabled=clear.disabled=running||!commands.length;
  }
  const tools=el('div','','maze-tools');
  tools.append(undo,clear);
  row.append(...arrowButtons,tools,run);
  row.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.repeat)return;
    const button=e.key==='Backspace'?undo:arrowButtons.find(b=>b.dataset.puzzle===keys[e.key]);
    if(button){e.preventDefault();button.click();}
  });
  refresh();
}

const rulerMark=distance=>Math.round(distance/10)*10;
function mountFlags(host,ctx){
  const entries=real(ctx,'Путь по столу').filter(r=>r.value>=0&&r.value<=90);
  const newest=entries.at(-1);
  let runs;
  if(newest){
    const earlier=entries.slice(0,-1).reverse().find(r=>rulerMark(r.value)!==rulerMark(newest.value));
    const sHeight=n(newest.trial.settings.height);
    runs=earlier?[earlier,newest]:[newest,sample(ctx,{height:sHeight>=2.5?1:4},'Путь по столу')];
  }else runs=[sample(ctx,{height:1},'Путь по столу'),sample(ctx,{height:4},'Путь по столу')];
  const {name,source}=dataOrigin(runs);
  const {stage,title,row,report,finish}=consoleUI(host,ctx,name,'');
  const ruler=rulerVisual(), scale=el('div','','ruler-scale');
  scale.append(ruler.svg);
  const prompt=el('strong','','ruler-distance');
  prompt.setAttribute('aria-live','polite');
  stage.append(prompt,scale);
  const flags=[];
  function choose(mark){
    const index=flags.length;
    const item=runs[index];
    if(!item||ctx.signal?.aborted)return;
    const expected=rulerMark(item.value);
    if(mark!==expected){
      const diff=fmt.format(Math.abs(mark-item.value));
      report('Между шариком и отметкой '+mark+' см расстояние '+diff+' см. Сравни с соседней отметкой '+(mark>expected?'слева.':'справа.'));
      return;
    }
    ruler.place(index,item.value,mark);
    flags.push({trial:item.i,distance:item.value,mark});
    if(index===0){
      const focusOnScale=scale.contains(document.activeElement);
      report('Первый флажок на месте. Теперь второй!', 'success');
      setStage(1);
      if(!focusOnScale)row.querySelector('button').focus({preventScroll:true});
    }else{
      finish('Ближайшие деления найдены! '+flags.map(f=>fmt.format(f.distance)+' см → '+f.mark+' см').join(', ')+'.',{task:10,source,flags});
    }
  }
  const marks=el('div','','ruler-marks');
  marks.setAttribute('role','toolbar');
  marks.setAttribute('aria-label','Деления линейки. Перемещайся стрелками влево и вправо.');
  for(let mark=0;mark<=90;mark+=10){
    const button=el('button');
    button.type='button';
    button.tabIndex=mark===0?0:-1;
    button.setAttribute('aria-label','Деление '+mark+' см');
    button.addEventListener('click',()=>choose(mark));
    button.addEventListener('focus',()=>{
      for (const tick of marks.children) tick.tabIndex=tick===button?0:-1;
    });
    marks.append(button);
  }
  marks.addEventListener('keydown',e=>{
    const next={ArrowLeft:e.target.previousElementSibling,ArrowRight:e.target.nextElementSibling,Home:marks.firstElementChild,End:marks.lastElementChild};
    if(Object.hasOwn(next,e.key)){
      e.preventDefault();
      next[e.key]?.focus();
    }
  });
  scale.append(marks);
  function setStage(index){
    const item=runs[index];
    const expected=rulerMark(item.value);
    prompt.textContent=(item.i?'Опыт №'+item.i:'Пример')+' · '+fmt.format(item.value)+' см';
    title.textContent='Флажок '+(index+1)+' из 2';
    row.replaceChildren();
    const first=Math.min(70,Math.max(0,expected-10));
    for(const mark of [first,first+10,first+20])row.append(option(mark+' см',()=>choose(mark)));
  }
  setStage(0);
}

export const motionPuzzles={
  1:{title:'Код от сейфа',concept:'Сравнение',intro:'Скорость бросков одинакова. Код сейфа — угол того броска, при котором мяч улетел дальше.',mount:mountSafe},
  3:{title:'Поймай ритм',concept:'Повторение',intro:'Вставь пропущенное положение маятника и запусти ленту. Один значок — четверть колебания.',mount:mountBeat},
  6:{title:'Выведи ЛУМУ из лабиринта',concept:'Команды по порядку',intro:'Доведи ЛУМУ до флажка за четыре шага или меньше. Каждая стрелка ведёт на соседнюю точку.',mount:mountMaze},
  10:{title:'Расставь флажки',concept:'Данные на шкале',intro:'Выбери ближайшее к месту остановки шарика деление. Нажми на линейку или на кнопку с числом.',mount:mountFlags},
};
