/** Story layer for Zov Zemli. Native dialogs, local journal and opt-in audio. */
import { stationLore, stationOrder, coreStations } from "./station-lore.js?v=dual-mission-1";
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
const introMoods=['sleepy','surprised','thinking','curious','happy'];

const decoderAlphabet = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const decoderWord = 'КАРТА';
const decoderKey = 3;
export function shiftSignal(text, shift) {
  return Array.from(text.toUpperCase(), letter => {
    const index = decoderAlphabet.indexOf(letter);
    if (index < 0) return letter;
    const length = decoderAlphabet.length;
    return decoderAlphabet[((index + shift) % length + length) % length];
  }).join('');
}
const decoderCipher = shiftSignal(decoderWord, decoderKey);

export function createLore({ state, save, onMission, getHeroScene = () => null, pauseLab = () => {}, announce = () => {} }) {
  if (!state || typeof state !== 'object') throw new TypeError('createLore needs a state object');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const short = (value, limit = 600) => typeof value === 'string' ? value.slice(0, limit) : '';
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  const story = record(state.story) ? state.story : {};
  state.story = story;
  story.introSeen = story.introSeen === true;
  story.sound = story.sound === true;
  let disposed = false;
  let introIndex = 0;
  let decoderShift = 0;
  let hasStartedIntro = false;
  let introReplay = false;
  let draftTeam = short(state.team, 50);
  let diaryEntry = '00';
  let context;
  let soundBusy = false;
  const playing = new Set();
  const uid = 'luma-lore';
  const $ = (selector, root = document) => root.querySelector(selector);
  const introDialog = document.createElement('dialog');
  introDialog.id = `${uid}-intro`;
  introDialog.className = 'lore-dialog lore-intro';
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
  function focusIntroTitle() {
    $(`#${uid}-intro-title`, introDialog)?.focus({preventScroll:true});
  }
  const titles = [
    'Расшифруйте сигнал',
    'Слышите меня?',
    'Как вернуть страницы?',
    'Как вас записать?',
    'К полёту готовы!'
  ];
  function introContent() {
    switch (introIndex) {
      case 0:
        return `<p>При отправке каждую букву сдвинули на <strong>3 шага вперёд</strong> по алфавиту без «Ё». Выберите сдвиг, который вернёт буквы на место.</p>
          <div class="lore-decoder">
            <div>Сигнал <b>${decoderCipher}</b></div>
            <label for="${uid}-decode">Сдвиг
              <select id="${uid}-decode" aria-describedby="${uid}-decode-help ${uid}-decode-status">
                ${[-4,-3,-2,-1,0,1,2,3,4].map(n => `<option value="${n}" ${n===decoderShift?'selected':''}>${n>0?'+'+n:n<0?'−'+Math.abs(n):'0'}</option>`).join('')}
              </select>
            </label>
            <div>Результат <output id="${uid}-decoded" for="${uid}-decode" aria-label="Результат" aria-live="polite">${shiftSignal(decoderCipher,decoderShift)}</output></div>
          </div>
          <p class="lore-small" id="${uid}-decode-help">Сдвиг на −1 заменяет «Б» на «А», а «А» на «Я».</p>
          <p id="${uid}-decode-status" class="lore-warning" role="status"></p>`;
      case 1:
        return `<p>Это ЛУМА, робот-исследователь! Вы прочитали слово «КАРТА» и восстановили связь с Землёй.</p>
          <p>После сбоя карта уцелела, а записи опытов пропали. У меня остались одни догадки. Поможете их проверить и собрать атлас заново?</p>`;
      case 2:
        return `<p>На карте семь основных станций и одна дополнительная. Начните с любой.</p>
          <ol class="lore-steps">
            <li><strong>Опыт.</strong> Сделайте прогноз и запустите модель. Измените одно условие и повторите опыт.</li>
            <li><strong>Журнал.</strong> Сравните результаты, обсудите их и сохраните вывод в атлас.</li>
            <li><strong>Игра.</strong> Решите задачу по информатике вместе со мной.</li>
          </ol>`;
      case 3:
        return `<p>Договоритесь, кто предложит прогноз, кто проведёт опыт, кто сравнит данные и кто объяснит общий вывод. На следующей станции поменяйтесь ролями.</p>
          <label class="lore-field" for="${uid}-team">Название команды <span>· по желанию</span>
            <input id="${uid}-team" name="team" maxlength="50" autocomplete="off" value="${esc(draftTeam)}" placeholder="Например, Искатели сигналов" aria-describedby="${uid}-team-help">
          </label>
          <p class="lore-small" id="${uid}-team-help">Не указывайте имён, фамилий и других личных данных. Название сохранится в этом браузере.</p>`;
      default:
        return `<p>Команда «${esc(short(state.team,50) || 'Исследователи')}», откройте карту и выберите станцию. Советую начать с № 01. Проверим, как далеко полетит мяч!</p>
          <p>Когда вы сохраните вывод в атласе, я расскажу в дневнике, как он помог экспедиции.</p>`;
    }
  }
  function renderIntro({ focus = true } = {}) {
    if (disposed) return;
    const label = introIndex === 0 ? 'Установить связь' : introIndex === 4 ? 'К карте' : 'Продолжить';
    introDialog.innerHTML = `
      <div class="lore-dialog-top">
        <span class="lore-eyebrow">${introReplay?'Повтор знакомства':'Первый контакт'} · ${introIndex+1} из ${titles.length}</span>
        <div class="lore-progress" aria-hidden="true">${titles.map((_,i)=>`<span class="${i===introIndex?'is-current':i<introIndex?'is-done':''}"></span>`).join('')}</div>
        <button type="button" class="lore-close" data-lore-internal="close-intro" aria-label="Закрыть знакомство">×</button>
      </div>
      <form id="${uid}-intro-form">
        <div class="lore-intro-grid">
          <div class="lore-terminal ${introIndex===0?'is-offline':''}">
            <span class="lore-terminal-status">${introIndex===0?'Ожидание связи':'ЛУМА · на связи'}</span>
            ${portrait(introIndex>0,introMoods[introIndex])}
          </div>
          <div class="lore-intro-copy">
            <h2 id="${uid}-intro-title" tabindex="-1">${titles[introIndex]}</h2>
            ${introContent()}
          </div>
        </div>
        <div class="lore-actions">
          <div>
            ${introIndex>0?'<button type="button" class="lore-secondary" data-lore-internal="back">Назад</button>':''}
            <button type="submit" class="lore-primary">${label} <span aria-hidden="true">→</span></button>
          </div>
          ${introIndex<4?`<button type="button" class="lore-text-button" data-lore-internal="skip">${introReplay?'К карте без повтора':'Пропустить знакомство'}</button>`:''}
        </div>
      </form>`;
    $(`#${uid}-intro-form`,introDialog).addEventListener('submit',event => {event.preventDefault();nextIntro();});
    $(`#${uid}-decode`,introDialog)?.addEventListener('change',event=>{
      decoderShift=Number(event.target.value);
      $(`#${uid}-decoded`,introDialog).textContent=shiftSignal(decoderCipher,decoderShift);
      $(`#${uid}-decode-status`,introDialog).textContent='';
    });
    $(`#${uid}-team`,introDialog)?.addEventListener('input',event => {draftTeam=event.target.value.slice(0,50);});
    introDialog.scrollTop=0;
    if (focus) focusIntroTitle();
  }
  function captureTeam() {
    const input = $(`#${uid}-team`,introDialog);
    if (input && introDialog.open) {
      draftTeam = input.value.slice(0,50);
      state.team = draftTeam.trim();
      persist();
    }
  }
  function nextIntro() {
    if(introIndex===0 && shiftSignal(decoderCipher,decoderShift)!==decoderWord){
      $(`#${uid}-decode-status`,introDialog).textContent='Пока не получилось. От «Н» отсчитайте три буквы назад. Какая будет первой?';
      $(`#${uid}-decode`,introDialog)?.focus();
      return;
    }
    captureTeam();
    if (introIndex === 4) { finishIntro(); return; }
    introIndex += 1;
    if (introIndex===1) playCue('startup');
    renderIntro();
  }
  function finishIntro() {
    captureTeam(); story.introSeen = true; persist();
    introDialog.close(); syncHero();
    getHeroScene()?.greet();
    try { onMission?.(); } catch (_) { announce('Выберите задание в экспедиции.'); }
  }
  function startIntro({replay=false}={}) {
    if (disposed) return;
    if (replay || story.introSeen || !hasStartedIntro) {introIndex=0;decoderShift=0;}
    hasStartedIntro=true; introReplay=Boolean(replay || story.introSeen);
    draftTeam=short(state.team,50);
    renderIntro({focus:false});showDialog(introDialog);focusIntroTitle();syncHero();
  }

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
      paragraph='На орбите я поймал сигнал с Земли. После сбоя в полевом атласе уцелели догадки, а записи опытов исчезли. Я вернулся за вами. Поможете проверить догадки?';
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
    captureTeam();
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
    const notes={startup:[392,523.25,659.25],decoded:[659.25,783.99],checkpoint:[523.25,659.25],signal:[392,523.25,659.25,783.99]}[name];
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
    if(action==='intro'){event.preventDefault();startIntro({replay:story.introSeen});}
    else if(action==='diary'){event.preventDefault();openDiary(target.dataset.loreStation);}
    else if(action==='sound'){event.preventDefault();toggleSound();}
    const internal=target.dataset.loreInternal;
    if(internal==='close-intro'){captureTeam();introDialog.close();}
    else if(internal==='close-diary')diaryDialog.close();
    else if(internal==='skip')finishIntro();
    else if(internal==='back'){captureTeam();introIndex=Math.max(0,introIndex-1);renderIntro();syncHero();}
  }
  async function visibilityHandler(){
    if(!context||disposed)return;
    try{
      if(document.hidden){stopSounds();await context.suspend();}
      else if(story.sound)await context.resume();
    }catch(_){}
    syncSoundButtons();
  }
  function introCancel(){captureTeam();}
  document.addEventListener('click',clickHandler);
  document.addEventListener('visibilitychange',visibilityHandler);
  introDialog.addEventListener('cancel',introCancel);
  introDialog.addEventListener('close',syncHero);
  function dispose(){
    if(disposed)return;disposed=true;
    document.removeEventListener('click',clickHandler);document.removeEventListener('visibilitychange',visibilityHandler);
    introDialog.removeEventListener('cancel',introCancel);introDialog.removeEventListener('close',syncHero);
    if(introDialog.open)introDialog.close();if(diaryDialog.open)diaryDialog.close();
    introDialog.remove();diaryDialog.remove();stopSounds();
    if(context&&context.state!=='closed')context.close().catch(()=>{});
  }
  sync();
  return {startIntro,openDiary,sync,playCue,dispose};
}
