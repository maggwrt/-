import {quests} from './quest.js?v=puzzle-deck-1';
import {createLore,portrait} from './lore.js?v=puzzle-deck-1';
import {motionPuzzles} from './puzzles-motion.js?v=game-viz-1';
import {materialsPuzzles} from './puzzles-materials.js?v=game-viz-1';
import {shadowPuzzles} from './puzzles-shadow.js?v=game-viz-1';
import {forecastGuide} from './forecast.js?v=dual-mission-1';
import {mountAiReview} from './ai-review.js?v=dual-mission-1';
import {stationLore} from './station-lore.js?v=dual-mission-1';
import {stationTheory} from './station-theory.js?v=atlas-story-1';
import {labs as motion} from './lab-motion.js';
import {labs as materials} from './lab-materials.js';
const informatics={...motionPuzzles,...materialsPuzzles,...shadowPuzzles};
const labs={...motion,...materials}, ids=[1,2,3,4,5,6,9,10];
const $=s=>document.querySelector(s), escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='zov-zemli-expedition-v3', obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
let state;try{state=obj(JSON.parse(localStorage.getItem(key)));}catch{state={};}
state.drafts=obj(state.drafts);state.story=obj(state.story);
let active=null, hero, lore, timer, labView, viewToken=0, currentPart='physics', puzzleState=null;
let coachHelp=false;
const activities=['physics','game','journal'];
const shortQuestions={
 1:['Мяч улетит далеко или близко?','Мяч улетит дальше, чем в прошлом опыте?'],
 2:['Что будет с пластилином?','Что произойдёт теперь?'],
 3:['Медленно или быстро будет качаться груз?','Как изменится время десяти качаний?'],
 4:['Тень будет больше фигурки?','Как изменится высота тени?'],
 5:['В каком стакане сахар растворится быстрее?','Как изменится время растворения во втором стакане?'],
 6:['Кто первым доберётся до верха?','Кто финиширует первым в новых условиях?'],
 9:['Кубик утонет или будет плавать?','Что будет с этим кубиком?'],
 10:['Далеко ли шарик прокатится по столу?','Теперь шарик по столу прокатится дальше или ближе?']
};
const gameHelp={
 1:'Сравни метры на карточках. Код берётся из угла самого дальнего броска.',
 2:'Нужны два разных значка. Смотри, сколько граммов выдержала лодка.',
 3:'Край справа и край слева чередуются. Между ними груз всегда проходит центр.',
 4:'Сверь полоску слева направо: 1 тёмная клетка, 0 светлая.',
 5:'Смотри на два значка: градусы должны измениться, а ложка остаться как была.',
 6:'Начни с клетки ЛУМЫ. Стрелка двигает его на одну клетку.',
 9:'Нажми «Проверить» и посмотри, где остановится кубик: у поверхности или на дне.',
 10:'Найди расстояние на линейке от нуля. Если измерение округлено, используй число на карточке.'
};
function coach(mood,message){
 const face=$('#station-coach-face'), line=$('#station-coach-copy');
 if(!face||!line)return;
 const allowed=['curious','thinking','uncertain','surprised','happy'];
 const state=allowed.includes(mood)?mood:'curious';
 if(face.dataset.mood!==state){face.dataset.mood=state;face.innerHTML=portrait(true,state);}
 if(message&&line.textContent!==message)line.textContent=message;
}
function resetCoachHelp(){
 coachHelp=false;
 const hint=$('#station-coach-hint'), btn=$('#station-coach-button');
 hint.hidden=true;hint.textContent='';btn.setAttribute('aria-expanded','false');
}
function helpText(){
 const q=quests[active],d=draft(active);
 if(currentPart==='game')return gameHelp[active];
 if(currentPart==='journal')return d.trials.length<2?'Чтобы сравнить результаты, нужны хотя бы два запуска.':'Напиши: «Мы изменили… и увидели…». Назови одно число из опыта.';
 const values=currentValues(active,d);
 const hint=forecastGuide(active,values,d.trials.at(-1)?.settings??null);
 return d.trials.length?hint.question:q.hint+' Выбери догадку и нажми «Провести опыт».';
}
function clearLab(){viewToken++;labView?.dispose();labView=null;}
function clearPuzzle(){
 puzzleState?.controller.abort();
 puzzleState?.cleanup?.();
 puzzleState=null;
}
const panel=$('#panel');
const dataQuestions={
 1:'При одинаковой скорости расположите результаты по дальности. Какой угол дал максимум из проверенных?',
 2:'Найдите пару опытов с одним и тем же грузом и разной шириной. Что изменилось в результате?',
 3:'Подберите пары опытов отдельно для длины, массы и места. В каких парах изменилось время десяти колебаний?',
 4:'Сравните опыты с одной и той же лампой и стеной. Как меняется отношение высоты тени к высоте фигурки?',
 5:'Сравните две пары опытов: в одной меняйте только температуру, в другой только перемешивание. Что меняется на условной шкале?',
 6:'Сравните времена при неподвижных и работающих эскалаторах. Отдельно отметьте случай, когда участник не дошёл до верха.',
 9:'Найдите две строки для одного материала и разных размеров. Меняются ли масса, плотность и результат одинаковым образом?',
 10:'Расположите записи по высоте горки. Сравните только расстояния по столу: какую закономерность видно?'
};
function toast(s){const e=$('#toast');e.textContent=s;e.hidden=false;clearTimeout(timer);timer=setTimeout(()=>e.hidden=true,3200);}
function save(){try{localStorage.setItem(key,JSON.stringify(state));return true;}catch{$('#save-note').textContent='Автосохранение недоступно. Скачайте данные из атласа до закрытия страницы.';return false;}}
const loadedDrafts=new WeakSet();
function draft(n){
 const d=obj(state.drafts[n]);state.drafts[n]=d;
 if(!loadedDrafts.has(d)){
  loadedDrafts.add(d);d.values=obj(d.values);
  // In older builds, moving a control could mutate the last trial's settings.
  // Its printed conditions are the original snapshot used to compute that trial.
  const migrate=list=>(Array.isArray(list)?list:[]).filter(x=>x&&typeof x==='object').slice(-50).map(t=>{
   const settings={...obj(t.settings)}, conditions=Array.isArray(t.conditions)?t.conditions:[];
   for(const c of labs[n].controls){
    const value=conditions.find(x=>x?.label===c.label)?.value;
    if(typeof value!=='string')continue;
    if(c.type==='select'){
     const option=c.options.find(o=>o.label===value);if(option)settings[c.id]=option.value;
    }else{
     const numeric=c.unit&&value.endsWith(' '+c.unit)?value.slice(0,-c.unit.length-1):!c.unit?value:'';
     if(/^-?\d+(?:[,.]\d+)?$/.test(numeric))settings[c.id]=valid(c,Number(numeric.replace(',','.')));
    }
   }
   return {...t,settings:Object.keys(settings).length?settings:null};
  });
  d.trials=migrate(d.trials);
  if(d.saved&&typeof d.saved==='object')d.saved.trials=migrate(d.saved.trials);
 }
 return d;
}
const pad=n=>String(n).padStart(2,'0');
const fmt=(c,v)=>c.type==='select'?(c.options.find(o=>String(o.value)===String(v))?.label??v):String(v).replace('.',',')+(c.unit?' '+c.unit:'');
function valid(c,v){if(c.type==='select')return c.options.find(o=>String(o.value)===String(v))?.value??c.value;
 const n=Number(v??c.value);return Number.isFinite(n)?Math.min(c.max,Math.max(c.min,n)):c.value;}
