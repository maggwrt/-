import {boatVisual,cargoIcon,cupsVisual,tankVisual,reduced} from './game-visuals.js?v=orbit-1';
import {consoleUI, el, option} from './puzzles-ui.js?v=orbit-1';

const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const pretty = v => fmt.format(v);
const modelMeasure = (result,label) => String(result?.measurements?.find?.(m=>m?.label===label)?.value ?? '');
const numeric = value => value == null || value === '' ? NaN : Number(value);
function trials(ctx) {
  return (ctx.trials ?? []).flatMap((t,i) => t?.settings ? [{settings:t.settings,n:i+1}] : []);
}
const sourceName = n => n ? 'Ваш опыт №'+n : 'Учебный пример';

const cargoPuzzle = {
  title:'Грузовой манифест',
  concept:'Подбор набора',
  intro:'Погрузи одну батарею и одну карту. Их общая масса не должна превышать массу груза, с которым лодка уже плавала.',
  mount(host,ctx) {
    const recorded = trials(ctx).filter(x=>x.settings.shape === 'boat' && numeric(x.settings.cargo)>0)
      .findLast(x=>modelMeasure(ctx.compute(x.settings),'Результат')==='плавает');
    const chosenTrial = recorded ?? {settings:{shape:'boat',width:6,cargo:100},n:null};
    const cap = numeric(chosenTrial.settings.cargo);
    const model = ctx.compute(chosenTrial.settings);
    if (!Number.isFinite(cap) || modelMeasure(model,'Результат')!=='плавает') {
      host.replaceChildren(el('p','Не удалось получить подтверждённую массу груза. Повтори опыт.','puzzle-feedback'));
      return;
    }
    const cargo = [
      {id:'battery-light',kind:'battery',label:'Лёгкая батарея',mass:Math.max(1,Math.round(cap*0.45))},
      {id:'battery-heavy',kind:'battery',label:'Тяжёлая батарея',mass:Math.max(1,Math.ceil(cap*0.85))},
      {id:'map-light',kind:'map',label:'Карта в конверте',mass:Math.max(1,Math.round(cap*0.25))},
      {id:'map-heavy',kind:'map',label:'Карта в ящике',mass:Math.max(1,Math.ceil(cap*0.75))}
    ];
    const {stage,row,report,finish}=consoleUI(host,ctx,sourceName(chosenTrial.n),'Выбери два предмета');
    const chosen = new Map(), readout=el('strong');
    readout.dataset.puzzle='cargo-weight';
    readout.setAttribute('aria-live','polite');
    const visual=boatVisual();
    const meter=el('div','','cargo-meter');
    stage.append(visual.svg,readout,meter);
    const mass = () => [...chosen.values()].reduce((sum,item)=>sum+item.mass,0);
    function render() {
      const current = mass();
      readout.textContent = 'Груз '+ pretty(current) + ' / ' + pretty(cap) + ' г';
      readout.dataset.state=current > cap ? 'hint' : '';
      meter.style.setProperty('--mass',Math.min(100,100*current/cap)+'%');
      visual.update(chosen,current>cap);
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(chosen.get(cargo[i].kind)===cargo[i])));
    }
    const buttons = cargo.map(item=>{
      const button = option('',()=>{
        if (ctx.signal?.aborted) return;
        if (chosen.get(item.kind)===item) chosen.delete(item.kind);
        else chosen.set(item.kind,item);
        render();
        report(mass()>cap?'Лишние '+pretty(mass()-cap)+' г. Замени один из предметов на более лёгкий.':'');
      },item.id);
      button.append(cargoIcon(item.kind),el('span',item.label),el('strong',pretty(item.mass)+' г'));
      return button;
    });
    render();
    const check = option('Отправить груз',()=>{
      if (chosen.size < 2) {
        report('Для отправки нужны и батарея, и карта.');
        return;
      }
      if (mass()>cap) {
        report('Масса больше проверенного груза. Замени один из предметов на более лёгкий.');
        return;
      }
      const manifest=[...chosen.values()].map(({id,label,mass})=>({id,label,mass}));
      const summary=sourceName(chosenTrial.n)+'. Отправлены батарея и карта, всего '+pretty(mass())+' г из проверенных '+pretty(cap)+' г.';
      visual.update(chosen,false,true);
      finish(summary,{puzzle:'cargo-manifest',source:chosenTrial.n?'trials':'example',trial:chosenTrial.n,boatWidthCm:numeric(chosenTrial.settings.width),verifiedCargoG:cap,loadedG:mass(),manifest},
        'Груз отправлен! Масса батареи и карты вместе — '+pretty(mass())+' г. Оба условия выполнены.');
    },'cargo-check');
    check.classList.add('game-action');
    row.append(...buttons,check);
  }
};

