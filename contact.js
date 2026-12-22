import { coreStations, stationOrder } from './station-lore.js?v=dual-mission-1';
import { glyph, stationNames } from './orbit-ui.js?v=orbit-1';

const decoderAlphabet = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const decoderWord = 'КАРТА';
const decoderKey = 3;
export function shiftSignal(text, shift) {
  return Array.from(text.toUpperCase(), (letter) => {
    const index = decoderAlphabet.indexOf(letter);
    if (index < 0) return letter;
    const length = decoderAlphabet.length;
    return decoderAlphabet[(((index + shift) % length) + length) % length];
  }).join('');
}
const decoderCipher = shiftSignal(decoderWord, decoderKey);

const chapters = ['signal', 'link', 'archive', 'crew', 'map'];
const paths = {
  back: 'M20 12H4m7-7-7 7 7 7',
  forward: 'M4 12h16m-7-7 7 7-7 7',
  close: 'M6 6l12 12M18 6 6 18',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4l12 8-12 8z',
  lamp: 'M9 18h6M10 21h4M9 15c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7z',
  crew: 'M12 20v-1a5 5 0 0 0-10 0v1M7 11a3 3 0 1 1 0-6 3 3 0 1 1 0 6M16 6a3 3 0 1 1 0 6m0 3q6 0 6 5',
  pen: 'M4 15 16 3l5 5L9 20l-6 1zM13 6l5 5',
  reset: 'M4 10a8 8 0 1 1 1.5 7M4 4v6h6',
  send: 'M3 11 21 3l-8 18-2-8-8-2zM11 13l10-10',
};
const icon = (id) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
const action = (id, text) =>
  `<button type="button" class="button-primary contact-primary" data-contact="${id}">${text}${icon(id === 'answer' ? 'send' : 'forward')}</button>`;
const choice = (id, text) =>
  `<button type="button" class="contact-choice" data-choice="${id}">${text}${icon('forward')}</button>`;
const num = (id) => String(id).padStart(2, '0');
const signed = (n) => (n < 0 ? '−' + Math.abs(n) : n > 0 ? '+' + n : '0');

function shell() {
  // A fixed sky avoids another full-screen render loop while the link is open.
  let seed = 3331;
  const random = () => (seed = Math.imul(48271, seed) >>> 0) / 4294967296;
  const stars = Array.from(
    { length: 380 },
    () =>
      `<circle cx="${Math.floor(random() * 1200)}" cy="${Math.floor(random() * 650)}" r="${random() > 0.93 ? 1.35 : 0.72}" opacity="${(0.18 + 0.78 * random()).toFixed(2)}"/>`,
  ).join('');
  const voice = Array.from({ length: 57 }, (_, i) => {
    const h = 2 + Math.round((1 - Math.abs(i - 28) / 29) * random() * 34);
    return `<i style="height:${h}px;animation-delay:-${(i % 9) * 0.12}s"></i>`;
  }).join('');
  return `<div class="contact-frame">
    <div class="contact-view" aria-hidden="true">
      <svg class="contact-stars" viewBox="0 0 1200 650" preserveAspectRatio="xMidYMid slice" fill="#dcf2ff">${stars}</svg>
    </div>
    <header class="contact-top">
      <div class="contact-insignia"><img src="assets/signal.svg" width="40" height="36" alt="">Зов Земли<span>Пролог</span></div>
      <div class="contact-tools">
        <button type="button" class="circle-btn" data-contact="pause" aria-pressed="false" aria-label="Приостановить движение">${icon('pause')}</button>
        <button type="button" class="circle-btn sound-toggle" data-lore-action="sound" aria-pressed="false">
          <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#speaker"/><path class="muted" d="m16 10 5 5m0-5-5 5"/><path class="sound" d="M16 8q3 4 0 8m3-11q6 7 0 14"/></svg><span class="sr-only" data-lore-sound-label>Включить звук</span>
        </button>
        <button type="button" class="circle-btn" data-contact="close" aria-label="Закрыть знакомство" title="Закрыть знакомство">${icon('close')}</button>
      </div>
    </header>
    <div class="contact-body">
      <div class="contact-art" aria-hidden="true">
        <div class="contact-robot"><img src="assets/luma-orbit.png" alt=""></div>
        <div class="contact-overlay"></div>
        <div class="contact-reception"><div class="contact-wave">${voice}</div><span></span></div>
      </div>
      <div class="contact-copy"></div>
    </div>
    <footer class="contact-bottom">
      <button type="button" class="contact-text" data-contact="back">${icon('back')} Назад</button>
      <div class="contact-ticks" aria-hidden="true">${chapters.map(() => '<i></i>').join('')}</div>
      <button type="button" class="contact-text" data-contact="skip">Пропустить знакомство ${icon('forward')}</button>
    </footer>
  </div>`;
}

