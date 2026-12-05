import {boatVisual,cupsVisual,tankVisual,reduced} from './game-visuals.js?v=game-viz-1';
const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const pretty = v => fmt.format(v);
const modelMeasure = (result,label) => String(result?.measurements?.find?.(m=>m?.label===label)?.value ?? '');
const numeric = value => value == null || value === '' ? NaN : Number(value);
const node = (tag,text='',cls='') => {
  const x = document.createElement(tag);
  x.textContent = text; x.className = cls;
  return x;
};
function icon(parent,symbol) {
  const x = node('span',symbol,'puzzle-badge');
  x.setAttribute('aria-hidden','true');
  parent.append(x);
}
function row(...nodes) {
  const x = node('div','','puzzle-row');
  x.append(...nodes);
  return x;
}
function makeButton(text,id,action) {
  const x = node('button',text,'puzzle-option');
  x.type = 'button'; x.dataset.puzzle = id;
  x.addEventListener('click',action);
  return x;
}
function feedback() {
  const x = node('p','','puzzle-feedback');
  x.setAttribute('role','status');
  return x;
}
function say(x,text,state,ctx) {
  x.textContent = text;
  x.dataset.state = state;
  ctx.react?.(state === 'success' ? 'happy' : 'thinking',text);
}
function trials(ctx) {
  return (ctx.trials ?? []).flatMap((t,i) => t?.settings ? [{settings:t.settings,n:i+1}] : []);
}
const sourceName = n => n ? 'Ваш опыт № ' + n : 'Учебный пример';
function sourceBadge(n) { return node('span',sourceName(n),'puzzle-badge'); }
function guarded(ctx,fn) {
  let done = false;
  return (...args) => {
    if (done || ctx.signal?.aborted) return;
    if (fn(...args)) done = true;
  };
}

const cargoPuzzle = {
  title:'Грузовой манифест',
  concept:'Ограничения и подбор набора',
  intro:'Положи на лодку батарею и карту. Следи за весом.',
  mount(host,ctx) {
    host.replaceChildren();
    const recorded = trials(ctx).filter(x=>x.settings.shape === 'boat' && numeric(x.settings.cargo)>0)
      .findLast(x=>modelMeasure(ctx.compute(x.settings),'Результат')==='плавает');
    const chosenTrial = recorded ?? {settings:{shape:'boat',width:6,cargo:100},n:null};
    const cap = numeric(chosenTrial.settings.cargo);
    const model = ctx.compute(chosenTrial.settings);
    if (!Number.isFinite(cap) || modelMeasure(model,'Результат')!=='плавает') {
      host.append(node('p','Не удалось получить подтверждённый вес лодки. Повторите пробу.','puzzle-feedback'));
      return;
    }
    const cargo = [
      {id:'battery-light',kind:'battery',icon:'🔋',label:'Лёгкая батарея',mass:Math.max(1,Math.round(cap*0.45))},
      {id:'battery-heavy',kind:'battery',icon:'🔋',label:'Тяжёлая батарея',mass:Math.max(1,Math.ceil(cap*0.85))},
      {id:'map-light',kind:'map',icon:'🗺️',label:'Карта в конверте',mass:Math.max(1,Math.round(cap*0.25))},
      {id:'map-heavy',kind:'map',icon:'🗺️',label:'Карта в ящике',mass:Math.max(1,Math.ceil(cap*0.75))}
    ];
    const chosen = new Map(), report=feedback(), readout=node('strong');
    readout.dataset.puzzle='cargo-weight';
    readout.setAttribute('aria-live','polite');
    const boat=node('div','','puzzle-clue');
    const visual=boatVisual();
    boat.append(sourceBadge(chosenTrial.n),visual.svg,readout);
    const mass = () => [...chosen.values()].reduce((sum,item)=>sum+item.mass,0);
    const buttons = [];
    function render() {
      const current = mass();
      readout.textContent = 'Груз: ' + pretty(current) + ' / ' + pretty(cap) + ' г';
      readout.dataset.state=current > cap ? 'hint' : '';
      visual.update(chosen,current>cap);
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(chosen.get(cargo[i].kind)===cargo[i])));
    }
    for (const item of cargo) {
      const b = makeButton('',item.id,()=>{
        if (ctx.signal?.aborted) return;
        if (chosen.get(item.kind)===item) chosen.delete(item.kind);
        else chosen.set(item.kind,item);
        render();
        report.textContent = mass()>cap ? 'Тяжеловато! Замените коробку на более лёгкую.' : '';
      });
      icon(b,item.icon);
      b.append(node('span',item.label + ' · ' + pretty(item.mass) + ' г'));
      buttons.push(b);
    }
    render();
    const check = makeButton('Отправить груз','cargo-check',guarded(ctx,()=>{
      if (chosen.size < 2) {
        say(report,'Для отправки нужны и батарея, и карта.', 'hint',ctx);
        return false;
      }
      if (mass()>cap) {
        say(report,'Масса больше проверенного груза. Поменяйте упаковку.', 'hint',ctx);
        return false;
      }
      const manifest=[...chosen.values()].map(({id,label,mass})=>({id,label,mass}));
      const summary=sourceName(chosenTrial.n)+': отправлены батарея и карта, всего '+pretty(mass())+' г из проверенных '+pretty(cap)+' г.';
      visual.update(chosen,false,true);
      say(report,'Лодка отправилась с батареей и картой!', 'success',ctx);
      buttons.forEach(b=>b.disabled=true);
      check.disabled=true;
      ctx.complete({summary,artifact:{puzzle:'cargo-manifest',source:chosenTrial.n?'trials':'example',trial:chosenTrial.n,boatWidthCm:numeric(chosenTrial.settings.width),verifiedCargoG:cap,loadedG:mass(),manifest}});
      return true;
    }));
    host.append(boat,row(...buttons),check,report);
  }
};