const mixLabel = mix => mix === 'yes' ? 'размешивают' : 'не размешивают';
const recipeLabel = s => pretty(s.temperature)+' °C · '+mixLabel(s.mixing);
const labelPuzzle = {
  title:'Кто перепутал этикетку?',
  concept:'Сравнение признаков',
  intro:'Сравни этикетки с исходным стаканом. Найди ту, где изменилась только температура.',
  mount(host,ctx) {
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
    const {stage,row,report,finish}=consoleUI(host,ctx,sourceName(recorded?.n),'Выбери этикетку');
    const cups=cupsVisual();
    cups.update(base);
    const caption=el('strong',recipeLabel(base),'puzzle-caption');
    stage.append(cups.svg,caption);
    for(const card of cards)row.append(option(recipeLabel(card),event=>{
      if (card.id!=='temp') {
        report(card.id==='mix'?'Температура осталась той же, зато поменялось размешивание.':'Здесь сразу два изменения. Сохрани размешивание как в исходном стакане.');
        return;
      }
      const change={temperature:card.temperature,mixing:card.mixing};
      const durationA=modelMeasure(ctx.compute(base),'Второй стакан');
      const durationB=modelMeasure(ctx.compute(change),'Второй стакан');
      event.currentTarget.dataset.correct='true';
      cups.update(base,change,durationA,durationB);
      caption.textContent='Условная шкала · '+mixLabel(base.mixing);
      const summary=sourceName(recorded?.n)+'. '+recipeLabel(base)+'. Учебное сравнение с '+recipeLabel(change)+'. В модели '+durationA+' → '+durationB+'.';
      finish(summary,{puzzle:'lost-sugar-label',source:recorded?'mixed':'example',comparisonSource:'example',trial:recorded?.n ?? null,sample:base,comparison:change,modelTimes:[durationA,durationB]},
        'Этикетка найдена! В модели время растворения изменилось с '+durationA+' до '+durationB+'.');
    },'recipe-'+card.id));
  }
};

const cubeNames={wood:'Сосна',plastic:'Полипропилен',metal:'Алюминий'};
const cubePuzzle={
  title:'Ошибка сортировщика',
  concept:'Проверка и исправление данных',
  intro:'На кубиках перепутаны бирки. Испытай каждый кубик в воде и выбери для него отсек по результату опыта.',
  mount(host,ctx) {
    const history=trials(ctx).filter(x=>Object.hasOwn(cubeNames,x.settings.material)
      && numeric(x.settings.edge)>=2 && numeric(x.settings.edge)<=8);
    const fromTrial=t=>({material:t.settings.material,edge:numeric(t.settings.edge),n:t.n});
    const oldLarge=history.findLast(t=>t.settings.material==='wood' && numeric(t.settings.edge)>=6);
    const wood=oldLarge?fromTrial(oldLarge):{material:'wood',edge:7,n:null};
    const secondTrial=history.findLast(t=>t.n!==wood.n && (t.settings.material!=='wood'||numeric(t.settings.edge)!==wood.edge));
    const other=secondTrial?fromTrial(secondTrial):{material:'metal',edge:3,n:null};
    const examples=[wood,other];
    const moves=[];
    const {stage,badge,title,panel,row,report,finish}=consoleUI(host,ctx,'','');
    const label=el('strong','','puzzle-caption');
    const labelText=el('span','','cube-tag');
    const observation=el('p','','cube-observation');
    observation.setAttribute('aria-live','polite');
    panel.insertBefore(observation,row);
    const tank=tankVisual();
    stage.append(tank.svg,label,labelText);
    let index=0, measured=null, sorterDelay;
    ctx.signal?.addEventListener('abort',()=>clearTimeout(sorterDelay),{once:true});
    const test=option('Испытать в воде',()=>{
      if(ctx.signal?.aborted) return;
      const sample=examples[index];
      const result=ctx.compute({material:sample.material,edge:sample.edge});
      const outcome=modelMeasure(result,'Результат');
      if (outcome!=='тонет'&&!outcome.startsWith('плавает')) {
        report('Результат не прочитан. Попробуй ещё раз.');
        return;
      }
      report();
      measured=outcome;
      tank.update(sample.material,outcome.startsWith('плавает')?'float':'sink');
      observation.textContent='В воде кубик '+outcome+'.';
      test.disabled=true;
      float.disabled=false; sink.disabled=false;
      float.focus({preventScroll:true});
    },'cube-water');
    test.classList.add('game-action');
    function route(to) {
      if(ctx.signal?.aborted || !measured)return;
      const actual=measured.startsWith('плавает')?'float':'sink';
      if (actual!==to) {
        report('Бирка ошибочна. Проверь, где оказался кубик в воде.');
        return;
      }
      moves.push({...examples[index],outcome:measured,bin:to});
      tank.update(examples[index].material,to==='float'?'binFloat':'binSink');
      measured=null;
      if (++index<examples.length) {
        [test,float,sink].forEach(b=>b.disabled=true);
        const next=()=>{
          if(ctx.signal?.aborted)return;
          render();
          report('Первая бирка исправлена! Проверь следующий кубик.','success');
          if (host.getClientRects().length && document.activeElement===document.body) test.focus({preventScroll:true});
        };
        if(reduced())next();else sorterDelay=setTimeout(next,540);
        return;
      }
      const summary=moves.map(x=>sourceName(x.n)+'. '+cubeNames[x.material]+' '+pretty(x.edge)+' см — '+x.outcome).join('. ')+'.';
      finish(summary,{puzzle:'cube-sorter',source:moves.every(x=>x.n)?'trials':moves.some(x=>x.n)?'mixed':'example',moves:moves.map(x=>({...x,source:x.n?'trials':'example'}))},
        'Обе бирки исправлены. Даже большой кубик из сосны плавает. Одного размера для сортировки мало.');
    }
    const float=option('Плавает',()=>route('float'),'cube-float');
    const sink=option('Тонет',()=>route('sink'),'cube-sink');
    function render() {
      const x=examples[index];
      title.textContent='Кубик '+(index+1)+' из '+examples.length;
      badge.textContent=sourceName(x.n);
      label.textContent=cubeNames[x.material]+' · ребро '+pretty(x.edge)+' см';
      tank.update(x.material,'ready');
      labelText.textContent=x.material==='metal'?'Бирка «плавает»':'Бирка «тонет»';
      observation.textContent='';
      measured=null;
      test.disabled=false;
      float.disabled=true; sink.disabled=true;
    }
    row.append(test,float,sink);
    render();
  }
};

export const materialsPuzzles={2:cargoPuzzle,5:labelPuzzle,9:cubePuzzle};
