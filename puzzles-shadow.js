const SIZE = 7;
const MISSING = 3;
const exampleSettings = { figure: 40, screen: 100 };
const tags = ['А', 'Б', 'В'];

function el(name, content = '', classes = '') {
  const part = document.createElement(name);
  if (classes) part.className = classes;
  if (content) part.textContent = content;
  return part;
}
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

function pixel(bit) {
  const tile=el('span',bit == null ? '?' : '', 'shadow-pixel');
  tile.setAttribute('aria-hidden','true');
  Object.assign(tile.style,{
    width:'100%',
    aspectRatio:'1',
    display:'grid',
    placeItems:'center',
    borderRadius:'.22rem',
    background:bit===1?'#253f51':bit===0?'#edf1db':'#f8dca0',
    color:'#513b24',
    fontWeight:'700',
    fontSize:'.72rem',
    boxShadow:'inset 0 0 0 1px rgba(48,69,76,.23)'
  });
  return tile;
}

function strip(bits) {
  const line=el('span','','shadow-strip');
  Object.assign(line.style,{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:'3px',width:'100%'});
  bits.forEach(bit=>line.append(pixel(bit)));
  return line;
}

function mount(host, ctx) {
  const {h,trialNumber}=sourceFor(ctx.trials,ctx.compute);
  const {frame,rows}=encode(h);
  const correct=rows[MISSING];
  const notes=el('p',(trialNumber ? 'Опыт '+trialNumber : 'Учебный пример')+' · высота тени: '+pretty(h)+' см','puzzle-badge');
  const task=el('p','Выбери код пропавшей строки тени. 1 — тёмный пиксель, 0 — светлый.','puzzle-clue');
  const receiver=el('div','','shadow-receiver');
  const power=el('span','Сигнал ищется','receiver-state');
  power.setAttribute('aria-hidden','true');
  const view=el('div','','shadow-puzzle-frame');
  view.setAttribute('role','img');
  Object.assign(view.style,{display:'grid',gap:'3px',padding:'.5rem',maxWidth:'12rem',width:'100%',background:'#b6c8c9',borderRadius:'.65rem',boxSizing:'border-box',marginBlock:'.4rem .7rem'});
  receiver.append(view,power);
  const draw=(insert, restored=false)=>{
    receiver.dataset.receiver=restored?'restored':insert?'partial':'waiting';
    power.textContent=restored?'Сигнал принят':insert?'Строка не подошла':'Строка не принята';
    view.replaceChildren();
    view.setAttribute('aria-label',(restored?'Восстановленный кадр':'Кадр с пропавшей четвёртой строкой')+'. Растр 7 на 7. '+rows.map((bits,i)=>{
      const active=i===MISSING?insert:bits;
      return 'Строка '+(i+1)+': '+(active?active.join(' '):'пропала');
    }).join('; '));
    rows.forEach((bits,i)=>{
      const missing=i===MISSING;
      const line=strip(missing ? insert ?? Array(SIZE).fill(null) : bits);
      if(missing)line.dataset.slot=restored?'restored':insert?'partial':'missing';
      if(missing) { line.style.outline=restored?'2px solid #2e7754':'2px dashed #95631e';line.style.outlineOffset='1px';}
      view.append(line);
    });
  };
  const options=el('div','','puzzle-row');
  options.setAttribute('role','group');options.setAttribute('aria-label','Полосы для восстановления');
  const feedback=el('p','','puzzle-feedback');feedback.setAttribute('role','status');
  const old=ctx.prior?.artifact;
  let solved = old?.puzzle==='shadow-repair-7' && old?.trialNumber===trialNumber && old?.heightCm===h;
  draw(solved?correct:null, solved);
  const winNote='Кадр восстановлен. В растровом коде тёмная клетка — 1, светлая — 0.';
  if(solved)feedback.textContent=winNote;
  candidates(correct,h).forEach((bits,i)=>{
    const option=el('button','','puzzle-option');option.type='button';
    option.setAttribute('aria-label','Полоса '+tags[i]+': '+bits.join(' '));
    option.style.minHeight='44px';
    const code=el('code',bits.join(' '));code.style.whiteSpace='nowrap';
    option.append(el('span',tags[i]+'. '),code);
    option.disabled=solved;
    option.addEventListener('click',()=>{
      if(solved||ctx.signal?.aborted)return;
      const match=bits.every((bit,j)=>bit===correct[j]);
      draw(bits,match);
      if(!match){feedback.textContent='Тень прервалась или сдвинулась. Сравни с соседними строками.';ctx.react?.('curious',feedback.textContent);return;}
      solved=true;
      options.querySelectorAll('button').forEach(button=>button.disabled=true);
      feedback.textContent=winNote;
      ctx.react?.('happy', 'Сигнал опять цел!');
      ctx.complete?.({
        summary:(trialNumber?'Опыт '+trialNumber:'Учебный пример')+': восстановлена пропавшая строка растра 7 × 7. Соседние строки помогли найти тень; 1 обозначает тёмный пиксель.',
        artifact:{puzzle:'shadow-repair-7',source:trialNumber?'trials':'example',trialNumber,heightCm:h,frameCm:frame,resolution:SIZE,rowNumber:MISSING+1,row:correct.join(''),rasterRows:rows.map(bits=>bits.join(''))}
      });
    });
    options.append(option);
  });
  host.replaceChildren(notes,task,receiver,options,feedback);
}

export const shadowPuzzles = {
  4: {
    title:'Почини пиксельный сигнал',
    concept:'Растровое кодирование',
    intro:'При передаче тени в Центр потерялась одна строка изображения.',
    mount,
  },
};
