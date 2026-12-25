/** Story layer for Zov Zemli. Native dialogs, local journal and opt-in audio. */
import { stationLore, stationOrder, coreStations } from "./station-lore.js?v=dual-mission-1";
import { createContact } from './contact.js?v=comic-2';
export { shiftSignal } from './contact.js?v=comic-2';
import { facePaths } from './luma-face.js?v=luma-1';
// Every inline SVG needs its own gradient IDs (several portraits can be on the page).
let portraitId = 0;
export function portrait(awake = true, expression = 'curious') {
  const mood = !awake ? 'sleepy' : ['curious','happy','thinking','uncertain','surprised','sleepy'].includes(expression) ? expression : 'curious';
  const id = `lore-bot-${++portraitId}`;
  const white = `url(#${id}-white)`, blue = `url(#${id}-blue)`, gold = `url(#${id}-gold)`;
  const side = flip => `<g transform="${flip ? 'translate(240 0) scale(-1 1)' : ''}">
    <rect x="36" y="58" width="25" height="45" rx="12" fill="#192d49" />
    <rect x="40" y="59" width="15" height="43" rx="7" fill="${gold}" />
    <rect x="34" y="66" width="8" height="28" rx="4" fill="${white}" />
    <path d="M37 74v12" stroke="#06cdd9" stroke-width="2.5" stroke-linecap="round"/>
  </g>`;
  const arm = (x,angle) => `<g transform="translate(${x} 149) rotate(${angle})">
    <circle r="10" fill="#20354b" stroke="#7392ad" stroke-width="2"/>
    <rect x="-7" y="8" width="14" height="33" rx="7" fill="#324861"/>
    <ellipse rx="12" ry="17" cy="21" fill="${white}"/>
    <rect x="-10" y="29" width="20" height="6" rx="3" fill="${gold}"/>
    <circle cy="41" r="7" fill="${white}"/>
  </g>`;
  return `<svg data-luma-mood="${mood}" class="lore-portrait" viewBox="0 0 240 215" aria-hidden="true">
    <defs>
      <radialGradient id="${id}-white" cx=".35" cy=".2" r=".83">
        <stop stop-color="#fff"/><stop offset=".63" stop-color="#e4f0ff"/><stop offset=".95" stop-color="#839fbe"/><stop offset="1" stop-color="#b0d7fa"/>
      </radialGradient>
      <linearGradient id="${id}-blue" x1="0" x2=".28" y1="0" y2="1">
        <stop stop-color="#355a83"/><stop offset=".65" stop-color="#041125"/><stop offset="1" stop-color="#173451"/>
      </linearGradient>
      <linearGradient id="${id}-gold" x2=".7" y2="1">
        <stop stop-color="#ffe2a1"/><stop offset=".6" stop-color="#ffab31"/><stop offset="1" stop-color="#cd5816"/>
      </linearGradient>
    </defs>
    <g>
      <ellipse cx="120" cy="194" rx="18" ry="10" fill="#182e4a" stroke="#85a6cb" stroke-width="3"/>
      <ellipse cx="120" cy="201" rx="10" ry="3" fill="#63ffed"/>
      ${arm(85,31)}${arm(155,mood==='happy'?-115:-31)}
      <path d="M120 119C73 119 62 153 94 189Q120 203 146 189C178 153 167 119 120 119Z" fill="${white}"/>
      <path d="M82 144Q120 161 158 144" fill="none" stroke="#829cba" stroke-width="2"/>
      <circle cx="120" cy="166" r="14" fill="${blue}" stroke="${gold}" stroke-width="4"/>
      <circle cx="120" cy="166" r="6" fill="#6effe2"/>
      <ellipse cx="120" cy="166" rx="10" ry="3" transform="rotate(-25 120 166)" fill="none" stroke="#dedfff" stroke-width="1.5"/>
    </g>
    <g transform="rotate(${mood==='thinking'?7:mood==='sleepy'?0:-5} 120 100)">
      <path d="M158 36l7-21" stroke="#89a8c9" stroke-width="4" stroke-linecap="round"/>
      <circle cx="166" cy="15" r="8" fill="${gold}" />
      <circle cx="164" cy="12" r="2" fill="#fff5c3"/>
      ${side(false)}${side(true)}
      <rect x="48" y="27" width="144" height="108" rx="42" fill="${white}"/>
      <rect x="57" y="39" width="126" height="84" rx="34" fill="${blue}" stroke="#0e233e" stroke-width="4"/>
      <path d="M66 70Q71 46 92 46h46Q88 56 66 70Z" fill="#e1faff" opacity=".23"/>
      <path d="M171 92q-3 19-25 23" stroke="#9edaf8" stroke-opacity=".35" stroke-width="2" fill="none"/>
      <path d="M73 92h9m76 0h9" stroke="#ffb951" stroke-width="3" stroke-linecap="round" stroke-dasharray=".1 4.1"/>
      <svg x="57" y="39" width="126" height="80" viewBox="0 12 100 63">${facePaths(mood)}</svg>
    </g>
  </svg>`;
}
export function createLore({ state, save, onMission, getHeroScene = () => null, pauseLab = () => {}, announce = () => {} }) {
  if (!state || typeof state !== 'object') throw new TypeError('createLore needs a state object');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  const story = record(state.story) ? state.story : {};
  state.story = story;
  story.introSeen = story.introSeen === true;
  story.sound = story.sound === true;
  let disposed = false;
  let diaryEntry = '00';
  let context;
  let soundBusy = false;
  const playing = new Set();
  const uid = 'luma-lore';
  const $ = (selector, root = document) => root.querySelector(selector);
  const introDialog = document.createElement('dialog');
  introDialog.id = `${uid}-intro`;
  introDialog.className = 'lore-intro';
  introDialog.setAttribute('aria-labelledby', `${uid}-intro-title`);
  const diaryDialog = document.createElement('dialog');
  diaryDialog.id = `${uid}-diary`;
  diaryDialog.className = 'lore-dialog lore-diary';
  diaryDialog.setAttribute('aria-labelledby', `${uid}-diary-title`);
  document.body.append(introDialog, diaryDialog);

  function persist() {
    try { if(save?.()===false)announce('Браузер не сохранил изменения. Скачайте атлас перед выходом.'); }
    catch (_) { announce('Не удалось сохранить дневник в браузере. Не закрывайте страницу до выгрузки атласа.'); }
  }
  const hasSaved = id => typeof state.drafts?.[id]?.saved?.conclusion === 'string' && state.drafts[id].saved.conclusion.trim().length > 0;
  const coreCount = () => coreStations.filter(hasSaved).length;
  const digitalCount = () => stationOrder.filter(id=>typeof state.drafts?.[id]?.informatics?.summary==='string' && state.drafts[id].informatics.summary.trim()).length;
  const restored = () => coreCount() === coreStations.length;
  function syncHero() {
    getHeroScene()?.setStoryState({signalRestored:restored()});
  }
  function closeOtherDialogs(except) {
    for (const dialog of document.querySelectorAll('dialog[open]')) {
      if (dialog !== except) dialog.close();
    }
  }
  function showDialog(dialog) {
    try { pauseLab(); } catch (_) {}
    closeOtherDialogs(dialog);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  const contact = createContact({
    dialog:introDialog,state,persist,hasSaved,showDialog,playCue,syncSoundButtons,
    finish(replay){
      syncHero();
      getHeroScene()?.greet();
      try { onMission?.(replay); } catch (_) { announce('Выберите задание в экспедиции.'); }
    }
  });
  const startIntro = contact.open;

  const chapterId = id => String(id).padStart(2,'0');
  function diaryEntries() {
    return [
      {id:'00',name:'Почему я вернулся',open:true,label:'Пролог'},
      ...stationOrder.map(id=>({id:chapterId(id),name:stationLore[id].location,open:hasSaved(id),label:id===5?'Дополнительная запись':'Полевая запись'})),
      {id:'✓',name:'Атлас восстановлен',open:restored(),label:'Эпилог'}
    ];
  }
  function diaryDetail(entry) {
    let paragraph, appendix = '';
    if (entry.id === '00') {
      paragraph='Когда школьная команда подключилась к Земле 2.0, мы запустили мяч. После обновления пропали числа в атласе и сломались мои программы. Я позвал ребят на помощь. Вместе мы проверим догадки и соберём новый атлас!';
      appendix=`<p>Сохраните вывод в атласе, и я открою запись об этой станции. Для эпилога нужны выводы со всех семи основных станций. Игры я отмечаю отдельно.</p>
        <button type="button" class="lore-secondary" data-lore-action="intro">${story.introSeen?'Повторить знакомство':'Познакомиться с ЛУМОЙ'} →</button>`;
    } else if (entry.id === '✓') {
      paragraph='Семь страниц на месте! По вашим записям другая команда сможет повторить опыты и проверить выводы.';
      appendix=`<button type="button" class="lore-primary" data-open="finale">К финалу экспедиции <span aria-hidden="true">→</span></button>
        <p>${hasSaved(5)?'Мы вернули и дополнительную страницу о растворении сахара.':'На привале осталась дополнительная страница о растворении сахара. К ней можно вернуться позже.'}</p>`;
    } else {
      const n = Number(entry.id);
      paragraph=stationLore[n].recovered;
      appendix=`<details class="lore-conclusion">
          <summary>Вывод команды</summary>
          <p>${esc(state.drafts[n].saved.conclusion)}</p>
        </details>
        <button type="button" class="lore-secondary" data-open="atlas">К атласу →</button>`;
    }
    return `<article class="lore-diary-detail">
      <div class="lore-entry-byline">${portrait(true,entry.id==='00'?'thinking':'happy')}<span class="lore-eyebrow">${esc(entry.label)}${Number(entry.id)?' · '+entry.id:''}</span></div>
      <h3>${esc(entry.name)}</h3>
      <p>${esc(paragraph)}</p>
      ${appendix}
    </article>`;
  }
  function entryButton(entry) {
    const lockReason=entry.id==='✓'?'После семи основных выводов':'После сохранения вывода';
    const name=entry.id+' '+entry.name+(entry.id==='✓'?' · Эпилог':'');
    const label=name+(entry.open?'':'. '+lockReason);
    return `<button type="button" data-lore-entry="${esc(entry.id)}" class="lore-entry-button" ${entry.open?'':'disabled'}
      aria-pressed="${entry.id===diaryEntry}" aria-label="${esc(label)}" title="${esc(label)}" aria-controls="${uid}-entry">
        <span class="lore-entry-number">${esc(entry.id)}</span>
        <span class="lore-entry-name">${esc(entry.name)}</span>
        ${entry.open?'':`<svg class="lore-lock" aria-hidden="true" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.5" fill="none">
          <rect x="3" y="7" width="10" height="8" rx="2"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/>
        </svg>`}
    </button>`;
  }
  function renderDiary() {
    const entries=diaryEntries();
    const selected=entries.find(entry=>entry.id===diaryEntry&&entry.open)||entries[0];
    diaryEntry=selected.id;
    diaryDialog.innerHTML=`
      <div class="lore-dialog-top">
        <h2 id="${uid}-diary-title" tabindex="-1">Дневник ЛУМЫ</h2>
        <button type="button" class="lore-close" data-lore-internal="close-diary" aria-label="Закрыть дневник">×</button>
      </div>
      <div class="lore-tally">
        <span>Основные страницы <b>${coreCount()} из ${coreStations.length}</b></span>
        <span>Игры <b>${digitalCount()} из ${stationOrder.length}</b></span>
        <span>№ 05 · ${hasSaved(5)?'привал открыт':'дополнительная'}</span>
      </div>
      <div class="lore-diary-layout">
        <nav class="lore-entry-list" aria-label="Записи дневника">${entries.map(entryButton).join('')}</nav>
        <div id="${uid}-entry" class="lore-entry-content" aria-live="polite">${diaryDetail(selected)}</div>
      </div>`;
  }
  function selectEntry(button) {
    const entry=diaryEntries().find(item=>item.open&&item.id===button.dataset.loreEntry);
    if(!entry||entry.id===diaryEntry)return;
    diaryEntry=entry.id;
    // Keep the chapter buttons in place for keyboard users and announce only the new entry.
    $('.lore-entry-button[aria-pressed="true"]',diaryDialog)?.setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    $('.lore-entry-content',diaryDialog).innerHTML=diaryDetail(entry);
  }
  // Release the native dialog before the app opens the atlas or finale.
  diaryDialog.addEventListener('click',event=>{
    if(event.target.closest('button[data-open]'))diaryDialog.close();
  });
  function openDiary(id) {
    if(disposed)return;
    diaryEntry=Number(id)&&hasSaved(Number(id))?chapterId(Number(id)):restored()?'✓':'00';
    renderDiary();showDialog(diaryDialog);
    $(`#${uid}-diary-title`,diaryDialog)?.focus({preventScroll:true});
  }
  function effectiveSound(){return Boolean(story.sound&&context&&context.state==='running');}
  function stopSounds(){
    for(const oscillator of playing){try{oscillator.stop();}catch(_){}try{oscillator.disconnect();}catch(_){}}
    playing.clear();
  }
  async function toggleSound(){
    if(disposed||soundBusy)return;
    soundBusy=true;
    try{
      if(effectiveSound()){
        story.sound=false;stopSounds();await context.suspend();persist();
      }else{
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)throw new Error('Web Audio unavailable');
        if(!context||context.state==='closed')context=new Audio();
        await context.resume();
        if(context.state!=='running')throw new Error('Audio blocked');
        story.sound=true;persist();playCue('startup');
      }
    }catch(_){story.sound=false;stopSounds();persist();announce('Звук недоступен. Экспедиция продолжится без звуковых сигналов.');}
    finally{soundBusy=false;syncSoundButtons();}
  }
  function playCue(name){
    if(disposed||!effectiveSound())return false;
    const notes={seek:[293.66],tune:[392],near:[493.88],incoming:[329.63,246.94],reply:[523.25,659.25],startup:[392,523.25,659.25],decoded:[659.25,783.99],checkpoint:[523.25,659.25],signal:[392,523.25,659.25,783.99]}[name];
    if(!notes)return false;
    try{
      const now=context.currentTime;
      notes.forEach((frequency,index)=>{
        const oscillator=context.createOscillator(),gain=context.createGain(),start=now+index*.13;
        oscillator.type='sine';oscillator.frequency.value=frequency;
        gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.022,start+.015);gain.gain.exponentialRampToValueAtTime(.0001,start+.16);
        oscillator.connect(gain);gain.connect(context.destination);oscillator.start(start);oscillator.stop(start+.18);playing.add(oscillator);
        oscillator.onended=()=>{playing.delete(oscillator);oscillator.disconnect();gain.disconnect();};
      });return true;
    }catch(_){story.sound=false;persist();syncSoundButtons();return false;}
  }
  function syncSoundButtons(){
    const enabled=effectiveSound();
    for(const button of document.querySelectorAll('[data-lore-action="sound"]')){
      button.setAttribute('aria-pressed',String(enabled));
      const label=$('[data-lore-sound-label]',button)||button;
      label.textContent=enabled?'Звук: вкл.':'Включить звук';
      button.title=enabled?'Выключить звуки экспедиции':'Включить тихие звуковые сигналы';
    }
  }
  function sync(){
    if(disposed)return;
    syncHero();syncSoundButtons();
    if(diaryDialog.open)renderDiary();
  }
  function clickHandler(event){
    const target=event.target.closest('[data-lore-action],[data-lore-internal],[data-lore-entry]');
    if(!target)return;
    if(target.hasAttribute('data-lore-entry')){
      selectEntry(target);
      return;
    }
    const action=target.dataset.loreAction;
    if(action==='intro'){event.preventDefault();startIntro({replay:target.hasAttribute("data-replay") || story.introSeen});}
    else if(action==='diary'){event.preventDefault();openDiary(target.dataset.loreStation);}
    else if(action==='sound'){event.preventDefault();toggleSound();}
    const internal=target.dataset.loreInternal;
    if(internal==='close-diary')diaryDialog.close();
  }
  async function visibilityHandler(){
    if(!context||disposed)return;
    try{
      if(document.hidden){stopSounds();await context.suspend();}
      else if(story.sound)await context.resume();
    }catch(_){}
    syncSoundButtons();
  }
  document.addEventListener('click',clickHandler);
  document.addEventListener('visibilitychange',visibilityHandler);
  introDialog.addEventListener('close',syncHero);
  function dispose(){
    if(disposed)return;disposed=true;
    document.removeEventListener('click',clickHandler);document.removeEventListener('visibilitychange',visibilityHandler);
    contact.dispose();introDialog.removeEventListener('close',syncHero);
    if(introDialog.open)introDialog.close();if(diaryDialog.open)diaryDialog.close();
    introDialog.remove();diaryDialog.remove();stopSounds();
    if(context&&context.state!=='closed')context.close().catch(()=>{});
  }
  sync();
  return {startIntro,openDiary,sync,playCue,dispose};
}
