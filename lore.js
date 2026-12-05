/** Story layer for Zov Zemli. Native dialogs, local journal and opt-in audio. */
import { stationLore, stationOrder, coreStations } from "./station-lore.js?v=dual-mission-1";
import { facePaths } from './luma-face.js?v=luma-1';
export function portrait(awake = true, expression = 'curious') {
    return `<svg data-luma-mood="${awake?expression:'sleepy'}" class="lore-portrait ${awake?'is-awake':'is-asleep'}" viewBox="0 0 240 205" aria-hidden="true">
      <path class="lore-portrait-wire" d="M125 40V19m-33 31-3-11m76 99 16 12v18"/>
      <circle class="lore-antenna" cx="125" cy="15" r="6"/>
      <rect class="lore-portrait-shell" x="48" y="40" width="145" height="114" rx="28" transform="rotate(-3 120 100)"/>
      <rect class="lore-portrait-ear" x="35" y="78" width="17" height="40" rx="8"/>
      <rect class="lore-portrait-ear" x="190" y="72" width="17" height="40" rx="8"/>
      <rect class="lore-portrait-screen" x="63" y="57" width="115" height="77" rx="18" transform="rotate(-3 120 95)"/>
      <svg x="66" y="58" width="109" height="76" viewBox="0 14 100 62" preserveAspectRatio="none">${facePaths(awake?expression:'sleepy')}</svg>
      <path class="lore-portrait-wire" d="M99 154v12m45-13v12"/>
      <rect class="lore-portrait-body" x="79" y="165" width="84" height="28" rx="11"/>
      <circle class="lore-portrait-badge" cx="121" cy="179" r="7"/>
      <path class="lore-portrait-pencil" d="M31 157l23-7 16 30-23 7z"/>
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
    try { save?.(); }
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
  function renderIntro({ focus = true } = {}) {
    if (disposed) return;
    const titles = ['Полевой терминал. Канал 01.', 'Сигнал?.. Вы меня видите?', 'Экспедиция ещё не закончена.', 'Как мне звать вашу команду?', 'Хорошо, что теперь я не один.'];
    let content = '';
    if (introIndex === 0) {
      content = `<p class="lore-terminal-line"><span aria-hidden="true">●</span> ПОЛУЧЕН ПАКЕТ · ${decoderCipher}</p><p>Терминал поймал сигнал. При отправке каждую букву сдвинули на <strong>3 позиции вперёд</strong> по русскому алфавиту без «Ё». Выберите обратный сдвиг, чтобы прочитать команду.</p><label class="lore-field" for="${uid}-decode">Сдвиг при чтении<select id="${uid}-decode" aria-describedby="${uid}-decode-help">${[-4,-3,-2,-1,0,1,2,3,4].map(n=>`<option value="${n}" ${n===decoderShift?'selected':''}>${n>0?'+'+n:n<0?'−'+Math.abs(n):'0 · без сдвига'}</option>`).join('')}</select></label><p class="lore-small" id="${uid}-decode-help">После конца алфавита счёт продолжается с начала, и наоборот.</p><p>Декодер: <output id="${uid}-decoded" for="${uid}-decode" aria-live="polite">${shiftSignal(decoderCipher,decoderShift)}</output></p><p id="${uid}-decode-status" class="lore-small" role="status"></p>`;
    } else if (introIndex === 1) {
      content = '<p class="lore-voice">«Подождите. Вы меня видите? Я ЛУМА — исследовательский робот. Кажется, связь наконец появилась».</p><p>«После сбоя карта сохранилась, но из атласа пропали протоколы опытов. Остались вопросы и отдельные догадки. По ним нельзя понять, какие решения были проверены».</p>';
    } else if (introIndex === 2) {
      content = '<p>«У каждой станции есть своя задача для экспедиции. На каждой станции есть физический опыт и цифровая миссия: собрать, обработать или проверить данные».</p><p>«Восстановим семь основных страниц атласа. Можно начать с любой. На привале есть ещё один опыт, если захотите проверить себя».</p>';
    } else if (introIndex === 3) {
      content = `<p>«Мне понадобится команда, которая умеет задавать вопросы, пробовать и договариваться. Как записать вас в журнал?»</p><label class="lore-field" for="${uid}-team">Название команды <span>· можно придумать позже</span><input id="${uid}-team" name="team" maxlength="50" autocomplete="off" value="${esc(draftTeam)}" placeholder="Например, Искатели сигналов"></label><p class="lore-small">Придумайте общее название без фамилий и других личных данных. Оно сохранится только в этом браузере.</p>`;
    } else {
      content = `<p class="lore-registration"><span class="lore-led" aria-hidden="true"></span> Команда «${esc(short(state.team,50) || 'Исследователи')}» зарегистрирована.</p><p class="lore-voice">«Выберите любую станцию. Когда сохраните вывод в атласе, я запишу в дневнике, что эта работа дала экспедиции».</p><div class="lore-plan"><span>Сделать прогноз</span><span aria-hidden="true">→</span><span>Проверить в опыте</span><span aria-hidden="true">→</span><span>Сохранить открытие</span></div>`;
    }
    const label = introIndex === 0 ? 'Установить связь →' : introIndex === 4 ? 'К заданиям →' : 'Продолжить →';
    introDialog.innerHTML = `<div class="lore-dialog-top"><span class="lore-eyebrow">${introReplay?'Повтор знакомства':'Первый контакт'} / ${String(introIndex+1).padStart(2,'0')} из 05</span><button type="button" class="lore-close" data-lore-internal="close-intro" aria-label="Закрыть знакомство">×</button></div>
      <form id="${uid}-intro-form" class="lore-intro-form"><div class="lore-intro-grid"><div class="lore-terminal ${introIndex===0?'is-offline':''}"><div class="lore-terminal-status"><span class="lore-led" aria-hidden="true"></span>${introIndex===0?'ОЖИДАНИЕ СВЯЗИ':'ЛУМА · НА СВЯЗИ'}</div>${portrait(introIndex>0,introMoods[introIndex])}<span class="lore-terminal-id">LUMA / FIELD UNIT 01</span></div><div class="lore-intro-copy"><h2 id="${uid}-intro-title" tabindex="-1">${titles[introIndex]}</h2>${content}</div></div>
      <div class="lore-progress" aria-label="Шаг знакомства ${introIndex+1} из 5">${titles.map((_,i)=>`<span class="${i===introIndex?'is-current':i<introIndex?'is-done':''}"></span>`).join('')}</div>
      <div class="lore-actions"><button type="button" class="lore-text-button" data-lore-internal="skip">${introReplay?'К заданиям без повтора':'Пропустить знакомство'}</button><div>${introIndex>0?'<button type="button" class="lore-secondary" data-lore-internal="back">← Назад</button>':''}<button type="submit" class="lore-primary">${label}</button></div></div></form>`;
    $(`#${uid}-intro-form`,introDialog).addEventListener('submit',event => {event.preventDefault();nextIntro();});
    $(`#${uid}-decode`,introDialog)?.addEventListener('change',event=>{
      decoderShift=Number(event.target.value);
      $(`#${uid}-decoded`,introDialog).textContent=shiftSignal(decoderCipher,decoderShift);
      $(`#${uid}-decode-status`,introDialog).textContent='';
    });
    $(`#${uid}-team`,introDialog)?.addEventListener('input',event => {draftTeam=event.target.value.slice(0,50);});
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
      $(`#${uid}-decode-status`,introDialog).textContent='Код пока не принят. Если буквы сдвинули вперёд, при чтении надо сделать шаг назад.';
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
    let paragraph;
    let appendix='';
    if(entry.id==='00'){
      paragraph='После сбоя из атласа пропали протоколы. Станции не должны ждать друг друга: проверяйте любую задачу в удобном порядке. С каждым выводом по физическому опыту в атласе я смогу восстановить одну запись дневника. За цифровыми миссиями я слежу отдельно.';
      if(!story.introSeen)appendix='<button type="button" class="lore-secondary" data-lore-action="intro">Познакомиться с ЛУМОЙ →</button>';
    }else if(entry.id==='✓'){
      paragraph='Семь основных страниц готовы. В экспедиционном атласе остались не только решения, но и условия опытов, прогнозы и данные. Следующая команда сможет начать с наших записей и перепроверить выводы.';
      appendix='<p class="lore-small">'+(hasSaved(5)?'Дополнительную страницу о растворении сахара команда тоже восстановила.':'Дополнительная станция на привале остаётся доступной.')+'</p>';
    }else{
      const n=Number(entry.id);
      paragraph=stationLore[n].recovered;
      appendix='<p class="lore-small">Ваш вывод хранится на соответствующей странице атласа.</p>';
    }
    return `<article class="lore-diary-detail"><span class="lore-eyebrow">${esc(entry.label)}</span><h3>${esc(entry.name)}</h3><p>${esc(paragraph)}</p>${appendix}<p class="lore-signature">ЛУМА, исследовательская единица 01</p></article>`;
  }
  function renderDiary() {
    const entries=diaryEntries();
    const selected=entries.find(entry=>entry.id===diaryEntry&&entry.open)||entries[0];
    diaryEntry=selected.id;
    const tally=`Восстановлено основных страниц: ${coreCount()} из ${coreStations.length}. ${hasSaved(5)?'Запись с привала тоже открыта.':'Привал — дополнительная станция.'} Цифровые миссии: ${digitalCount()} из ${stationOrder.length}.`;
    diaryDialog.innerHTML=`<div class="lore-dialog-top"><span class="lore-eyebrow">Экспедиционный журнал</span><button type="button" class="lore-close" data-lore-internal="close-diary" aria-label="Закрыть дневник">×</button></div><h2 id="${uid}-diary-title" class="lore-diary-title" tabindex="-1">Дневник ЛУМЫ</h2><p class="lore-diary-intro">${tally}</p><div class="lore-diary-layout"><nav class="lore-entry-list" aria-label="Записи дневника">${entries.map(entry=>`<button type="button" data-lore-entry="${esc(entry.id)}" class="lore-entry-button ${entry.id===diaryEntry?'is-selected':''}" ${entry.open?'':'disabled'} aria-pressed="${entry.id===diaryEntry}"><span class="lore-entry-number">${esc(entry.id)}</span><span><strong>${esc(entry.name)}</strong><small>${entry.open?'Открыть запись':entry.id==='✓'?'После семи основных страниц':'После сохранения вывода'}</small></span><span class="lore-entry-state" aria-hidden="true">${entry.open?'↗':'—'}</span></button>`).join('')}</nav><div class="lore-entry-content" aria-live="polite">${diaryDetail(selected)}</div></div><div class="lore-diary-footer"><button type="button" class="lore-text-button" data-lore-action="intro">Повторить знакомство</button><p>Записи сохраняются в этом браузере.</p></div>`;
  }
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
      if(target.disabled)return;diaryEntry=target.dataset.loreEntry;renderDiary();
      const selected=$(`[data-lore-entry="${diaryEntry}"]`,diaryDialog);selected?.focus();return;
    }
    const action=target.dataset.loreAction;
    if(action==='intro'){event.preventDefault();startIntro({replay:true});}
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
