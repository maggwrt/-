// The three panels share a 900 × 720 drawing surface. Their captions and controls
// stay in HTML so they resize independently of the artwork.
const boat = `
  <g stroke="#0a2241" stroke-linejoin="round" stroke-width="8">
    <path fill="#f38734" d="M134 331h276l219-69-65 119-78 58H173z"/>
    <path fill="#c34329" d="m151 384 263-10 185-63-41 80-74 49H169Z"/>
    <path fill="#fff6db" d="M189 329v-78h117v-79h139l57 121-95 35Z"/>
    <path fill="#ffa54a" d="M279 174v-21h171l11 21Z"/>
    <path fill="#133b62" d="M319 196h51v43h-51zm70 0h43l22 43h-65Z"/>
    <path stroke="#81eafa" stroke-width="5" d="m330 226 17-23m53 25 16-22"/>
    <path d="M369 153V62m-37 52h78m-96-37h109M237 247v-43" fill="none"/>
    <circle cx="368" cy="64" r="14" fill="#fff77b"/>
    <path fill="#28a5bc" d="m377 75 85 17-85 9Z"/>
    <path stroke="#1d3a5b" stroke-width="19" stroke-dasharray="21 12" d="M215 278h200"/>
    <path d="M457 305v-42l150-47v54m-103-26v42m59-57v42" fill="none" stroke-width="5"/>
    <circle cx="251" cy="326" r="29" fill="#ff7044"/><circle cx="251" cy="326" r="12" fill="#fff4cf"/>
    <path d="m185 357 236-8 139-47" fill="none" stroke="#ffe9ba"/>
  </g>`;

const sea = `
  <defs>
    <linearGradient id="tide" x2="0" y2="1"><stop stop-color="#22d5d2"/><stop offset=".72" stop-color="#075687"/><stop offset="1" stop-color="#052343"/></linearGradient>
    <pattern id="mesh" width="42" height="42" patternUnits="userSpaceOnUse" patternTransform="skewX(-19)"><path d="M42 0H0V42" fill="none" stroke="#69f5ff" stroke-width="2"/></pattern>
  </defs>
  <circle cx="620" cy="318" r="167" fill="#ffbf65"/>
  <path d="m225 228 399-27-155 32 260 8-160 9m-302 63 521-31-77 23 260 7-645 23" fill="#fff4cd" opacity=".68"/>
  <path d="m-20 480 238-156 75 50 156-74 104 60 146-27 91-88 58 32 90-87v390H-20Z" fill="#4e5b91"/>
  <path d="m0 502 292-121 189 67 220-35 211-111v400H0Z" fill="#213b70"/>
  <path fill="url(#tide)" d="M0 362Q200 562 477 425T900 359V720H0Z"/>
  <path fill="url(#mesh)" opacity=".33" d="M0 0h900v720H0Z"/>
  <g transform="translate(105 152) rotate(-8 415 295)"><g class="comic-ship">${boat}</g></g>
  <g class="comic-swell">
    <path d="M-100 451Q140 428 279 530T630 474Q759 370 948 407L1040 810H-80Z" fill="url(#tide)" stroke="#aefeff" stroke-width="13"/>
    <path d="M-30 517Q133 504 243 576T532 585L366 662Q717 636 920 480V757H-30Z" fill="#063966"/>
    <path d="m425 597 159-88-26 38 128-142-17 59 93-87-34 89 179-94-91 85 122-19q-115 11-278 134l78-80-179 93 41-55Z" fill="#dcffff"/>
    <path d="m53 471 267 85-84-54 97 38-50-74 130 104Z" fill="#ecffff"/>
    <path stroke="#4ad5e8" stroke-width="7" d="m219 618 90 13m333-24 169-60m-381 142 134-29"/>
    <g fill="#edffff"><circle cx="707" cy="388" r="11"/><circle cx="790" cy="380" r="7"/><circle cx="664" cy="389" r="5"/><circle cx="251" cy="475" r="9"/></g>
  </g>
  <path class="comic-wind" d="M10 180 294 118M153 183l135-27m323 177 281-61M701 341l218-49M0 364l274-56" fill="none" stroke="#eeffff" stroke-width="5"/>`;

const atlas = `
  <g stroke="#7deeee" fill="none" opacity=".42">
    <circle cx="499" cy="360" r="302" stroke-dasharray="1 13" stroke-width="8"/>
    <circle cx="499" cy="360" r="283" stroke-width="2"/>
    <path d="M80 352h830M495 24v641M74 571l791-411"/>
  </g>
  <image href="assets/luma-orbit.png" x="398" y="94" width="411" height="411" class="comic-luma"/>
  <g transform="translate(44 46) rotate(-6 436 460)" stroke-linejoin="round">
    <path fill="#072342" stroke="#52e4ef" stroke-width="6" d="M170 354q160-23 288 36 125-64 280-39l54 226q-199-29-334 37-137-67-353-48Z"/>
    <path fill="#144976" stroke="#b2ffff" stroke-width="4" d="M180 332q142-15 278 45 121-63 272-41l39 213q-170-21-311 41-118-61-332-47Z"/>
    <path stroke="#80ffef" stroke-width="5" d="M458 378v211m40-160 97-27m-96 44 169-34m-169 52 187-37m-188 57 123-23m-122 58 210-39m-210 62 76-18"/>
    <g transform="translate(155 360) scale(.405 .369)">${boat}</g>
    <path class="comic-ink" d="m640 508 25 22 51-62" fill="none" stroke="#88ffce" stroke-width="12" pathLength="1"/>
  </g>`;

