import {safeVisual,pendulumVisual,gameBot,reduced} from './game-visuals.js?v=game-viz-1';
/** Four short companion puzzles driven by the physics journal. */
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
function el(tag,text='',className=''){
  const node=document.createElement(tag);node.textContent=text;
  if(className)node.className=className;
  return node;
}
const source=rows=>rows.every(r=>r.i!==null)?'trials':'example';
function badge(host,rows){
  const authentic=rows.filter(r=>r.i!==null).map(r=>r.i);
  const fromJournal=authentic.length===rows.length;
  const text=fromJournal?(rows.length===1?'Ваш опыт №'+authentic[0]:'Ваши опыты №'+authentic.join(' и №'))
    :authentic.length?'Ваш опыт №'+authentic[0]+' + учебный пример':'Учебный пример';
  host.append(el('span',text,'puzzle-badge'));
}
function controls(host){
  const row=el('div','','puzzle-row');
  const feedback=el('p','','puzzle-feedback');
  feedback.setAttribute('role','status');
  host.append(row,feedback);
  return {row,feedback};
}
function btn(row,label,act){
  const b=el('button',label,'puzzle-option');b.type='button';
  b.addEventListener('click',act);row.append(b);
  return b;
}
function say(out,text,ok=false){out.dataset.state=ok?'success':'error';out.textContent=text;}
function solve(ctx,out,row,summary,artifact){
  if(ctx.signal?.aborted)return;
  say(out,summary,true);
  for(const button of row.querySelectorAll('button'))button.disabled=true;
  ctx.complete({summary,artifact});
}
function figure(host,label){
  const box=el('div','','puzzle-clue');
  box.setAttribute('aria-label',label);
  host.append(box);
  return box;
}
function iconLine(box,label,details){
  const text=el('div','');
  text.append(el('strong',label),el('span',' · '+details));
  box.append(text);
}
const $svg='http://www.w3.org/2000/svg';
function svg(tag,attrs={},text=''){
  const node=document.createElementNS($svg,tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
  if(text)node.textContent=text;
  return node;
}
function drawing(box,label,dimensions='0 0 360 112'){
  const d=svg('svg',{viewBox:dimensions,role:'img','aria-label':label});
  d.style.cssText='display:block;width:min(100%,36rem);height:auto;margin:.25rem auto';
  box.append(d);return d;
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
  badge(host,[a,b]);
  const angle=r=>n(r.trial.settings.angle);
  const distance=r=>fmt.format(r.value)+' м';
  const box=figure(host,'Два броска с одинаковой скоростью');
  box.classList.add('safe-stage');
  const field=el('div','','safe-field');box.append(field);
  const lock=safeVisual();box.append(lock.svg);
  ctx.signal?.addEventListener('abort',lock.dispose,{once:true});
  iconLine(field,'● Бросок А',angle(a)+'° → '+distance(a));
  iconLine(field,'◆ Бросок Б',angle(b)+'° → '+distance(b));
  const graph=drawing(field,'Схема: вылет и места падения обоих мячей','0 0 360 70');
  const max=Math.max(a.value,b.value,1);
  for(const [entry,y,color,shape] of [[a,22,'#10665c','circle'],[b,49,'#a94b22','rect']]){
    const x=20+315*entry.value/max;
    graph.append(svg('line',{x1:20,y1:y,x2:335,y2:y,stroke:'#b6c8c0','stroke-width':2,'stroke-dasharray':'4 4'}),
      svg('line',{x1:20,y1:y,x2:x,y2:y,stroke:color,'stroke-width':4,'stroke-linecap':'round'}));
    graph.append(shape==='circle'?svg('circle',{cx:x,cy:y,r:6,fill:color}):svg('rect',{x:x-5,y:y-5,width:10,height:10,fill:color,transform:'rotate(45 '+x+' '+y+')'}));
  }
  const {row,feedback}=controls(host);
  const win=a.value>b.value?a:b;
  const options=[...new Set([angle(a),angle(b),angle(b)===90?55:90])].sort((x,y)=>x-y);
  for(const guess of options)btn(row,'Код '+guess+'°',()=>{
    lock.tryCode(guess,guess===angle(win));
    if(guess!==angle(win)){
      say(feedback,'Сейф щёлкнул, но не открылся. Нужен угол у броска, который дальше.');return;
    }
    solve(ctx,feedback,row,'Сейф открыт: '+guess+'° — код дальнего броска.',{
      task:1,source:source([a,b]),code:guess,speed:n(win.trial.settings.speed),throws:[a,b].map(r=>({trial:r.i,angle:angle(r),distance:r.value}))
    });
  });
}
function mountBeat(host,ctx){
  const record=real(ctx,'Одно колебание').at(-1)||sample(ctx,{length:1,mass:150,place:'earth'},'Одно колебание');
  badge(host,[record]);
  const moon=record.trial.settings.place==='moon';
  const tape=figure(host,'Сигнальная лента маятника');
  const instrument=pendulumVisual();tape.append(instrument.svg);
  const positions={left:'Слева',middle:'В центре',right:'Справа'};
  const marks={left:'◀',middle:'●',right:'▶'};
  const repeating=['left','middle','right','middle','left','middle','right','middle','left'];
  const gap=moon?6:5;
  let chosen=null;
  tape.style.cssText='display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:.32rem';
  const cells=repeating.map((p,i)=>{
    const cell=el('span',i===gap?'?':marks[p],'puzzle-badge');
    cell.setAttribute('aria-label','Позиция '+(i+1)+': '+(i===gap?'пропуск':positions[p]));
    tape.append(cell);
    return cell;
  });
  const {row,feedback}=controls(host);
  const placeButtons=Object.keys(positions).map(key=>btn(row,positions[key],()=>{
    chosen=key;
    for(const b of placeButtons)b.setAttribute('aria-pressed',String(b.textContent===positions[key]));
    cells[gap].textContent=marks[key];
    cells[gap].setAttribute('aria-label','Позиция '+(gap+1)+': '+positions[key]);
    run.disabled=false;
    feedback.textContent='';
  }));
  for (const b of placeButtons)b.setAttribute('aria-pressed','false');
  const run=btn(row,'Запустить ритм',()=>{
    if(!chosen)return;
    const answer=repeating[gap];
    if(chosen!==answer){
      say(feedback,'Сбился ритм. Посмотрите, какая позиция повторяется на том же месте в первой части ленты.');
      return;
    }
    if(!reduced()){
      const step=Math.max(150,Math.min(390,record.value*180));
      cells.forEach((cell,i)=>{
        const id=setTimeout(()=>{
          if(!tape.isConnected||ctx.signal?.aborted)return;
          cells.forEach(c=>c.classList.remove('rhythm-lit'));
          cell.classList.add('rhythm-lit');
          instrument.position(repeating[i]);
        },i*step);
        ctx.signal?.addEventListener('abort',()=>clearTimeout(id),{once:true});
      });
    }else{
      instrument.position(answer);
      cells[gap].classList.add('rhythm-lit');
    }
    solve(ctx,feedback,row,'Ритм восстановлен! Один полный цикл модели: '+fmt.format(record.value)+' с.',{
      task:3,source:source([record]),trial:record.i,position:answer,period:record.value,place:record.trial.settings.place
    });
  });
  run.disabled=true;
}
function mountMaze(host,ctx){
  const found=ctx.trials.map((trial,i)=>({trial,i:i+1})).filter(r=>{
    const s=r.trial?.settings;
    return s&&['belt','runnerA','runnerB'].every(k=>n(s[k])!==null);
  }).at(-1);
  const record=found||{trial:{settings:{belt:.8,runnerA:1.2,runnerB:.5}},i:null};
  const simulation=ctx.compute(record.trial.settings);
  const time=read(simulation,'Время Б');
  const blocked=time===null;
  badge(host,[record]);
  const box=figure(host,'Лабиринт ЛУМЫ: старт слева, выход справа');
  const d=drawing(box,blocked?'Прямой проход закрыт. Есть проход по верхней дорожке.':'Прямой и верхний проходы открыты.','0 0 360 150');
  const x=[50,180,310],y=[37,108];
  d.append(svg('rect',{x:5,y:5,width:350,height:140,rx:14,fill:'#e8f4ec'}),
    svg('path',{d:'M50 108V37H310V108',fill:'none',stroke:'#77ae9d','stroke-width':12,'stroke-linecap':'round','stroke-linejoin':'round'}),
    svg('path',{d:'M50 108H310',fill:'none',stroke:blocked?'#dca490':'#77ae9d','stroke-width':12,'stroke-linecap':'round'}));
  if(blocked)d.append(svg('rect',{x:162,y:91,width:36,height:34,rx:9,fill:'#983e26'}),svg('text',{x:180,y:115,'text-anchor':'middle','font-size':20,fill:'white'},'×'));
  d.append(svg('circle',{cx:310,cy:108,r:19,fill:'#387553'}),svg('text',{x:310,y:114,'text-anchor':'middle','font-size':15,fill:'white'},'✓'));
  const trail=svg('polyline',{points:'50,108',fill:'none',stroke:'#d48638','stroke-width':6,'stroke-linecap':'round','stroke-linejoin':'round'});
  const bot=svg('g',{class:'maze-bot',transform:'translate(50 108)'});
  bot.append(gameBot());
  d.append(trail,bot);
  box.append(el('p',blocked?'Блокировка: по эскалатору Б не добраться наверх.':'Эскалатор Б открыт · '+fmt.format(time)+' с по модели.'));
  const queue=el('p','Команды: пока нет','puzzle-badge');
  queue.setAttribute('aria-live','polite');host.append(queue);
  const {row,feedback}=controls(host);
  const commands=[];let running=false;let scheduled=[];
  ctx.signal?.addEventListener('abort',()=>scheduled.forEach(clearTimeout),{once:true});
  const arrows={up:'↑',right:'→',down:'↓'};
  const delta={up:[0,-1],right:[1,0],down:[0,1]};
  const paint=(at,path)=>{
    bot.setAttribute('transform','translate('+x[at[0]]+' '+y[at[1]]+')');
    bot.style.transform='translate('+x[at[0]]+'px,'+y[at[1]]+'px)';
    trail.setAttribute('points',path.map(([px,py])=>x[px]+','+y[py]).join(' '));
  };
  const labels={up:'Вверх',right:'Вправо',down:'Вниз'};
  const arrowButtons=Object.entries(arrows).map(([dir,glyph])=>{
    const b=btn(row,glyph,()=>{
      if(running||commands.length>=4)return;
      commands.push(dir);
      refresh();
    });
    b.setAttribute('aria-label',labels[dir]);return b;
  });
  const clear=btn(row,'Сбросить',()=>{
    commands.length=0;feedback.textContent='';delete d.dataset.stage;paint([0,1],[[0,1]]);refresh();
  });
  const run=btn(row,'Пустить ЛУМУ',()=>{
    if(running||!commands.length||ctx.signal?.aborted)return;
    let pos=[0,1], hit=false;const route=[pos];
    for(const dir of commands){
      const move=delta[dir],next=[pos[0]+move[0],pos[1]+move[1]];
      if(next[0]>2||next[1]<0||next[1]>1||(move[1]!==0&&pos[0]===1)||(blocked&&next[0]===1&&next[1]===1)){hit=true;break;}
      pos=next;
      route.push(pos);
    }
    const finish=()=>{
      if(ctx.signal?.aborted||!d.isConnected)return;
      running=false;scheduled=[];refresh();
      if(hit){
        d.dataset.stage='blocked';
        say(feedback,'ЛУМА упёрся в стену или закрытый проход. Сбрось команды и попробуй другой путь.');
        return;
      }
      if(pos[0]!==2||pos[1]!==1){
        say(feedback,'ЛУМА ещё не на выходе. Можно дописать стрелки или начать заново.');
        return;
      }
      d.dataset.stage='arrived';
      solve(ctx,feedback,row,'ЛУМА на выходе! Программа сработала: '+commands.map(c=>arrows[c]).join(' ')+'.',{
        task:6,source:source([record]),trial:record.i,closed:blocked,bTime:time,commands:[...commands],reachedExit:true
      });
    };
    delete d.dataset.stage;
    if(reduced()){paint(pos,route);finish();return;}
    running=true;refresh();paint(route[0],route.slice(0,1));
    for(let i=1;i<route.length;i++){
      scheduled.push(setTimeout(()=>paint(route[i],route.slice(0,i+1)),i*225));
    }
    scheduled.push(setTimeout(finish,Math.max(1,route.length)*225));
  });
  function refresh(){
    queue.textContent=commands.length?'Команды: '+commands.map(c=>arrows[c]).join(' '):'Команды: пока нет';
    arrowButtons.forEach(b=>b.disabled=running||commands.length>=4);
    run.disabled=running||!commands.length;
    clear.disabled=running||!commands.length;
  }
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
  badge(host,runs);
  const box=figure(host,'Линейка от 0 до 90 сантиметров');
  const d=drawing(box,'Линейка с отметками через 10 сантиметров','0 0 360 88');
  const xpos=cm=>20+320*(cm/90);
  d.append(svg('rect',{x:6,y:36,width:348,height:47,rx:10,fill:'#f9e6bf'}),
    svg('line',{x1:xpos(0),y1:52,x2:xpos(90),y2:52,stroke:'#775326','stroke-width':2}));
  for(let mark=0;mark<=90;mark+=10){
    d.append(svg('line',{x1:xpos(mark),x2:xpos(mark),y1:46,y2:58,stroke:'#775326','stroke-width':2}),svg('text',{x:xpos(mark),y:74,'text-anchor':'middle','font-size':12,fill:'#432b14'},String(mark)));
  }
  const prompt=el('p','','puzzle-badge');box.append(prompt);
  const {row,feedback}=controls(host);
  const flags=[];
  const setStage=index=>{
    const item=runs[index];
    const expected=rulerMark(item.value);
    prompt.textContent='Флажок '+(index+1)+' из 2 · шарик прокатился '+fmt.format(item.value)+' см';
    row.replaceChildren();
    const wrongA=expected>=10?expected-10:expected+10;
    const wrongB=expected<=80&&expected+10!==wrongA?expected+10:expected>=20?expected-20:expected+20;
    const opts=[expected,wrongA,wrongB].sort((a,b)=>a-b);
    for(const mark of opts)btn(row,mark+' см',()=>{
      if(mark!==expected){
        say(feedback,'Флажок пока не там. Нужна ближайшая отметка линейки к измеренному пути.');return;
      }
      const xx=xpos(mark);
      const color=index?'#9b491f':'#24694f';
      const pin=svg('g',{class:'ruler-pin','data-flag':index+1});
      pin.append(svg('line',{x1:xx,x2:xx,y1:13,y2:47,stroke:color,'stroke-width':3}),
        svg('path',{d:'M'+xx+' 13h'+(xx>300?-17:17)+'v13h'+(xx>300?17:-17)+'z',fill:color}));
      const ball=svg('circle',{cx:xpos(item.value),cy:50,r:5,fill:color,class:'ruler-ball'});
      ball.style.setProperty('--roll-from',-(xpos(item.value)-xpos(0))+'px');
      d.append(ball,pin);
      flags.push({trial:item.i,distance:item.value,mark});
      if(index===0){
        say(feedback,'Первый флажок на месте. Теперь второй!',true);
        setStage(1);
        row.querySelector('button')?.focus();
      }else solve(ctx,feedback,row,'Оба флажка на линейке: '+flags.map(f=>f.mark+' см').join(' и ')+'.',{task:10,source:source(runs),flags});
    });
  };
  setStage(0);
}
export const motionPuzzles={
  1:{title:'Код от сейфа',concept:'Сравнение',intro:'Нажми угол самого дальнего броска. Это код сейфа.',mount:mountSafe},
  3:{title:'Поймай ритм',concept:'Повторение',intro:'Вставь пропущенную позицию маятника и запусти ленту.',mount:mountBeat},
  6:{title:'Выведи ЛУМУ из лабиринта',concept:'Команды по порядку',intro:'Набери до четырёх стрелок и запусти ЛУМУ к выходу.',mount:mountMaze},
  10:{title:'Расставь флажки',concept:'Данные на шкале',intro:'Нажми на линейке отметку, ближайшую к месту остановки шарика.',mount:mountFlags},
};
