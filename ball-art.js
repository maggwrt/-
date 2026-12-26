// The diagrams explain the controls. No simulated ranges are drawn before a throw.
const paths = {
  angle: 'M4 27h26M4 27 25 5M17 27a13 13 0 0 0-4-9',
  speed: 'M3 24a14 14 0 1 1 26 0M16 21l8-10M7 19h2m7-11v2m7 9h2M14 22a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  throw: 'M3 24Q14-9 29 18m-7-1 7 1v-7M3 25a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  measure: 'M3 13h26v12H3zm6 0v5m7-5v7m7-7v5M3 6h26',
  record: 'M5 4h17l5 5v19H5zM10 4v9h11V4m-11 24v-9h12v9',
};
export const icon = (op) =>
  `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[op]}"/></svg>`;

const defs = `<defs>
<radialGradient id="bl-ball" cx=".32" cy=".22" r=".8"><stop stop-color="#ffffda"/><stop offset=".25" stop-color="#ffc44e"/><stop offset=".62" stop-color="#ff7629"/><stop offset=".9" stop-color="#a92928"/><stop offset="1" stop-color="#ff9266"/></radialGradient>
<linearGradient id="bl-deck" x2=".3" y2="1"><stop stop-color="#54bcff"/><stop offset=".09" stop-color="#22507e"/><stop offset="1" stop-color="#061329"/></linearGradient>
<linearGradient id="bl-glass" x2="1" y2=".9"><stop stop-color="#347599"/><stop offset="1" stop-color="#0b183c"/></linearGradient>
<pattern id="bl-grid" width="45" height="32" patternUnits="userSpaceOnUse" patternTransform="skewX(-34)"><path d="M0 32V0H45" stroke="#65c6ff" stroke-width="1" fill="none"/></pattern>
<g id="bl-orb"><circle r="36" fill="url(#bl-ball)" stroke="#ffc286" stroke-width="1.5"/><g stroke="#722324" stroke-width="2.8" fill="none" transform="rotate(-27)" opacity=".8"><path d="M-36 0Q0 7 36 0M0-36Q-15 0 0 36M-24-26Q-10 0-24 26M24-26Q0 0 24 26"/></g></g>
</defs>`;
const deck = `<g transform="translate(0 322)"><path d="M70 126V98L183 4H646L694 94V115L660 137H109Z" fill="#071328" stroke="#4494cb" stroke-width="2"/>
<path d="M70 98 183 0H646L694 94 660 116H109Z" fill="url(#bl-deck)" stroke="#8deaff" stroke-width="2"/>
<path d="M70 98 183 0H646L694 94 660 116H109Z" fill="url(#bl-grid)" opacity=".36"/>
<path d="M184 126H360M555 126H630" stroke="#79ffff" stroke-width="4"/>
<g transform="translate(235 45) scale(1 .4)" fill="#07203e" stroke="#6de8ff" stroke-width="3"><circle r="90" stroke-dasharray="5 5"/><circle r="74"/><circle r="56" fill="#0c4969" stroke="#81fff0" stroke-width="7"/></g></g>`;

const atlas = `<g transform="translate(392 80) rotate(8)" stroke="#8cf9ff">
<rect x="-13" y="10" width="220" height="240" rx="14" fill="#0c2944"/>
<rect width="220" height="240" rx="14" fill="url(#bl-glass)" stroke-width="3"/>
<g fill="none" stroke-width="3"><circle cx="48" cy="43" r="22"/><ellipse cx="48" cy="43" rx="9" ry="22"/><path d="M26 43h44M23 82h174"/></g>
<text x="89" y="53" fill="white" stroke="none" font-size="28">АТЛАС</text>
<rect x="24" y="103" width="171" height="107" rx="9" fill="#0b1e39" stroke-dasharray="8 6" stroke-width="2"/>
<text fill="#ffca87" stroke="none" font-size="74" x="88" y="182">?</text></g>`;

function launcher({ angle, speed }, demo) {
  const a = angle ?? 0;
  const length = speed ? 132 + speed * 6 : 128;
  const ticks = Array.from(
    { length: 19 },
    (_, i) => `<path transform="rotate(${-i * 5})" d="M167 0h${i % 3 ? 7 : 16}"/>`,
  ).join('');
  return `<g transform="translate(235 333)">
   <path d="M0-185A185 185 0 0 1 185 0H0Z" fill="#092342" fill-opacity=".68" stroke="#93dfff"/>
   <g stroke="#bbf0ff" stroke-width="2">${ticks}</g>
   <path d="M0 0H395" stroke="#f0e6c2" stroke-width="2" stroke-dasharray="8 6"/>
   <path d="M0 0H130A130 130 0 0 0 ${130 * Math.cos((a * Math.PI) / 180)} ${-130 * Math.sin((a * Math.PI) / 180)}Z" fill="#76ffda" opacity=".37"/>
   <g opacity="${angle ? 1 : 0.4}" transform="rotate(${-a})"><path d="M0 0H${length}" stroke="#80ffdb" stroke-width="10"/><path d="M${length - 2} -16l33 16-33 16Z" fill="#80ffdb"/></g>
   <use href="#bl-orb"/></g>
   <g transform="translate(460 96)" font-size="28" fill="white"><rect x="-18" y="-37" width="224" height="112" rx="16" fill="#071728" stroke="#5da7cb"/>
   <text fill="#87ffe2">${demo ? 'Скорость' : (speed ?? '—') + ' м/с'}</text><text y="51" fill="#ffd090">${demo ? 'Угол броска' : (angle ?? '—') + '°'}</text></g>
   ${demo ? '<path d="M436 83H397L360 142M435 153L395 171 319 292" stroke="#c8fcff" stroke-width="2" fill="none"/><circle cx="319" cy="292" r="6" fill="#ffc877"/>' : ''}`;
}

const compare = `<g transform="translate(235 333)">
<g stroke-width="4" fill="none" stroke-dasharray="9 9"><path d="M0 0Q130-55 261 0" stroke="#ffca87"/><path class="bl-arc" d="M0 0Q177-248 354 0" stroke="#7affdd"/></g>
<use href="#bl-orb"/><use href="#bl-orb" transform="translate(177 -124) scale(.65)"/>
<path d="M0 66H354m0-11v22M0 55v22M261 55v22" stroke="#fff" stroke-width="3"/>
<path d="M261 38v-75l36 12-36 14" fill="#ffca87" stroke="#ffca87" stroke-width="3"/>
<path d="M354 38v-75l36 12-36 14" fill="#7affdd" stroke="#7affdd" stroke-width="3"/>
<text x="79" y="51" font-size="25" fill="#fff">Дальность</text></g>`;

export function illustration(frame, settings = {}) {
  const robot = frame === 0 ? 'large' : frame === 1 ? 'small' : '';
  const content =
    frame === 0
      ? atlas + '<use href="#bl-orb" transform="translate(235 333)"/>'
      : frame === 3
        ? compare
        : launcher(settings, frame === 2);
  return `<div class="bl-illustration"><svg viewBox="0 0 730 490" aria-hidden="true">${defs}${deck}${content}</svg>
  ${robot ? `<img class="bl-robot ${robot}" alt="" src="assets/luma-orbit.png">` : ''}</div>`;
}