const city = `
  <defs>
    <pattern id="lit" width="29" height="39" patternUnits="userSpaceOnUse">
      <path stroke="#ffbe77" stroke-width="6" d="M1 6h8m8 0h4m-9 20h8"/>
      <path stroke="#77e3ff" stroke-width="5" d="M1 16h5m12 17h7"/>
    </pattern>
    <path id="blocks" d="M0 544h93V404h71v118h33V336h34V233h6v104h27v162h57v-80h56v123h47V313h40v-37h24v37h34v192h94v-62h52v98h44V303h38v-68h9v68h26v115h63v-59h72v390H0Z"/>
  </defs>
  <circle cx="595" cy="352" r="166" fill="#ffd79d"/>
  <path d="M0 373Q120 425 332 357T900 384V720H0Z" fill="#755b99"/>
  <use href="#blocks" fill="#233365"/><use href="#blocks" fill="url(#lit)" opacity=".72"/>
  <path d="M0 533h245v86h100V506h16v-39h85v39h92v99h18v-74h240v40h114v179H0Z" fill="#0b1d40"/>
  <path stroke="#64deff" stroke-width="7" stroke-dasharray="19 12" d="M372 532h151m-151 32h151m58-3h198m-198 27h198"/>
  <g stroke="#acffff" fill="none">
    <path class="comic-route" pathLength="1" d="M138 406Q218 197 353 418Q500 38 747 237Q665 247 625 522" stroke-width="5"/>
    ${[
      [138, 406],
      [353, 418],
      [747, 237],
      [625, 522],
    ]
      .map(
        ([x, y]) =>
          `<circle cx="${x}" cy="${y}" r="20" stroke-width="3"/><circle cx="${x}" cy="${y}" r="9" fill="#ebffff"/>`,
      )
      .join('')}
  </g>
  <g transform="translate(480 239) rotate(-12 110 74)">
    <g class="comic-mail" stroke="#15284a" stroke-width="8" stroke-linejoin="round">
      <path d="M0 0h232v150H0Z" fill="#ffc571"/>
      <path d="m2 147 114-98 114 98Z" fill="#ffae56"/>
      <path d="m0 0 116 100L232 0Z" fill="#ffefc1"/>
      <path d="M248 20l44-25m-42 49 62 9M-25 69l-111 10m118 22-57 7" stroke="#fff7c6"/>
    </g>
  </g>`;

const frames = {
  2038: {
    title: 'Земля 2.0',
    caption:
      'Как испытать изобретение, пока оно только на чертеже? Учёные создали Землю 2.0 — компьютерную копию планеты. В её лабораториях можно менять условия и сразу видеть результат.',
    line: 'Выдержит ли наша лодка шторм?',
    art: sea,
  },
  2045: {
    title: 'Записи ЛУМЫ',
    caption:
      'Чтобы быстрее повторять опыты и не терять данные, учёные создали робота ЛУМУ. Он выполняет команды, делает измерения и записывает условия и результаты в научный атлас — общий журнал опытов.',
    line: 'По моим записям вы повторите опыт!',
    art: atlas,
  },
  2048: {
    title: 'Письмо для вас',
    caption:
      'Учёные запустили программу «Юные исследователи», чтобы школьники сами ставили опыты, проверяли догадки и делились выводами. Ваш клуб — один из первых, кому доверили управлять ЛУМОЙ.',
    line: 'Ждём ваш клуб в лабораториях Земли 2.0!',
    art: city,
  },
};

export const years = Object.keys(frames);

export function panel(year) {
  const { title, caption, line, art } = frames[year];
  const index = years.indexOf(year);
  return {
    title: `<span class="comic-year">${year}<span class="sr-only"> год.</span></span> ${title}`,
    body: `<span class="sr-only">${line} </span>${caption}`,
    overlay: `<div class="comic-art">
      <svg viewBox="0 0 900 720" preserveAspectRatio="xMidYMid meet">${art}</svg>
      <span class="comic-bubble">${line}</span>
    </div>`,
    timeline: `<div class="comic-track" role="group" aria-label="Перейти к году" style="--elapsed:${index * 50}%">
      ${years.map((y, i) => `<button type="button" data-year="${y}" class="${i <= index ? 'read' : ''}" ${year === y ? 'aria-current="step"' : ''}>${y}</button>`).join('')}
    </div>`,
  };
}
