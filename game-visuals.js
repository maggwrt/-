const ns='http://www.w3.org/2000/svg';
export function svgNode(tag,attrs={},text=''){
 const e=document.createElementNS(ns,tag);
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
 if(text)e.textContent=text;
 return e;
}
const rect=(x,y,w,h,fill,rx=0)=>svgNode('rect',{x,y,width:w,height:h,fill,rx});
const circle=(cx,cy,r,fill)=>svgNode('circle',{cx,cy,r,fill});
const path=(d,fill,stroke,width=1)=>svgNode('path',{d,fill,stroke:stroke??'none','stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'});
const g=(attrs,...children)=>{const n=svgNode('g',attrs);n.append(...children);return n;};
export function screen(name,size='0 0 360 128'){
 const svg=svgNode('svg',{viewBox:size,role:'img','aria-label':name,class:'game-image'});
 return svg;
}
export function gameBot(){
 const head=rect(-12,-16,24,17,'#e8f4e3',6);
 return g({class:'game-robot-body'},
  path('M0 -16v-6','none','#47866e',2.4),circle(0,-23,2,'#efc477'),
  rect(-7,1,14,9,'#65aa90',4),head,rect(-9,-12,18,10,'#214749',4),
  circle(-3.7,-8,1.3,'#c7f5ae'),circle(3.7,-8,1.3,'#c7f5ae'),
  path('M-3 -5q3 2 6 0','none','#c7f5ae',.7));
}
export function safeVisual(){
 const svg=screen('Сейф закрыт.','0 0 136 120');svg.classList.add('safe-image');
 const knob=g({},circle(0,0,14,'#2d6d5f'),circle(0,0,9,'#daf0c3'),path('M0 -5v5h5','none','#326153',2));
 knob.setAttribute('transform','translate(44 50)');
 const door=g({class:'safe-door'},
  rect(29,23,78,59,'#81b5a6',6),rect(35,29,66,47,'#457f72',5),knob,
  rect(63,40,32,20,'#153f3d',5),svgNode('text',{x:79,y:54,'text-anchor':'middle',fill:'#e5f9ac','font-size':11,'font-weight':800,'data-part':'lcd'},'••'));
 const badge=g({class:'safe-contents'},path('M54 48l14-10 14 10v19l-14 8-14-8z','#f0c66f'),path('M62 58l4 4 8-9','none','#6e5429',2.5));
 svg.append(rect(5,96,126,9,'#cadfcf',5),rect(16,12,104,82,'#1c4d48',13),
  rect(23,18,90,68,'#376d61',9),rect(29,23,78,59,'#123835',6),badge,door);
 let timer;
 return {svg,tryCode(value,ok){
  clearTimeout(timer);
  svg.querySelector('[data-part=lcd]').textContent=value+'°';
  if(ok){svg.dataset.state='open';svg.setAttribute('aria-label','Сейф открыт. Код '+value+'°.');}
  else{
   svg.dataset.state='wrong';svg.setAttribute('aria-label','Сейф закрыт: неверный код '+value+'°.');
   timer=setTimeout(()=>{if(svg.isConnected&&svg.dataset.state==='wrong')delete svg.dataset.state;},360);
  }
 },dispose(){clearTimeout(timer);}};
}
export function boatVisual(){
 const svg=screen('Лодка на воде, без груза.');
 const deck=g({class:'boat-deck'},path('M73 56H287L263 89H98Z','#4a8979','#23584d',2.5),
  path('M91 68H272M97 75H268','none','#b5d8a1',3));
 const battery=g({class:'boat-battery'},rect(130,29,47,26,'#edc16e',4),rect(144,25,17,5,'#3b5f55',2),path('M155 33l-7 10h7l-4 9 10-12h-8z','#775022'));
 const map=g({class:'boat-map'},rect(184,31,45,24,'#ecd4a7',4),path('M194 36l8 3 8-3 9 3v10l-9-3-8 3-8-3z','none','#46715f',1.8));
 deck.append(battery,map);
 svg.append(rect(0,0,360,128,'#e6f4ec',14),circle(299,25,12,'#efcf83'),
  path('M0 81q65-12 120 0t120 0t120 0v47H0z','#9cd1cd'),deck,
  path('M0 98q65-12 120 0t120 0t120 0v30H0z','#82bfbf'));
 return {svg,update(chosen,over,depart=false){
  battery.dataset.visible=String(chosen.has('battery'));map.dataset.visible=String(chosen.has('map'));
  svg.dataset.state=depart?'departed':over?'over':'ready';
  svg.setAttribute('aria-label',depart?'Лодка отправилась с батареей и картой.':over?'Лодка просела под грузом.':'Лодка на воде. '+(chosen.size?'Ящиков на борту: '+chosen.size+'.':'Без груза.'));
 }};
}
export function cupsVisual(){
 const svg=screen('Контрольный стакан.','0 0 340 117');
 function cup(x,temp,compare){
  const water=rect(x+15,54,55,33,temp>=50?'#eeb570':'#90c9cf',4);
  const c=g({class:compare?'game-cup-comparison':'game-cup-base'},
   path('M'+(x+10)+' 36h65l-7 55h-51z','#f4f9ef','#5c8d86',2),water,
   g({class:'cup-sugar'},rect(x+36,59,12,12,'#fff9e4',2),rect(x+47,69,9,10,'#fff6d6',2)));
  if(temp>=50)c.append(path('M'+(x+31)+' 30q-5-8 1-15m14 15q-5-8 1-15','none','#a77549',2));
  else c.append(path('M'+(x+34)+' 23h18m-9-9v18','none','#448e96',2));
  return c;
 }
 return {svg,update(base,next,a,b){
  svg.replaceChildren(rect(0,0,340,117,'#f8f2de',12),rect(24,92,292,5,'#cfb982',3),cup(next?48:128,base.temperature,false));
  if(next)svg.append(cup(207,next.temperature,true),
   svgNode('text',{x:90,y:108,'text-anchor':'middle',fill:'#30433b','font-size':12,'font-weight':700},String(a)),
   svgNode('text',{x:249,y:108,'text-anchor':'middle',fill:'#30433b','font-size':12,'font-weight':700},String(b)));
  svg.dataset.state=next?'compare':'base';
  if(next){
   const times=[a,b].map(x=>Number(String(x).split(' ')[0].replace(',','.')));
   const max=Math.max(...times);
   if(Number.isFinite(max)&&max>0)svg.querySelectorAll('.cup-sugar').forEach((el,i)=>el.style.setProperty('--sugar-time',(450+900*times[i]/max)+'ms'));
  }
  svg.setAttribute('aria-label',next?'Сравнение модели: '+a+' и '+b+'.':'Контрольный стакан: '+base.temperature+' °C.');
 }};
}
const cubes={wood:['#c9965f','#ad7747','#e7b779'],plastic:['#54a98d','#32796c','#86c8a9'],metal:['#a8c0c6','#789ea8','#c0d7de']};
export function tankVisual(){
 const svg=screen('Кубик над водой.');
 const block=g({class:'tank-cube'},path('M-14 -7l14-8 15 8v17L0 18l-14-8z','#c9965f'),
  path('M-14 -7L0 1l15-8L0-15z','#e7b779'),path('M0 1l15-8v17L0 18z','#ad7747'));
 const marker=g({transform:'translate(180 26)'},block);
 svg.append(rect(0,0,360,128,'#eafaef',14),rect(113,44,134,74,'#b7dfdd',10),
  rect(120,63,120,49,'#87bfca',6),path('M120 63h120','none','#518f9d',2),
  path('M17 76h62l-6 28H23z','#8dc5aa','#517962',2),
  path('M281 76h62l-6 28h-50z','#dca572','#8c633e',2),
  svgNode('text',{x:48,y:118,fill:'#315f4d','font-size':11,'font-weight':700,'text-anchor':'middle'},'Плавает'),
  svgNode('text',{x:312,y:118,fill:'#704a27','font-size':11,'font-weight':700,'text-anchor':'middle'},'Тонет'),
  marker,
  path('M115 48v62q0 7 9 7h112q9 0 9-7V48','none','#5a8b86',2));
 return {svg,update(mat,state){
  (cubes[mat]??cubes.wood).forEach((color,i)=>block.children[[0,2,1][i]].setAttribute('fill',color));
  svg.dataset.state=state;
  svg.setAttribute('aria-label',state==='float'?'Кубик плавает у поверхности.':state==='sink'?'Кубик опустился на дно.':state==='binFloat'?'Кубик в отсеке «Плавает».':state==='binSink'?'Кубик в отсеке «Тонет».':'Кубик над водой.');
 }};
}
export function pendulumVisual(){
 const svg=screen('Положение маятника: в центре.','0 0 300 105');
 const arm=g({transform:'translate(150 17)'},g({class:'pendulum-visual-arm'},path('M0 0v55','none','#42645f',3),circle(0,59,11,'#cc8450')));
 svg.append(rect(0,0,300,105,'#eaf3df',13),rect(116,12,68,7,'#5d927d',3),
  path('M96 76q54 39 108 0','none','#a9c5a5',1.5),arm);
 return {svg,position(p){
  arm.firstElementChild.setAttribute('transform','rotate('+({left:38,middle:0,right:-38}[p]??0)+')');
  svg.setAttribute('aria-label','Положение маятника: '+({left:'слева',middle:'в центре',right:'справа'}[p]??'в центре')+'.');
 }};
}
export function reduced(){
 return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}