const mixLabel = mix => mix === 'yes' ? 'размешивают' : 'не размешивают';
const recipeLabel = s => pretty(s.temperature)+' °C · '+mixLabel(s.mixing);
const labelPuzzle = {
  title:'Кто перепутал этикетку?',
  concept:'Проверка по одному изменившемуся признаку',
  intro:'Выбери этикетку, на которой изменилась только температура.',
  mount(host,ctx) {
    host.replaceChildren();
    const recorded=trials(ctx).findLast(t=>
      numeric(t.settings.temperature)>=20 && numeric(t.settings.temperature)<=80 &&
      ['yes','no'].includes(t.settings.mixing));
    const base=recorded ? {temperature:numeric(recorded.settings.temperature),mixing:recorded.settings.mixing}
      : {temperature:20,mixing:'no'};
    const differentTemp=base.temperature<50?80:20;
    const differentMix=base.mixing==='yes'?'no':'yes';
    const cards=[
      {id:'mix',temperature:base.temperature,mixing:differentMix},
      {id:'temp',temperature:differentTemp,mixing:base.mixing},
      {id:'both',temperature:differentTemp,mixing:differentMix}
    ];
    if (recorded?.n % 2===1) cards.push(cards.shift());
    const report=feedback();
    const sample=node('div','','puzzle-clue');
    const cups=cupsVisual();cups.update(base);
    sample.append(sourceBadge(recorded?.n),cups.svg,node('strong',recipeLabel(base)));
    const accept=guarded(ctx,card=>{
      if (card.id!=='temp') {
        say(report,card.id==='mix'?'Температура осталась той же, зато поменялось размешивание.':'Здесь сразу два изменения. Сохраните размешивание как на контрольной этикетке.','hint',ctx);
        return false;
      }
      const change={temperature:card.temperature,mixing:card.mixing};
      const durationA=modelMeasure(ctx.compute(base),'Второй стакан');
      const durationB=modelMeasure(ctx.compute(change),'Второй стакан');
      cups.update(base,change,durationA,durationB);
      const summary=sourceName(recorded?.n)+': '+recipeLabel(base)+'. Учебное сравнение: '+recipeLabel(change)+'. В модели '+durationA+' → '+durationB+'.';
      say(report,'Этикетка на месте! Сравнение модели: '+durationA+' → '+durationB+'.','success',ctx);
      buttons.forEach(b=>b.disabled=true);
      ctx.complete({summary,artifact:{puzzle:'lost-sugar-label',source:recorded?'mixed':'example',comparisonSource:'example',trial:recorded?.n ?? null,sample:base,comparison:change,modelTimes:[durationA,durationB]}});
      return true;
    });
    const buttons=cards.map(card=>makeButton(recipeLabel(card),'recipe-'+card.id,()=>accept(card)));
    host.append(sample,row(...buttons),report);
  }
};

