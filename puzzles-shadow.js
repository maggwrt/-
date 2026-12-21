import {consoleUI, el, option} from './puzzles-ui.js?v=orbit-1';

const SIZE = 7;
const MISSING = 3;
const exampleSettings = { figure: 40, screen: 100 };
const tags = ['А', 'Б', 'В'];

const pretty = v => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(v);

function shadowHeight(measurements) {
  const item = Array.isArray(measurements) && measurements.find(x => x?.label === 'Высота тени');
  const raw = String(item?.value ?? '').match(/\d+(?:[,.]\d+)?/)?.[0];
  const height = Number(raw?.replace(',', '.'));
  return Number.isFinite(height) && height > 0 ? height : null;
}

function sourceFor(trials, compute) {
  const list = Array.isArray(trials) ? trials : [];
  for (let i = list.length - 1; i >= 0; i--) {
    const trial = list[i];
    let h = null;
    if (trial?.settings && typeof compute === 'function') {
      try { h = shadowHeight(compute(trial.settings)?.measurements); } catch { /* use the saved measurement */ }
    }
    h ??= shadowHeight(trial?.measurements);
    if (h !== null) return { h, trialNumber:i+1 };
  }
  let h;
  try { h = shadowHeight(compute(exampleSettings)?.measurements); } catch { /* same geometric model, for unavailable compute */ }
  return { h:h ?? 10 * exampleSettings.screen / exampleSettings.figure, trialNumber:null };
}

function encode(h) {
  // The model gives height. We choose a rectangular silhouette of aspect ratio
  // 1:2 for this frontal raster; square cells sample their centre on that frame.
  const frame = [15,22,32,46,66,95,135].find(f => f >= h * 1.18) ?? Math.ceil(h*1.3);
  const rows = Array.from({length:SIZE},(_,r) => Array.from({length:SIZE},(_,c) => {
    const x=(c-(SIZE-1)/2)*frame/SIZE;
    const y=(r-(SIZE-1)/2)*frame/SIZE;
    return Math.abs(x) <= h/4 && Math.abs(y) <= h/2 ? 1 : 0;
  }));
  return {frame,rows};
}

function candidates(correct,h) {
  const blank=Array(SIZE).fill(0);
  const shiftLeft=correct.slice(1).concat(0);
  const shiftRight=[0].concat(correct.slice(0,-1));
  const order=[correct,blank,Math.round(h*100)%2?shiftLeft:shiftRight];
  const start=Math.round(h*100)%order.length;
  return order.slice(start).concat(order.slice(0,start));
}

function strip(bits) {
  const line=el('span','','shadow-strip');
  line.setAttribute('aria-hidden','true');
  for(const bit of bits) {
    const pixel=el('span',bit == null ? '?' : '', 'shadow-pixel');
    pixel.dataset.bit=bit??'missing';
    line.append(pixel);
  }
  return line;
}

function mount(host, ctx) {
  const {h,trialNumber}=sourceFor(ctx.trials,ctx.compute);
  const {frame,rows}=encode(h);
  const correct=rows[MISSING];
  const origin=trialNumber ? 'Ваш опыт №'+trialNumber : 'Учебный пример';
  const {stage,row,report,finish}=consoleUI(host,ctx,origin+' · тень '+pretty(h)+' см','Выбери код строки');
  const receiver=el('div','','shadow-receiver');
  const power=el('span','','receiver-state');
  power.setAttribute('aria-hidden','true');
  const view=el('div','','shadow-puzzle-frame');
  view.setAttribute('role','img');
  receiver.append(view,power);
  stage.append(receiver);
  const draw=(insert, restored=false)=>{
    receiver.dataset.receiver=restored?'restored':insert?'partial':'waiting';
    power.textContent=restored?'Сигнал принят':insert?'Строка не подошла':'Потеряна строка 4';
    view.replaceChildren();
    view.setAttribute('aria-label',(restored?'Восстановленный кадр':insert?'Пробная строка 4':'Кадр с пропавшей четвёртой строкой')+'. Растр 7 на 7. '+rows.map((bits,i)=>{
      const active=i===MISSING?insert:bits;
      return 'Строка '+(i+1)+': '+(active?active.join(' '):'пропала');
    }).join('. '));
    rows.forEach((bits,i)=>{
      const missing=i===MISSING;
      const line=strip(missing ? insert ?? Array(SIZE).fill(null) : bits);
      if(missing)line.dataset.slot=restored?'restored':insert?'partial':'missing';
      view.append(line);
    });
  };
  const old=ctx.prior?.artifact;
  const solved=old?.puzzle==='shadow-repair-7' && old?.trialNumber===trialNumber && old?.heightCm===h;
  draw(solved?correct:null,solved);
  const winNote='Кадр восстановлен! Семь цифр задают цвета семи пикселей одной строки.';
  if(solved)report(winNote,'success');
  candidates(correct,h).forEach((bits,i)=>{
    const match=bits.every((bit,j)=>bit===correct[j]);
    const button=option('',()=>{
      if(ctx.signal?.aborted)return;
      draw(bits,match);
      if(!match){
        report('Тень прервалась или сдвинулась. Сравни с соседними строками.');
        return;
      }
      button.dataset.correct='true';
      finish(origin+'. Восстановлена строка растра 7 × 7. Соседние строки помогли найти тень. Единица обозначает тёмный пиксель.',
        {puzzle:'shadow-repair-7',source:trialNumber?'trials':'example',trialNumber,heightCm:h,frameCm:frame,resolution:SIZE,rowNumber:MISSING+1,row:correct.join(''),rasterRows:rows.map(bits=>bits.join(''))},winNote);
    });

    const code=el('code');
    bits.forEach((bit,index)=>{
      if(index)code.append(' ');
      code.append(el('span',bit));
    });
    button.append(el('span',tags[i]),' ',strip(bits),code);
    button.disabled=solved;
    if(solved&&match)button.dataset.correct='true';
    row.append(button);
  });
}

export const shadowPuzzles = {
  4: {
    title:'Почини пиксельный сигнал',
    concept:'Растровое кодирование',
    intro:'Высоту тени закодировали прямоугольником. При передаче пропала строка. Восстанови её по соседним строкам. Читай слева направо, 1 — тёмный пиксель, 0 — светлый.',
    mount,
  },
};