function decoder() {
  return `<div class="contact-decoder">
    <output id="luma-lore-decoded" aria-label="Расшифровка">${Array.from(decoderCipher, () => '<span></span>').join('')}</output>
    <div class="contact-tuner" role="group" aria-label="Сдвиг всех букв по алфавиту без Ё" aria-describedby="luma-lore-decode-status">
      <button type="button" data-shift="-1" aria-label="Сдвинуть буквы на шаг назад">${icon('back')}</button>
      <div class="contact-rail" aria-hidden="true">${Array.from({ length: 9 }, () => '<i></i>').join('')}</div>
      <button type="button" data-shift="1" aria-label="Сдвинуть буквы на шаг вперёд">${icon('forward')}</button>
    </div>
    <div class="contact-strip">
      <span id="luma-lore-decode-status" role="status"></span>
      <button type="button" class="contact-text" data-contact="reset" hidden>${icon('reset')} Сброс</button>
      <button type="button" class="contact-text" aria-expanded="false" aria-controls="contact-clue" data-contact="hint">${icon('lamp')} Подсказка</button>
    </div>
    <div id="contact-clue" hidden>
      <p>При отправке буквы сдвинули на три шага вперёд по алфавиту без «Ё». Начни с нуля и сделай три шага назад.</p>
      <button type="button" class="contact-text" data-contact="auto">Настроить автоматически ${icon('forward')}</button>
    </div>
    ${action('answer', 'Ответить ЛУМЕ')}
  </div>`;
}

function flightRecord() {
  // Recovered note, intentionally no result or trajectory scale before the experiment.
  return `<div class="contact-record">
    <div><span>${glyph(1)} Станция 01</span><b>Данные утрачены</b></div>
    <svg viewBox="0 0 360 102" fill="none" stroke="currentColor" stroke-width="1.8">
      <path opacity=".3" d="M12 89h336M24 20v74m38-6v6m38-6v6m38-6v6m38-6v6m38-6v6m38-6v6m38-6v6m38-6v6"/>
      <path opacity=".55" d="M24 89 82 31M24 89l83-39M64 89a40 40 0 0 0-11.7-28.3"/>
      <path class="contact-trace" d="M24 89Q128 -28 240 47" stroke-dasharray="5 5"/>
      <circle cx="24" cy="89" r="5" fill="currentColor"/>
      <circle cx="128" cy="29" r="7" stroke="#ffe4b3" fill="#f39e38"/>
      <text x="258" y="54" fill="#ffe4b3" stroke="none" font-size="25">? м</text>
    </svg></div>`;
}

function fragments(hasSaved, next) {
  const coords = [
    [25, 80],
    [78, 40],
    [150, 52],
    [205, 22],
    [265, 49],
    [337, 43],
    [302, 100],
    [215, 112],
  ];
  const points = coords.map(([x, y]) => x + ',' + y).join(' ');
  return `<svg class="contact-projection" viewBox="0 0 360 145">
    <polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4"/>
    ${stationOrder
      .map((id, i) => {
        const [x, y] = coords[i];
        return `<g transform="translate(${x},${y})" style="animation-delay:${i * 0.055}s" class="${id === next ? 'requested' : hasSaved(id) ? 'repaired' : ''}">
        <circle r="17" stroke="currentColor" stroke-width="1.4" fill="#081931"/>
        <text text-anchor="middle" y="5" font-size="15" fill="currentColor">${num(id)}</text>
      </g>`;
      })
      .join('')}</svg>`;
}