const cubeNames={wood:'Сосна',plastic:'Полипропилен',metal:'Алюминий'};
const cubePuzzle={
  title:'Ошибка сортировщика',
  concept:'Проверка метки и исправление результата',
  intro:'Проверь кубик в воде и отправь его в нужный ящик.',
  mount(host,ctx) {
    host.replaceChildren();
    const history=trials(ctx).filter(x=>Object.hasOwn(cubeNames,x.settings.material)
      && numeric(x.settings.edge)>=2 && numeric(x.settings.edge)<=8);
    const fromTrial=t=>({material:t.settings.material,edge:numeric(t.settings.edge),n:t.n});
    const oldLarge=history.findLast(t=>t.settings.material==='wood' && numeric(t.settings.edge)>=6);
    const wood=oldLarge?fromTrial(oldLarge):{material:'wood',edge:7,n:null};
    const secondTrial=history.findLast(t=>t.n!==wood.n && (t.settings.material!=='wood'||numeric(t.settings.edge)!==wood.edge));
    const other=secondTrial?fromTrial(secondTrial):{material:'metal',edge:3,n:null};
    const examples=[wood,other];
    const moves=[];
    const question=node('h4');
    question.tabIndex=-1;
    const label=node('strong');
    const badge=sourceBadge(wood.n);
    const observation=node('p','');
    observation.setAttribute('aria-live','polite');
    const stage=node('div','','puzzle-clue');
    const report=feedback();
    let index=0, measured=null, done=false, sorterDelay;
    ctx.signal?.addEventListener('abort',()=>clearTimeout(sorterDelay),{once:true});
    const labelFor=(spec,idx)=>idx===0?'Бирка: «тонет»': spec.material === 'metal' ? 'Бирка: «плавает»':'Бирка: «тонет»';
    const labelText=node('span');
    const tank=tankVisual();
    stage.append(badge,tank.svg,label,labelText,observation);
    stage.classList.add('sort-stage');
    const test=makeButton('Испытать в воде','cube-water',()=>{
      if (done || ctx.signal?.aborted) return;
      const sample=examples[index];
      const result=ctx.compute({material:sample.material,edge:sample.edge});
      const outcome=modelMeasure(result,'Результат');
      if (outcome!=='тонет'&&!outcome.startsWith('плавает')) {
        say(report,'Результат не прочитан. Попробуйте ещё раз.','hint',ctx);
        return;
      }
      measured=outcome;
      tank.update(sample.material,outcome.startsWith('плавает')?'float':'sink');
      observation.textContent='В воде: '+ outcome + '.';
      test.disabled=true;
      float.disabled=false; sink.disabled=false;
      float.focus();
    });
    function route(to) {
      if (done || ctx.signal?.aborted || !measured) return;
      const actual=measured.startsWith('плавает')?'float':'sink';
      if (actual!==to) {
        say(report,'Посмотрите на наблюдение «В воде», а не на бирку.','hint',ctx);
        return;
      }
      moves.push({...examples[index],outcome:measured,bin:to});
      tank.update(examples[index].material,to==='float'?'binFloat':'binSink');
      [test,float,sink].forEach(b=>b.disabled=true);
      measured=null;
      if (++index<examples.length) {
        const next=()=>{
          if(ctx.signal?.aborted)return;
          render(true);
          say(report,'Первая бирка исправлена! Проверьте следующий кубик.','success',ctx);
        };
        if(reduced())next();else sorterDelay=setTimeout(next,540);
        return;
      }
      done=true;
      [test,float,sink].forEach(b=>b.disabled=true);
      say(report,'Обе бирки исправлены. Кубики в своих отсеках!','success',ctx);
      const summary=moves.map(x=>sourceName(x.n)+': '+cubeNames[x.material]+' '+pretty(x.edge)+' см — '+x.outcome).join('; ')+'.';
      ctx.complete({summary,artifact:{puzzle:'cube-sorter',source:moves.every(x=>x.n)?'trials':moves.some(x=>x.n)?'mixed':'example',moves:moves.map(x=>({...x,source:x.n?'trials':'example'}))}});
    }
    const float=makeButton('Плавает','cube-float',()=>route('float'));
    const sink=makeButton('Тонет','cube-sink',()=>route('sink'));
    function render(focus) {
      const x=examples[index];
      question.textContent='Кубик '+(index+1)+' из '+examples.length;
      badge.textContent=sourceName(x.n);
      label.textContent=cubeNames[x.material]+' · ребро '+pretty(x.edge)+' см';
      tank.update(x.material,'ready');
      labelText.textContent=labelFor(x,index);
      observation.textContent='';
      measured=null;
      test.disabled=false;
      float.disabled=true; sink.disabled=true;
      if (focus) test.focus();
    }
    render(false);
    host.append(question,stage,row(test,float,sink),report);
  }
};

export const materialsPuzzles={2:cargoPuzzle,5:labelPuzzle,9:cubePuzzle};