function control(c,i,v){
 const tag=c.type==='select'?'<select id="research-control-'+i+'" data-control="'+escape(c.id)+'">'+c.options.map(o=>'<option value="'+escape(o.value)+'"'+(String(v)===String(o.value)?' selected':'')+'>'+escape(o.label)+'</option>').join('')+'</select>':
 '<input type="range" id="research-control-'+i+'" data-control="'+escape(c.id)+'" data-out="value-'+i+'" min="'+c.min+'" max="'+c.max+'" step="'+(c.step??1)+'" value="'+escape(v)+'">';
 return '<label class="field" for="research-control-'+i+'"><span>'+escape(c.label)+(c.type!=='select'?': <output id="value-'+i+'">'+escape(fmt(c,v))+'</output>':'')+'</span>'+tag+'</label>';
}
function closeMenu(){const h=$('#site-header');h.classList.remove('is-menu-open');h.dataset.menuOpen='false';$('[data-menu-toggle]').setAttribute('aria-expanded','false');}
function cards(){
 const count=ids.filter(i=>i!==5&&draft(i).saved).length;
 const digital=ids.filter(i=>i!==5&&draft(i).informatics?.summary).length;
 $('#home-status-progress').textContent='Физика '+count+'/7 · Информатика '+digital+'/7';
 $('#archive-progress').textContent=count===7&&digital===7?'Готово: семь выводов и семь цифровых миссий сохранены.':count===7?'Физическая часть атласа восстановлена. Цифровые миссии можно доделать в любом порядке.':'На каждой станции: опыт и цифровая миссия по его данным.';
 $('#station-list').innerHTML=ids.map(i=>{
  const d=draft(i), physical=d.saved?'Физика ✓':'Физика', digital=d.informatics?.summary?'Информатика ✓':'Информатика';
  return '<li value="'+i+'"><button class="station active" type="button" data-lab="'+i+'"><span class="station-number">'+pad(i)+'</span><strong>'+escape(labs[i].title)+'</strong><span class="station-place">'+escape(stationLore[i].location)+'</span><span class="station-badges"><span>'+physical+'</span><span>'+digital+'</span></span><span class="status">'+(i===5?'Дополнительно · ':'')+(d.saved&&d.informatics?.summary?'Готово':'Открыть задание')+'</span></button></li>';
 }).join('');
}
const comparisonChoices={
 1:['Мяч улетит дальше.','Мяч улетит ближе.','Дальность не изменится.'],
 2:['Предмет останется на поверхности.','Вода дойдёт до края лодки.','Предмет утонет.'],
 3:['На 10 качаний уйдёт меньше времени.','На 10 качаний уйдёт больше времени.','Время не изменится.'],
 4:['Тень станет выше.','Тень станет ниже.','Высота тени останется прежней.'],
 5:['Сахар во втором стакане растворится быстрее, чем в прошлом опыте.','Сахар во втором стакане растворится медленнее.','Время не изменится.'],
 6:['Первым финиширует А.','Первым финиширует Б.','Финишируют одновременно.','Б не доберётся до верха.'],
 9:['Кубик будет плавать.','Кубик утонет.'],
 10:['По столу шарик прокатится дальше.','По столу шарик прокатится меньше.','Путь по столу не изменится.']
};
function currentValues(id,d){
 return Object.fromEntries(labs[id].controls.map(c=>[c.id,valid(c,d.values[c.id])]));
}
function forecastChoices(id){return draft(id).trials.length?comparisonChoices[id]:quests[id].predict;}
function syncForecastPicks(id){
 const value=$('#forecast')?.value;
 document.querySelectorAll('[data-forecast-pick]').forEach(x=>x.setAttribute('aria-pressed',String(forecastChoices(id)[Number(x.dataset.forecastPick)]===value)));
}
function updateForecast(id,d){
 const question=$('#forecast-question'), buttons=$('.forecast-picks'), mode=d.trials.length?'next':'first';
 question.textContent=shortQuestions[id][d.trials.length?1:0];
 if(buttons.dataset.mode!==mode){
  buttons.innerHTML=forecastChoices(id).map((text,i)=>'<button type="button" class="button-secondary" aria-pressed="false" data-forecast-pick="'+i+'">'+escape(text)+'</button>').join('');
  buttons.dataset.mode=mode;
 }
 syncForecastPicks(id);syncPresets(id,d);
 if(coachHelp)$('#station-coach-hint').textContent=helpText();
}
function syncPresets(id,d){
 const values=currentValues(id,d);
 document.querySelectorAll('[data-quest-preset]').forEach(e=>{
  const preset=quests[id].settings[Number(e.dataset.questPreset)];
  e.setAttribute('aria-pressed',String(Object.entries(preset).every(([k,v])=>String(values[k])===String(v))));
 });
}
function applyQuestPreset(id,d,i){
 const preset=quests[id].settings[i];if(!preset)return;
 labs[id].controls.forEach((c,j)=>{
  if(!(c.id in preset))return;
  const control=$('#research-control-'+j), v=valid(c,preset[c.id]);control.value=v;d.values[c.id]=v;
  if(c.type!=='select')$('#value-'+j).value=fmt(c,v);
 });
 if($('#forecast').value){
  $('#forecast').value='';d.forecast='';
 }
 save();updateForecast(id,d);coach('curious','Условия выставлены. Как думаешь, что произойдёт?');
}
function renderInformatics(id,d,{replay=false}={}){
 clearPuzzle();
 const mission=informatics[id], section=$('#informatics-view');
 if(!mission||!section)return;
 section.innerHTML='<header class="puzzle-title"><h2 id="info-title" tabindex="-1">'+escape(mission.title)+'</h2><p>'+escape(mission.intro)+'</p></header><div id="puzzle-host"></div><div id="puzzle-finished" class="puzzle-row" hidden><p id="info-saved" class="puzzle-saved" role="status"></p><button class="text-link" type="button" id="puzzle-replay">Сыграть заново</button></div>';
 const host=$('#puzzle-host');host.dataset.game=String(id);const controller=new AbortController();
 puzzleState={controller,cleanup:null};
 const alive=()=>active===id&&host.isConnected&&!controller.signal.aborted;
 const updateStatus=()=>{
  const note=$('#info-saved'), record=d.informatics;
  $('#puzzle-finished').hidden=!record?.summary||replay;
  note.textContent=record?.summary?'✓ Игра сохранена в атласе.':'';
 };
 updateStatus();
 $('#puzzle-replay').onclick=()=>{
  renderInformatics(id,d,{replay:true});
  coach('curious','Сыграем ещё раз. Предыдущий результат остаётся в атласе.');
  $('#info-title')?.focus({preventScroll:true});
 };
 const complete=record=>{
  if(!alive()||typeof record?.summary!=='string'||!record.summary.trim())return false;
  const old=d.informatics, item={title:mission.title,concept:mission.concept,summary:record.summary.trim(),artifact:record.artifact??null,revision:'puzzle-deck'};
  if(old?.revision==='puzzle-deck'){
   const preferReal=old.artifact?.source==='trials'&&item.artifact?.source!=='trials';
   d.informatics=preferReal?{...old,practice:item}:{...item,...(old.previous?{previous:old.previous}:{}),...(old.practice?{practice:old.practice}:{})};
  }else{
   d.informatics={...item,...(old?.summary?{previous:old}:{})};
  }
  const ok=save();replay=false;updateStatus();lore?.sync();
  if(currentPart==='game')coach('happy','Получилось! Сохраняю находку в атлас.');
  if(!ok)host.insertAdjacentHTML('beforeend','<p class="puzzle-feedback">Браузер не сохранил результат. Можно скачать атлас до закрытия страницы.</p>');
  return ok;
 };
 const cleanup=mission.mount(host,{trials:d.trials.slice(),compute:v=>labs[id].compute(v),prior:replay?null:d.informatics??null,signal:controller.signal,complete,react:(m,msg)=>{if(alive()&&currentPart==='game')coach(m,msg);}});
 if(typeof cleanup==='function')puzzleState.cleanup=cleanup;
}
function showPart(part,{focus=false,update=false}={}){
 if(!activities.includes(part)||active===null)return;
 const old=currentPart;
 currentPart=part;
 const sections={physics:'#physics-view',game:'#informatics-view',journal:'#station-journal'};
 for(const id of activities)$(sections[id]).hidden=id!==part;
 document.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.part===part)));
 if(update&&part!==old)history.pushState(null,'','#station-'+active+(part==='physics'?'':'/'+part));
 if(part==='game'&&!puzzleState)renderInformatics(active,draft(active));
 resetCoachHelp();
 const d=draft(active);
 if(part==='game'){
  const ready=d.informatics?.revision==='puzzle-deck';
  coach(ready?'happy':'curious',ready?'У тебя уже есть запись в атласе. Игру можно открыть снова.':'Если застрянешь, нажми «Подсказка».');
 }
 if(part==='physics')coach('curious',d.trials.length?'Продолжим? Измени одно условие и сравни результаты.':quests[active].first);
 if(part==='journal')coach(d.saved?'happy':'thinking',d.saved?'Вывод уже в атласе.':'Что изменилось и что осталось прежним?');
 if(focus){
  const heading=$(part==='game'?'#info-title':part==='journal'?'#journal-title':'#physics-title');
  heading?.focus({preventScroll:true});$('#station-parts').scrollIntoView({block:'start'});
 }
}
function home(route=false,focus=false,update=true){clearLab();clearPuzzle();if(panel.open)panel.close();active=null;$('#mission-view').hidden=true;$('#home-view').hidden=false;document.title='Зов Земли — исследуем вместе с ЛУМОЙ';if(update)history.pushState(null,'',route?'#route':'#home');cards();if(route){$('#route').scrollIntoView();if(focus)$('#route-title').focus({preventScroll:true});}else if(focus)scrollTo(0,0);}
function station(id,update=true,part='physics'){
 if(!ids.includes(id))return home(true);
 clearPuzzle();clearLab();if(panel.open)panel.close();
 active=id;currentPart='physics';
 if(update)history.pushState(null,'','#station-'+id+(part==='physics'?'':'/'+part));
 $('#home-view').hidden=true;$('#mission-view').hidden=false;
 const l=labs[id],d=draft(id),q=quests[id],story=stationLore[id],theory=stationTheory[id];
 if(!Object.keys(d.values).length)d.values={...q.settings[0]};
 document.title='Задание '+pad(id)+' · '+l.title+' — Зов Земли';
 $('#mission-number').textContent='Станция '+pad(id)+(id===5?' · Дополнительно':'');
 $('#mission-place').textContent=story.location;$('#mission-page-title').textContent=l.title;
 $('#informatics-view').replaceChildren();
 $('#physics-view').innerHTML='<section class="stage-panel puzzle-physics"><h2 id="physics-title" tabindex="-1">Проверь в опыте</h2><form id="experiment-form"><div class="experiment-presets" aria-label="Готовые условия">'+q.pick.map((text,i)=>'<button type="button" class="button-secondary" aria-pressed="false" data-quest-preset="'+i+'">'+escape(text)+'</button>').join('')+'</div><details class="puzzle-fold"><summary>Изменить настройки</summary><div class="research-fields">'+l.controls.map((c,i)=>control(c,i,valid(c,d.values[c.id]))).join('')+'</div></details><div class="question-card"><p id="forecast-question"></p><div class="forecast-picks"></div><details class="puzzle-fold"><summary>Написать свою догадку</summary><label class="sr-only" for="forecast">Своя догадка</label><textarea id="forecast" maxlength="500" rows="2" placeholder="Думаю, что…">'+escape(d.forecast)+'</textarea></details></div><p id="forecast-error" class="puzzle-feedback" role="status"></p><button class="button-primary" type="submit">Провести опыт →</button></form><section id="model-result" aria-live="polite"></section><div id="after-experiment" class="puzzle-row" hidden><button type="button" class="button-secondary" data-switch-part="game">Сыграть с ЛУМОЙ →</button><button type="button" class="text-link" data-switch-part="journal">Открыть журнал</button></div><details class="puzzle-fold puzzle-theory"><summary>Почему так?</summary><p><strong>'+escape(theory.term)+'.</strong> '+escape(theory.text)+'</p></details></section>';
 $('#station-journal').innerHTML='<section class="stage-panel"><h2 id="journal-title" tabindex="-1">Журнал опытов</h2><p>'+escape(dataQuestions[id])+'</p><div id="research-journal"></div><form id="conclusion-form"><div class="research-fields"><label class="field">Вывод команды<textarea id="conclusion" maxlength="1600" rows="3" required placeholder="Мы изменили… и заметили…">'+escape(d.conclusion)+'</textarea></label></div><button class="button-primary" type="submit">Сохранить в атлас</button><p class="small" id="conclusion-status" role="status"></p></form><aside class="station-recovered" id="station-recovered" hidden><p id="recovered-text"></p><button class="text-link" type="button" data-lore-action="diary" data-lore-station="'+id+'">Открыть запись в дневнике →</button></aside></section>';
 showPart(part);
 if(d.trials.length){const t=d.trials.at(-1);result(t,t.settings?l.compute(t.settings).scene:null);}
 journal(d);showRecovered(id,d);updateForecast(id,d);
 scrollTo(0,0);$('#mission-page-title').focus({preventScroll:true});
}
function showRecovered(id,d){const box=$('#station-recovered');if(!box)return;box.hidden=!d.saved;$('#recovered-text').textContent=d.saved?stationLore[id].recovered:'';}
function route(){
 const hash=location.hash, match=/^#station-(\d+)(?:\/(game|journal))?$/.exec(hash);
 if(match&&ids.includes(Number(match[1]))){
  const id=Number(match[1]),part=match[2]||'physics';
  if(active===id){if(currentPart!==part)showPart(part,{focus:true});return;}
  return station(id,false,part);
 }
 if(hash==='#mission'||hash.startsWith('#station-')){history.replaceState(null,'','#route');return home(true,false,false);}
 if(active===null&&!$('#home-view').hidden)return home(hash==='#route',false,false);
 home(hash==='#route',false,false);
}
function readings(items){return '<ul>'+ (Array.isArray(items)?items:[]).filter(x=>x&&typeof x==='object').map(x=>'<li>'+escape(x.label)+': '+escape(x.value)+'</li>').join('')+'</ul>';}
const labLegend={
 1:'Оранжевая линия — траектория. Кольца отмечают старт и место падения.',
 2:'Линия на резервуаре отмечает уровень воды; тёмные грузы находятся внутри лодки.',
 3:'Цветной шар — груз маятника. Отдельная сфера обозначает Землю или Луну.',
 4:'Жёлтые линии показывают лучи от лампы, тёмный участок на стене — тень.',
 5:'Слева вода 20 °C без перемешивания, справа — выбранные условия. Показ условный.',
 6:'Синий — участник А, оранжевый — участник Б. Оба стараются бежать вверх.',
 9:'Граница прозрачного объёма отмечает поверхность воды.',
 10:'Отсчёт начинается внизу желоба. Зелёное кольцо показывает место остановки.'
};
function result(t,scene){
 clearLab();
 const el=$('#model-result'),id=active;
 $('#after-experiment').hidden=false;
 el.innerHTML='<h3>Что вышло</h3>'+(scene?'<div class="lab-visual"><p class="lab-mode small" role="status">2D-схема</p><div class="lab-mount" role="img" aria-label="Объёмная модель: '+escape(labs[id].title)+'" hidden></div><div class="research-scene lab-fallback">'+scene+'</div><div class="lab-actions" hidden><p class="lab-legend small">'+escape(labLegend[id])+'</p><button type="button" class="button-secondary" data-lab-turn="-1" aria-label="Повернуть 3D-сцену влево">← Ракурс</button><button type="button" class="button-secondary" data-lab-turn="1" aria-label="Повернуть 3D-сцену вправо">Ракурс →</button><button type="button" class="button-secondary" data-lab-replay>Повторить опыт</button></div><button type="button" class="text-link lab-toggle" hidden>Показать 2D-схему</button></div>':'')+'<p>'+escape(t.summary)+'</p><details class="puzzle-fold"><summary>Показания опыта</summary>'+readings(t.measurements)+'</details>';
 if(!scene||!t.settings)return;
 const token=viewToken, host=el.querySelector('.lab-mount'), fallback=el.querySelector('.lab-fallback'), mode=el.querySelector('.lab-mode'), actions=el.querySelector('.lab-actions'), toggle=el.querySelector('.lab-toggle');
 const show=(enabled,available=true)=>{host.hidden=!enabled;fallback.hidden=enabled;actions.hidden=!enabled;toggle.hidden=!available;toggle.textContent=enabled?'Показать 2D-схему':'Вернуться к 3D';mode.textContent=enabled?'3D-модель · перетащите сцену для поворота':available?'2D-схема':'2D-схема · 3D недоступно на этом устройстве';};
 import('./lab-3d.js?v=atlas-story-1').then(({showLab3D})=>{
  if(token!==viewToken)return;
  host.hidden=false;
  const scene3D=showLab3D(host,id,t.settings,t,()=>{if(token===viewToken){labView=null;show(false,false);}});
  if(!scene3D){show(false,false);return;}
  labView=scene3D;show(true);
  toggle.onclick=()=>{const enabled=host.hidden;show(enabled);if(enabled)labView?.replay();};
  actions.onclick=event=>{const b=event.target.closest('button');if(!b)return;if(b.hasAttribute('data-lab-replay'))labView?.replay();else labView?.turn(Number(b.dataset.labTurn)*.38);};
 }).catch(()=>{if(token===viewToken)show(false,false);});
}
function journal(d){
 $('#research-journal').innerHTML=d.trials.length?
  '<ol class="compact-journal">'+d.trials.map((t,i)=>'<li><details><summary><strong>Опыт '+(i+1)+'</strong><span>'+escape(t.summary)+'</span></summary><div class="journal-notes"><div><strong>Условия</strong>'+readings(t.conditions)+'</div><div><strong>Твоя догадка</strong><p>'+escape(t.forecast)+'</p><strong>Показания</strong>'+readings(t.measurements)+'</div></div></details></li>').join('')+'</ol>':'<p>Записей пока нет.</p>';
 $('#conclusion-form button').disabled=d.trials.length<2;
 $('#conclusion-status').textContent=d.trials.length<2?'Для вывода нужны два опыта.':d.saved?'Вывод сохранён.':'Что изменилось? Сравни два опыта.';
}
function open(title,label,html){$('#panel-label').textContent=label;$('#panel-body').innerHTML='<section class="dialog-content"><h2 id="panel-title">'+escape(title)+'</h2>'+html+'</section>';if(!panel.open)panel.showModal();panel.scrollTop=0;}
function entries(){
 return ids.flatMap(id=>{
  const d=draft(id);
  if(!d.saved&&!d.informatics?.summary)return [];
  return [{id,title:labs[id].title,model:id===5?'условная':'виртуальная',conclusion:d.saved?.conclusion??null,trials:d.trials,conclusionTrials:d.saved?.trials??null,informatics:d.informatics??null}];
 });
}
function gameEvidence(record){
 if(record?.revision!=='puzzle-deck')return '';
 return ({trials:'По своим опытам. ',example:'Учебный пример. ',mixed:'Своё наблюдение и учебный пример. '})[record.artifact?.source]??'';
}
function atlas(){
 const e=entries();
 open('Наш атлас','Открытия команды','<p>Команда: <strong>'+escape(state.team||'Исследователи')+'</strong></p>'+
 (e.length?e.map(x=>'<article class="atlas-entry"><h3>'+pad(x.id)+' · '+escape(x.title)+'</h3>'+
 '<p><strong>Физика:</strong> '+escape(x.conclusion||'Вывод пока не сохранён.')+'</p>'+
 '<p><strong>Информатика:</strong> '+(x.informatics?.summary?escape(gameEvidence(x.informatics)+x.informatics.summary):'Миссия ещё не завершена.')+'</p>'+
 '<button class="button-secondary" type="button" data-lab="'+x.id+'">Открыть задание →</button></article>').join(''):'<p>В атласе пока нет записей. Сохраните вывод по физике или результат цифровой миссии.</p>')+
 '<div class="atlas-toolbox"><div><p class="eyebrow">ОБЩАЯ ПРОВЕРКА</p><h3>Проверьте ответ нейросети</h3><p>Возьмите данные о кубиках или горке. Сравните ответ из одобренной учителем нейросети с журналом.</p></div><button class="button-secondary" type="button" data-open="ai">Открыть проверку →</button></div>'+
 (e.length||state.aiReview?'<button class="button-primary" data-export type="button">Скачать атлас · JSON ↓</button>':'')+
 '<p class="small">Данные хранятся в этом браузере и не отправляются учителю автоматически.</p>');
}
function ai(){
 open('Проверка ответа нейросети','Общая миссия','<div id="ai-review-host"></div><p><button class="text-link" type="button" data-open="atlas">← Вернуться в атлас</button></p>');
 mountAiReview($('#ai-review-host'),{entries:entries().filter(x=>x.conclusion),state,save});
}
function download(){
 const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify({team:state.team||'Исследователи',entries:entries(),aiReview:state.aiReview??null},null,2)],{type:'application/json'}));
 a.href=u;a.download='zov-zemli-atlas.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
}
function team(){open('Наша команда','Работа вместе','<p>Договоритесь, кто предлагает способ проверки, кто ведёт журнал, кто сравнивает данные и кто помогает согласовать общий вывод. На следующем задании можно поменяться ролями.</p><form id="team-form" class="research-fields"><label class="field">Название команды без фамилий<input id="team-name" maxlength="50" value="'+escape(state.team)+'"></label><button class="button-primary">Сохранить название</button></form>');}
function teacher(){open('Памятка учителю','Для учителя','<p>Попросите группы сделать прогноз до запуска модели, сравнить опыты, сыграть по своим данным и выгрузить атлас. Если данных пока нет, головоломка работает на учебном примере.</p><h3>Наблюдение за 4К</h3><p>Фиксируйте, кто предлагает варианты проверки, объясняет расхождение, аргументирует вывод и помогает договориться. Модель не выставляет оценки за 4К.</p><h3>Проверка нейросети</h3><p>Выберите одобренный школой сервис. Не передавайте имена и другие личные данные. Один ученик составляет запрос, второй сверяет числа с журналом, третий ищет, не выходит ли вывод за пределы данных, четвёртый помогает команде согласовать итог.</p><h3>Данные модели</h3><p>Полученные числа описывают упрощённые модели, а не физические измерения. В задании №5 даже шкала времени условная.</p><p class="note">Это памятка, а не кабинет учителя. Регистрации и общего списка команд пока нет.</p>');}
const panels={atlas,team,teacher,ai};
async function heroStart(){
 const mount=$('#hero-scene'), fallbackArt=$('#hero-fallback'), section=$('#hero-interactive');
 const greet=$('#hero-greet'), status=$('#hero-reply'), motion=matchMedia('(prefers-reduced-motion: reduce)');
 const fallback=()=>{hero=null;mount.hidden=true;fallbackArt.hidden=false;fallbackArt.innerHTML=portrait(true);};
 try{
  const {createExpeditionScene}=await import('./scene.js?v=luma-1');
  hero=createExpeditionScene(mount,{mode:'hero',onError:fallback});
  lore.sync();
 }catch{fallback();}
 let hasGreeted=false;
 greet.hidden=false;
 greet.addEventListener('click',()=>{
  if(hero)hero.greet();
  else fallbackArt.innerHTML=portrait(true,'happy');
  hasGreeted=!hasGreeted;
  status.textContent=hasGreeted?'ЛУМА: Привет, исследователи!':'ЛУМА: Я на связи!';
 });
 section.addEventListener('pointermove',e=>{
  if(!hero||e.pointerType==='touch'||motion.matches)return;
  const r=section.getBoundingClientRect();
  if(r.width&&r.height)hero.setPointer((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
 });
 section.addEventListener('pointerleave',()=>hero?.setPointer(0,0));
}
document.addEventListener('click',ev=>{const target=ev.target.closest('button,a');if(!target)return;
 if(target.matches('[data-menu-toggle]')){const h=$('#site-header'),v=h.classList.toggle('is-menu-open');h.dataset.menuOpen=String(v);target.setAttribute('aria-expanded',String(v));return;}
 if(target.closest('#site-nav'))closeMenu();
 if(active!==null&&(target.dataset.part||target.dataset.switchPart)){showPart(target.dataset.part||target.dataset.switchPart,{focus:true,update:true});return;}
 if(active!==null&&target.id==='station-coach-button'){
  if(coachHelp){resetCoachHelp();return;}
  coachHelp=true;const hint=$('#station-coach-hint');hint.hidden=false;hint.textContent=helpText();
  target.setAttribute('aria-expanded','true');coach('thinking');return;
 }
 if(target.dataset.questPreset!==undefined&&active!==null){applyQuestPreset(active,draft(active),Number(target.dataset.questPreset));return;}
 if(target.dataset.forecastPick!==undefined&&active!==null){
  const el=$('#forecast');el.value=forecastChoices(active)[Number(target.dataset.forecastPick)]??'';el.dispatchEvent(new Event('input',{bubbles:true}));return;
 }
 if(target.dataset.jump){const dest=document.getElementById(target.dataset.jump);dest?.scrollIntoView();dest?.focus({preventScroll:true});return;}
 if(target.dataset.lab){closeMenu();station(Number(target.dataset.lab));}
 else if(target.dataset.action){ev.preventDefault();closeMenu();home(target.dataset.action==='route',true);}
 else if(target.dataset.open)panels[target.dataset.open]?.();
 else if(target.hasAttribute('data-export'))download();});
document.addEventListener('input',ev=>{if(active===null)return;const e=ev.target,d=draft(active);
 if(e.id==='forecast'||e.id==='conclusion'){e.setCustomValidity('');d[e.id]=e.value;save();if(e.id==='forecast'){syncForecastPicks(active);$('#forecast-error').textContent='';if(e.value.trim())coach('thinking','Догадка записана. Теперь можно запустить опыт.');}}
 else if(e.dataset.control){const c=labs[active].controls.find(x=>x.id===e.dataset.control);if(!c)return;d.values[c.id]=valid(c,e.value);const o=e.dataset.out&&document.getElementById(e.dataset.out);if(o)o.value=fmt(c,d.values[c.id]);save();updateForecast(active,d);coach('curious','Условия изменились. Сделай прогноз перед запуском.');}});
document.addEventListener('submit',ev=>{const id=ev.target.id;if(!['team-form','experiment-form','conclusion-form'].includes(id))return;ev.preventDefault();
 if(id==='team-form'){state.team=$('#team-name').value.trim().slice(0,50);const ok=save();panel.close();toast(ok?'Название команды сохранено.':'Название доступно только до закрытия страницы.');return;}
 if(active===null)return;const d=draft(active),l=labs[active];
 if(id==='experiment-form'){const el=$('#forecast'),f=el.value.trim();if(!f){$('#forecast-error').textContent='Выбери вариант или напиши свою догадку.';$('.forecast-picks button')?.focus();coach('thinking','Сначала нужна твоя догадка. Здесь не оценивают, угадал ли ты.');return;}
 const vals=Object.fromEntries(l.controls.map((c,i)=>[c.id,valid(c,$('#research-control-'+i).value)]));let x;try{x=l.compute(vals);}catch{toast('Не удалось провести опыт.');return;}
 const t={settings:vals,forecast:f,conditions:l.controls.map(c=>({label:c.label,value:fmt(c,vals[c.id])})),summary:x.summary,measurements:x.measurements};d.values={...vals};d.trials=[...d.trials,t].slice(-50);el.value='';d.forecast='';save();result(t,x.scene);journal(d);updateForecast(active,d);clearPuzzle();coach(d.trials.length===1?'surprised':'curious',d.trials.length===1?'Есть первый результат! Что изменится, если поменять одно условие?':'Теперь сравни опыты в журнале или переходи к игре.');}
 else {const el=$('#conclusion'),s=el.value.trim();if(!s){el.setCustomValidity('Запишите вывод команды.');el.reportValidity();return;}if(d.trials.length<2)return;d.conclusion=s;d.saved={conclusion:s,trials:d.trials.slice()};const ok=save();showRecovered(active,d);coach('happy','Вывод в атласе!');lore?.sync();$('#conclusion-status').textContent=ok?'Вывод и опыты сохранены в атласе. Запись открыта в дневнике ЛУМЫ.':'Вывод доступен до закрытия страницы. Скачайте атлас.';}
});
$('#close-panel').addEventListener('click',()=>panel.close());window.addEventListener('popstate',route);window.addEventListener('hashchange',route);
lore=createLore({state,save,onMission:()=>home(true,true),getHeroScene:()=>hero,announce:toast});route();heroStart();