export function createContact({
  dialog,
  state,
  persist,
  hasSaved,
  showDialog,
  playCue,
  syncSoundButtons,
  finish,
}) {
  const $ = (selector) => dialog.querySelector(selector);
  const button = (action) => $(`[data-contact="${action}"]`);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const story = state.story;
  const still = () => motion.matches || paused;
  const solved = () => shift === -decoderKey;
  const level = () =>
    scene !== 'signal' || solved() ? 1 : Math.max(0.12, 0.94 - Math.abs(shift + decoderKey) * 0.23);
  const team = () => (typeof state.team === 'string' ? state.team.slice(0, 50) : '');
  let scene,
    shift,
    question,
    reply,
    replay,
    paused,
    help,
    nameOpen,
    draft,
    camera,
    instance = 0;

  // Only the first encounter has a resumable position. Replays never replace expedition records.
  function checkpoint() {
    if (replay) return;
    story.contact = { scene, shift, question, reply };
    persist();
  }
  function updateCamera() {
    camera?.set(scene, level(), still());
  }
  function refreshMotion() {
    if (!dialog.open) return;
    dialog.classList.toggle('contact-static', still());
    const toggle = button('pause');
    toggle.hidden = motion.matches;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.title = paused ? 'Продолжить движение' : 'Приостановить движение';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.innerHTML = icon(paused ? 'play' : 'pause');
    updateCamera();
  }
  function stopCamera() {
    instance++;
    camera?.dispose();
    camera = null;
  }
  function startCamera() {
    const token = instance;
    if (!window.WebGL2RenderingContext) return;
    import('./contact-flight.js?v=first-contact-1')
      .then(({ openCamera }) => {
        if (token !== instance || !dialog.open) return;
        camera = openCamera($('.contact-robot'));
        updateCamera();
      })
      .catch(stopIfCurrent);
    function stopIfCurrent() {
      if (token === instance) stopCamera();
    }
  }
  function tune(delta = 0) {
    const before = solved();
    const n = decoderAlphabet.length;
    shift = ((shift + delta + n + n / 2) % n) - n / 2;
    const signal = shiftSignal(decoderCipher, shift);
    const complete = solved();
    dialog.classList.toggle('contact-locked', complete);
    if (complete) help = false;
    for (const [i, tile] of $$('#luma-lore-decoded span').entries()) {
      tile.textContent = signal[i];
      if (shift) tile.dataset.source = decoderCipher[i];
      else delete tile.dataset.source;
      if (delta && !still() && tile.animate) {
        tile.getAnimations().forEach((animation) => animation.cancel());
        tile.animate(
          [
            { transform: 'translateY(' + (delta > 0 ? '-6' : '6') + 'px)', opacity: 0.65 },
            { transform: 'translateY(0)', opacity: 1 },
          ],
          { duration: 185, delay: i * 18, easing: 'ease-out' },
        );
      }
    }
    $('#luma-lore-decoded').setAttribute(
      'aria-label',
      'Расшифровка по буквам: ' + Array.from(signal).join(', '),
    );
    $$('.contact-rail i').forEach((letter, i) => (letter.textContent = shiftSignal(signal[0], i - 4)));
    $('#luma-lore-decode-status').textContent = complete
      ? 'Сдвиг −3 · Связь есть!'
      : 'Сдвиг ' + signed(shift);
    const hint = button('hint');
    hint.hidden = complete;
    button('reset').hidden = !shift || complete;
    hint.setAttribute('aria-expanded', String(help));
    $('#contact-clue').hidden = !help;
    dialog.classList.toggle('has-hint', help);
    button('answer').hidden = !complete;
    $('.contact-reception span').textContent = complete
      ? 'Сигнал принят'
      : shift === -2
        ? 'Помехи слабеют'
        : 'Слабый сигнал';
    $('.contact-wave').style.setProperty('--amplitude', 0.35 + level() * 0.65);
    $('.contact-kicker span').textContent = complete ? 'ЛУМА на связи' : 'Входящий сигнал';
    $('#luma-lore-intro-title').textContent = complete ? 'Слово найдено!' : 'Земля, приём…';
    $('.contact-line').textContent = complete
      ? 'Три шага назад по алфавиту — и вместо «НГУХГ» читается «КАРТА». Робот ждёт ответа.'
      : 'Помехи заглушили голос робота. Сдвигай буквы стрелками, пока не получится слово.';
    dialog.style.setProperty('--interference', String(1 - level()));
    if (delta) {
      if (complete && !before) playCue('decoded');
      else playCue(shift === -2 ? 'near' : shift === -1 ? 'tune' : 'seek');
      checkpoint();
    }
    updateCamera();
  }
  function $$(selector) {
    return Array.from(dialog.querySelectorAll(selector));
  }
  // The strip follows the first character. Drag it like a tuning dial or
  // tap a nearby letter. Arrow buttons and keys expose the same operation.
  function bindRail() {
    const rail = $('.contact-rail');
    let pull = null;
    rail.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      pull = {
        x: e.clientX,
        step: rail.children[4].getBoundingClientRect().width,
        moved: 0,
        delta: Array.from(rail.children).indexOf(e.target) - 4,
      };
      rail.setPointerCapture(e.pointerId);
    });
    rail.addEventListener('pointermove', (e) => {
      if (!pull || !rail.hasPointerCapture(e.pointerId)) return;
      const moved = Math.round((pull.x - e.clientX) / pull.step);
      if (moved !== pull.moved) {
        tune(moved - pull.moved);
        pull.moved = moved;
        pull.delta = 0;
      }
    });
    rail.addEventListener('pointerup', (e) => {
      if (pull && Math.abs(pull.delta) <= 4 && pull.delta && rail.hasPointerCapture(e.pointerId))
        tune(pull.delta);
      pull = null;
    });
    rail.addEventListener('lostpointercapture', () => (pull = null));
  }
  function render({ focus = true } = {}) {
    const next = coreStations.find((id) => !hasSaved(id));
    const total = coreStations.filter(hasSaved).length;
    let title,
      body,
      actions,
      kicker = 'ЛУМА · робот-исследователь',
      overlay = '';
    if (scene === 'signal') {
      title = 'Земля, приём…';
      body = '';
      actions = decoder();
    } else if (scene === 'link') {
      title = 'Вы ответили!';
      body =
        'Я ЛУМА! На орбите я поймал зов Земли. Открыл полевой атлас… Карта на месте, а страницы с опытами пустые! Вот я и позвал на помощь. Боялся, что никто не услышит.';
      actions = choice('loss', 'Куда пропали записи?') + choice('call', 'Зачем ты позвал нас?');
    } else if (scene === 'archive') {
      title = question === 'call' ? 'Мне нужна команда' : 'Уцелела догадка';
      body =
        question === 'call'
          ? 'Сбой стёр результаты опытов. На площадке ждут схему дальнего броска, а я боюсь подвести дежурных. Проверите мою догадку?'
          : 'Сбой стёр измерения. На площадке ждут схему дальнего броска. А у меня от целой страницы осталась только пометка на полях…';
      overlay = flightRecord();
      actions =
        `<blockquote>«Кажется, при 25° мяч улетит дальше, чем при 45°»</blockquote>` +
        choice('test', 'Давай проверим оба угла!') +
        choice('doubt', 'А если мы ошибёмся?');
    } else if (scene === 'crew') {
      title = reply === 'doubt' ? 'Ошибаться можно!' : 'Договорились!';
      body =
        reply === 'doubt'
          ? 'Я и сам мог перепутать углы! Главное — проверить догадку. Перед каждым броском сделайте прогноз. Меняйте только угол.'
          : 'Бросьте мяч под углами 25° и 45° с одной и той же скоростью. Перед каждым броском сделайте прогноз. Интересно, был ли я прав?';
      actions = `<p class="contact-partners">${icon('crew')}<span>Пусть один из вас проведёт опыты, другой сверит числа. Обсудите вывод и сохраните его в атлас.</span></p>
        <button type="button" class="contact-text" data-contact="name" aria-controls="contact-name" aria-expanded="${nameOpen}">${icon('pen')}<span></span></button>
        <div id="contact-name" ${nameOpen ? '' : 'hidden'}>
          <label for="luma-lore-team">Название команды · по желанию</label>
          <input id="luma-lore-team" maxlength="50" autocomplete="off" placeholder="Например, Искатели" aria-describedby="contact-private">
          <p id="contact-private">Без имён и фамилий. Название останется в этом браузере.</p>
        </div>
        ${action('ready', 'Мы готовы!')}`;
    } else {
      title = next ? 'Курс на Землю!' : 'Атлас восстановлен!';
      kicker = `Атлас Земли · ${total} из ${coreStations.length}`;
      body = next
        ? 'Каждый вывод вернёт страницу в атлас. Соберём все семь — и следующая команда сможет повторить наши опыты! Я буду вести дневник.'
        : 'Все семь страниц на месте. Теперь следующая команда сможет повторить опыты по вашим записям. Ваши открытия ждут в атласе!';
      overlay = fragments(hasSaved, next);
      actions = `<p class="contact-destination">${glyph(next || 1)}<span>${next ? `${total ? 'Предлагаю продолжить' : 'Начнём'} с № ${num(next)}<strong>${stationNames[next]}</strong>` : 'На карте доступен финал экспедиции'}</span></p>
        <p class="contact-detail">${next===1?'В игре по результатам бросков откроем сейф. ':''}${hasSaved(5) ? 'Дополнительная страница № 05 тоже в атласе.' : 'Станция № 05 — дополнительная.'}</p>
        ${action('map', 'Открыть карту')}`;
    }
    dialog.dataset.scene = scene;
    dialog.classList.remove('has-hint', 'has-crew-name');
    dialog.classList.toggle('contact-locked', scene === 'signal' && solved());
    $('.contact-overlay').innerHTML = overlay;
    $('.contact-copy').innerHTML = `<article class="contact-shot">
      <div class="contact-kicker"><i aria-hidden="true"></i><span>${kicker}</span></div>
      <h2 id="luma-lore-intro-title" tabindex="-1" aria-describedby="contact-voice">${title}</h2>
      <p id="contact-voice" class="contact-line">${body}</p>
      <div class="contact-responses">${actions}</div>
    </article>`;
    if (scene === 'map' && team())
      $('.contact-line').prepend('Команда «' + team() + '», спасибо за отклик! ');
    if (scene === 'crew') {
      $('#luma-lore-team').value = draft;
      button('name').querySelector('span').textContent = nameOpen
        ? 'Скрыть поле'
        : draft
          ? 'Команда «' + draft + '»'
          : 'Дать имя команде';
    }
    button('back').hidden = scene === 'signal';
    button('skip').hidden = scene === 'map';
    $$('.contact-ticks i').forEach((tick, index) => {
      tick.className =
        index === chapters.indexOf(scene) ? 'current' : index < chapters.indexOf(scene) ? 'past' : '';
    });
    if (scene === 'signal') {
      tune();
      bindRail();
    } else updateCamera();
    dialog.scrollTop = 0;
    if (focus) $('#luma-lore-intro-title').focus({ preventScroll: true });
  }
  function go(next) {
    scene = next;
    help = false;
    nameOpen = false;
    checkpoint();
    render();
  }
  function enterMap() {
    story.introSeen = true;
    delete story.contact;
    persist();
    stopCamera();
    dialog.close();
    finish();
  }
  function click(event) {
    const control = event.target.closest('button');
    if (!control || !dialog.open) return;
    const { contact, shift: delta, choice } = control.dataset;
    if (contact === 'close') {
      stopCamera();
      dialog.close();
      return;
    }
    if (contact === 'skip' || contact === 'map') {
      enterMap();
      return;
    }
    if (contact === 'pause') {
      paused = !paused;
      refreshMotion();
      return;
    }
    if (contact === 'back') {
      go(chapters[chapters.indexOf(scene) - 1]);
      return;
    }
    if (scene === 'signal') {
      if (delta) tune(Number(delta));
      if (contact === 'hint') {
        help = !help;
        tune();
        if (help) button('auto').scrollIntoView({ block: 'nearest' });
      }
      if (contact === 'auto') {
        tune(-decoderKey - shift);
        button('answer').focus();
      }
      if (contact === 'reset') {
        tune(-shift);
        $('[data-shift="-1"]').focus();
      }
      if (contact === 'answer' && solved()) {
        go('link');
        playCue('startup');
      }
    } else if (scene === 'link' && choice) {
      question = choice;
      go('archive');
      playCue('incoming');
    } else if (scene === 'archive' && choice) {
      reply = choice;
      go('crew');
      playCue('reply');
    } else if (scene === 'crew') {
      if (contact === 'name') {
        nameOpen = !nameOpen;
        $('#contact-name').hidden = !nameOpen;
        dialog.classList.toggle('has-crew-name', nameOpen);
        control.setAttribute('aria-expanded', String(nameOpen));
        control.querySelector('span').textContent = nameOpen
          ? 'Скрыть поле'
          : draft
            ? 'Команда «' + draft + '»'
            : 'Дать имя команде';
        if (nameOpen) {
          $('#luma-lore-team').focus();
          button('ready').scrollIntoView({ block: 'nearest' });
        }
      }
      if (contact === 'ready') {
        if (draft.trim() !== team()) {
          state.team = draft.trim();
          persist();
        }
        go('map');
        playCue('signal');
      }
    }
  }
  function keydown(event) {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.id === 'luma-lore-team') {
      if (event.key === 'Enter') {
        event.preventDefault();
        button('ready').click();
      }
      return;
    }
    if (scene === 'signal' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      tune(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }
  function readName(e) {
    if (e.target.id === 'luma-lore-team') draft = e.target.value.slice(0, 50);
  }
  function open({ replay: restart = false } = {}) {
    if (dialog.open) return;
    stopCamera();
    replay = Boolean(restart || story.introSeen);
    const saved = (!replay && story.contact) || {};
    scene = chapters.includes(saved.scene) ? saved.scene : 'signal';
    shift = Number.isInteger(saved.shift) && saved.shift >= -16 && saved.shift < 16 ? saved.shift : 0;
    if (scene !== 'signal') shift = -decoderKey;
    question = saved.question === 'call' ? 'call' : 'loss';
    reply = saved.reply === 'doubt' ? 'doubt' : 'test';
    paused = document.body.classList.contains('still');
    help = false;
    nameOpen = false;
    draft = team();
    dialog.classList.toggle('contact-no-entrance', still());
    dialog.innerHTML = shell();
    render({ focus: false });
    syncSoundButtons();
    showDialog(dialog);
    refreshMotion();
    $('#luma-lore-intro-title').focus({ preventScroll: true });
    startCamera();
    if (scene === 'signal') playCue('incoming');
  }
  function closed() {
    if (!dialog.open) {
      stopCamera();
      dialog.replaceChildren();
    }
  }
  dialog.addEventListener('close', closed);
  dialog.addEventListener('click', click);
  dialog.addEventListener('keydown', keydown);
  dialog.addEventListener('input', readName);
  motion.addEventListener('change', refreshMotion);
  function dispose() {
    stopCamera();
    dialog.removeEventListener('close', closed);
    dialog.removeEventListener('click', click);
    dialog.removeEventListener('keydown', keydown);
    dialog.removeEventListener('input', readName);
    motion.removeEventListener('change', refreshMotion);
  }
  return { open, dispose };
}
