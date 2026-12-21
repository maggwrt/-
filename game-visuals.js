// SVG instruments share a plating and glass palette. Only one puzzle is mounted.
const ns = 'http://www.w3.org/2000/svg';
function node(tag, attrs, ...children) {
  const item = document.createElementNS(ns, tag);
  for (const [k,v] of Object.entries(attrs)) item.setAttribute(k, String(v));
  item.append(...children);
  return item;
}
const rect = (x,y,width,height,fill,rx=0) => node('rect',{x,y,width,height,fill,rx});
const circle = (cx,cy,r,fill) => node('circle',{cx,cy,r,fill});
const oval = (cx,cy,rx,ry,fill) => node('ellipse',{cx,cy,rx,ry,fill});
const path = (d,fill='none',stroke='none',width=1) => node('path',{d,fill,stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'});
const line = (d,color,width) => path(d,'none',color,width);
const label = (x,y,text,fill='#dcecff',size=13) => node('text',{x,y,'text-anchor':'middle',fill,'font-size':size,'font-weight':700},String(text));
const group = (attrs,...children) => node('g',attrs,...children);
const at = (x,y,...children) => group({transform:'translate('+x+' '+y+')'},...children);
const mint='#66f5da', amber='#ffbf73', ice='#a5d7ff', ink='#061325';
const steel='url(#puzzle-steel)', edge='url(#puzzle-edge)', water='url(#puzzle-water)', gold='url(#puzzle-gold)';
function gradient(id,colors) {
  return node('linearGradient',{id:'puzzle-'+id,x1:'10%',y1:'0%',x2:'34%',y2:'100%'},
    ...colors.map((color,i)=>node('stop',{offset:(100*i/(colors.length-1))+'%','stop-color':color})));
}
function screen(name,size='0 0 360 150') {
  return node('svg',{viewBox:size,role:'img','aria-label':name,class:'game-image'},
    node('defs',{},
      gradient('steel',['#e4f2ff','#98bfd8','#567b9b','#355174']),
      gradient('edge',['#4a6990','#243f61','#0e2440']),
      gradient('water',['#4fdef0','#1b8cb7','#125580']),
      gradient('gold',['#fff5b4','#ffc063','#bb561f'])));
}

export function reduced() {
  return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function gameBot(){
  return group({class:'game-robot-body'},
    line('M0 -16v-8',ice,2),circle(0,-24,2.4,amber),rect(-17,-10,34,10,steel,4),
    rect(-9,6,18,8,steel,4),circle(0,10,2,mint),rect(-14,-17,28,23,steel,8),
    rect(-11,-14,22,16,ink,6),line('M-5 -9v3M5 -9v3',mint,2.6),line('M-2 -3q2 2 4 0',mint,1.3));
}

export function safeVisual(){
  const svg=screen('Сейф закрыт.','0 0 194 155');
  svg.classList.add('safe-image');
  const knob=at(64,78,circle(0,0,29,ink),circle(0,0,27,steel),circle(0,0,24,edge));
  for(let i=0;i<24;i++) knob.append(group({transform:'rotate('+(i*15)+')'},line('M0 -22v'+(i%3?2:4),i%3?ice:mint,1.1)));
  knob.append(circle(0,0,15,steel),circle(0,0,13,edge),line('M0 -11v6',amber,3));
  const lcd=label(132,82,'••',mint,16);
  const door=group({class:'safe-door'},
    rect(24,25,142,102,steel,12),rect(27,28,136,95,edge,10),
    line('M40 30h108',ice,1),rect(104,60,55,33,steel,5),rect(105,61,53,30,ink,5),lcd,
    line('M114 51h34','#7395ad',2),line('M114 101h34','#53738e',2),knob);
  const badge=group({class:'safe-contents'},path('M74 62l23-14 23 14v27l-23 14-23-14z',gold,'#ffe9b7',2),
    line('M86 75l7 7 15-16','#693614',4));
  svg.append(oval(96,143,86,8,'#020a1799'),rect(28,124,27,17,steel,4),rect(136,124,27,17,steel,4),
    rect(10,9,174,126,steel,20),rect(13,13,168,122,edge,19),rect(19,19,156,111,ink,16),
    badge,door,rect(18,36,12,24,steel,4),rect(18,95,12,24,steel,4));
  for (const y of [42,110]) svg.append(circle(173,y,3,'#9cc8ff'));
  let timer;
  return {svg,tryCode(value,ok) {
    clearTimeout(timer);
    lcd.textContent=value+'°';
    svg.dataset.state=ok?'open':'wrong';
    svg.setAttribute('aria-label',(ok?'Сейф открыт. Код ':'Сейф закрыт. Неверный код ')+value+'°.');
    if (!ok) timer=setTimeout(()=>delete svg.dataset.state,360);
  },dispose(){clearTimeout(timer);}};
}

export function cargoIcon(kind){
  const symbol=kind==='battery'
    ? line('M5 6h13v13H5z M9 3h5 M13 8l-3 5h4l-3 4','currentColor',1.8)
    : line('M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2z M9 3v15 M15 6v15','currentColor',1.7);
  return node('svg',{viewBox:'0 0 24 24',width:23,height:23,'aria-hidden':true},symbol);
}

export function boatVisual(){
  const svg=screen('Лодка на воде, без груза.');
  const battery=group({class:'boat-battery'},rect(125,40,47,29,gold,5),rect(140,35,17,5,steel,2),path('M152 43l-10 13h8l-5 10 12-14h-8z','#704021'));
  const map=group({class:'boat-map'},rect(179,42,45,27,steel,4),line('M186 48l10 4 10-4 10 4v11l-10-4-10 4-10-4zM196 52v11M206 48v11',ink,2));
  const deck=group({class:'boat-deck'},
    line('M95 70V24',ice,3),path('M97 24l31 10-31 6z',mint),
    battery,map,path('M63 68H296L255 107H99Z',edge,ice,2),
    path('M67 71H290L277 82H78Z',steel),line('M105 94H239',mint,3),
    circle(89,76,3,ink),circle(261,76,3,ink));
  svg.append(circle(306,26,21,'#2c5079'),circle(311,23,20,'#142d4b'),
    path('M0 94q60-8 120 0t120 0t120 0v41H0z','#144977'),
    deck,path('M0 104q30-8 60 0t60 0t60 0t60 0t60 0t60 0v30Q332 140 270 138T120 142T0 131z',water),
    line('M1 104q30-8 60 0t60 0t60 0t60 0t60 0t58 0','#a4f6fd',1.5),
    line('M28 117h29m8 0h8M169 123h46m9 0h13M320 115h17',ice,1.8));
  return {svg,update(chosen,over,depart=false){
    battery.dataset.visible=String(chosen.has('battery'));
    map.dataset.visible=String(chosen.has('map'));
    svg.dataset.state=depart?'departed':over?'over':'ready';
    svg.setAttribute('aria-label',depart?'Лодка отправилась с батареей и картой.':over?'Груз тяжелее проверенного.':'Лодка на воде. '+(chosen.size?[...chosen.values()].map(item=>item.label).join(', ')+'.':'Без груза.'));
  }};
}

export function cupsVisual(){
  const svg=screen('Исходные условия.','0 0 360 166');
  const defs=svg.firstElementChild;
  function cup(x,spec,time) {
    const hot=spec.temperature>=50;
    const vessel=at(x,8,
      oval(0,111,50,5,'#030d1caa'),
      path('M-38 27L-31 101Q-31 113 31 107L38 27Z','#cceaff12',ice,1.75),
      path('M-32 58L-27 101Q0 107 27 101L32 58Z',hot?gold:water),
      oval(0,58,32,5,hot?'#ffdb93':'#81ecff'),
      oval(0,27,38,5,'#c2e6ff35'),
      line('M-38 27a38 5 0 1 0 76 0a38 5 0 1 0-76 0',ice,1.7),
      line('M-31 37l4 44', '#eafaff8a',3),
      line('M34 47h-9M33 59h-7M32 71h-9M31 83h-7',ink,1.7));
    if (spec.mixing==='yes') vessel.append(line('M-9 85L32 5',steel,5),oval(-11,86,8,6,steel),line('M-18 71q15 8 34 1m-5-3 6 3-5 4',ink,1.5));
    vessel.append(group({class:'cup-sugar'},rect(-15,84,14,14,'#fffefa',2),rect(3,87,11,11,'#e1f4ff',2)),
      label(0,130,spec.temperature+' °C',hot?amber:ice,16));
    if (time) vessel.append(label(0,149,time,'#f1f8ff',13));
    return vessel;
  }
  return {svg,update(base,next,a,b){
    svg.replaceChildren(defs,cup(next?95:180,base,a));
    if (next) svg.append(line('M154 81h50m-10-9 10 9-10 9',mint,2.5),cup(265,next,b));
    svg.dataset.state=next?'compare':'base';
    if(next){
      const times=[a,b].map(x=>Number(String(x).split(' ')[0].replace(',','.')));
      const max=Math.max(...times);
      if(Number.isFinite(max)&&max>0)svg.querySelectorAll('.cup-sugar').forEach((el,i)=>el.style.setProperty('--sugar-time',(1400*times[i]/max)+'ms'));
    }
    svg.setAttribute('aria-label',next?'Сравнение модели. '+base.temperature+' °C — '+a+', '+next.temperature+' °C — '+b+'.':'Исходный стакан. '+base.temperature+' °C.');
  }};
}

const cubes={wood:['#e7a25a','#9d552b','#ffdd8a'],plastic:['#54dec8','#128589','#adffee'],metal:['#a8c0df','#627ea3','#f1f9ff']};
export function tankVisual(){
  const svg=screen('Кубик над водой.','0 0 360 165');
  const block=group({class:'tank-cube'},path('M-16 -8l16-9 16 9v20L0 21l-16-9z'),
    path('M0 1l16-9v20L0 21z'),path('M-16 -8L0 1l16-9L0-17z'));
  const marker=at(180,23,block);
  function bin(x,text,color) {
    return at(x,97,path('M-37 -10h74l-6 38h-62z',edge,color,1.8),
      line('M-21 7h42M-21 14h42',color,2),label(0,51,text,color,13));
  }
  svg.append(rect(107,49,146,101,'#bbf5ff10',10),
    rect(114,77,132,66,water,4),line('M114 77h132','#b8efff',2),
    bin(48,'Плавает',mint),bin(312,'Тонет',amber),marker,
    rect(114,77,132,66,'#0e729a44',4),
    line('M108 49v91q0 10 12 10h120q12 0 12-10V49M101 49h17M242 49h17',ice,3),
    line('M245 87h-15m15 12h-8m8 12h-15m15 12h-8',ink,1.8));
  return {svg,update(mat,state){
    (cubes[mat]??cubes.wood).forEach((color,i)=>block.children[i].setAttribute('fill',color));
    svg.dataset.state=state;
    svg.dataset.material=mat;
    svg.setAttribute('aria-label',state==='float'?'Кубик плавает у поверхности.':state==='sink'?'Кубик опустился на дно.':state==='binFloat'?'Кубик в отсеке «Плавает».':state==='binSink'?'Кубик в отсеке «Тонет».':'Кубик над водой.');
  }};
}

export function pendulumVisual(){
  const svg=screen('Положение маятника в центре.','0 0 320 147');
  const arm=group({class:'pendulum-visual-arm'},line('M0 0v85',ice,2.5),
    circle(0,90,16,gold),circle(-4,85,5,'#fff4c7'),circle(0,0,6,steel),circle(0,0,3,ink));
  svg.append(rect(109,7,102,14,steel,5),rect(134,11,52,15,edge,5),
    line('M86 78Q160 164 234 78','#48678a',2));
  for (const degrees of [40,0,-40]){
    const guide=line('M0 0v90','#537197',1.2);
    guide.setAttribute('stroke-dasharray','3 5');
    svg.append(at(160,21,group({transform:'rotate('+degrees+')'},guide,circle(0,90,12,'#325274'))));
  }
  svg.append(at(160,21,arm));
  return {svg,position(p){
    arm.style.transform='rotate('+({left:40,middle:0,right:-40}[p]??0)+'deg)';
    svg.setAttribute('aria-label','Положение маятника '+({left:'слева',middle:'в центре',right:'справа'}[p]??'в центре')+'.');
  }};
}

export function mazeVisual(blocked) {
  const desc='Два ряда по три клетки. Старт внизу слева, выход внизу справа. Между рядами можно перейти слева и справа. ';
  const svg=screen(desc+(blocked?'Нижняя средняя клетка закрыта.':'Оба ряда открыты.'),'0 0 360 166');
  const x=[54,180,306], y=[42,124];
  const top='M54 124V42H306V124', bottom='M54 124H306';
  svg.append(line(top,edge,24),line(bottom,edge,24),line(top,'#487295',2),line(bottom,blocked?'#c16f50':'#487295',2));
  for(const px of x) for(const py of y) svg.append(at(px,py,circle(0,0,21,steel),circle(0,0,19,edge),circle(0,0,7,'#86a8c4')));
  if (blocked) svg.append(at(180,124,circle(0,0,21,'#fd936b'),circle(0,0,18,'#5c2631'),line('M-7 -7l14 14m0-14L-7 7','#ffb18a',4)));
  svg.append(at(306,124,circle(0,0,22,mint),circle(0,0,19,'#155358'),line('M-7 12V-12l16 6-16 6',mint,3)));
  const trail=node('polyline',{points:'54,124',fill:'none',stroke:amber,'stroke-width':5,'stroke-linecap':'round','stroke-linejoin':'round'});
  const bot=group({class:'maze-bot'},gameBot());
  svg.append(trail,bot);
  function paint([col,row],path){
    bot.style.transform='translate('+x[col]+'px,'+y[row]+'px)';
    trail.setAttribute('points',path.map(([px,py])=>x[px]+','+y[py]).join(' '));
  }
  paint([0,1],[[0,1]]);
  return {svg,paint};
}

export function rulerVisual(){
  const svg=screen('Линейка от 0 до 90 сантиметров, деления через 10 сантиметров.','0 0 360 113');
  const xpos=cm=>18+324*(cm/90);
  svg.append(rect(1,56,358,53,edge,9),line('M18 57H342',ice,3));
  for(let mark=0;mark<=90;mark+=2){
    svg.append(line('M'+xpos(mark)+' 58v'+(mark%10?8:18),mark%10?'#7898bb':ice,mark%10?1:2));
    if(! (mark%10)) svg.append(label(xpos(mark),97,mark,'#eff8ff',14));
  }
  function place(index,distance,mark){
    const x=xpos(mark);
    const color=index?amber:mint;
    const pin=at(x,0,group({class:'ruler-pin','data-flag':index+1},
      line('M0 8V56',color,2.4),path(x>300?'M0 8l-22 9 22 9Z':'M0 8l22 9-22 9Z',color)));
    const ball=circle(xpos(distance),47,8,color);
    ball.classList.add('ruler-ball');
    ball.style.setProperty('--roll-from',-(xpos(distance)-xpos(0))+'px');
    svg.append(ball,pin);
    svg.setAttribute('aria-label',svg.getAttribute('aria-label')+' Флажок '+(index+1)+' на '+mark+' см.');
  }
  return {svg,place};
}
