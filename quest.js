/** A short playable mission first. The original, longer missions remain as "level two". */
export const quests={
 1:{name:'Обнови рекорд!',goal:'На табло ЛУМЫ должен остаться самый дальний бросок.',first:'Брось мяч дважды с одной скоростью, но под разными углами.',pick:['Угол 25°','Угол 45°'],settings:[{speed:12,angle:25},{speed:12,angle:45}],hint:'Не меняй скорость: тогда можно сравнить углы.',predict:['Улетит недалеко.','Улетит далеко.','Дальность будет примерно такой же.'],win:'Табло хранит лучший результат, а не последний.'},
 2:{name:'Переправа для робота',goal:'Перевези полезные вещи, но не перегрузи лодку.',first:'Испытай лодку с двумя наборами веса.',pick:['Груз 70 г','Груз 100 г'],settings:[{shape:'boat',width:6,cargo:70},{shape:'boat',width:6,cargo:100}],hint:'Ширину лучше оставить одинаковой.',predict:['Лодка удержит груз.','Вода поднимется до края.','Лодка утонет.'],win:'Груз можно проверить по данным, прежде чем отправить лодку.'},
 3:{name:'ЛУМА, не считай дважды!',goal:'Почини счётчик: он путает движение туда с полным движением туда и обратно.',first:'Запусти маятник с короткой, а затем с длинной нитью.',pick:['Нить 0,5 м','Нить 1 м'],settings:[{length:.5,mass:150,place:'earth'},{length:1,mass:150,place:'earth'}],hint:'Оставь тот же груз на Земле.',predict:['Будет качаться быстро.','Будет качаться медленно.','Темп почти не изменится.'],win:'Программа считает повтор одного и того же события.'},
 4:{name:'Передай секретный пиксель',goal:'Открой приёмник и дострой знак, который ЛУМА передал цифрами.',first:'Получите тень: поставьте фигурку близко к лампе, а потом отодвиньте.',pick:['Фигурка ближе','Фигурка дальше'],settings:[{figure:25,screen:100},{figure:50,screen:100}],hint:'Стену пока не двигай.',predict:['Тень будет больше фигурки.','Тень будет такого же размера.','Тень будет меньше фигурки.'],win:'Цифра 1 включает тёмную клетку. Так из цифр получается изображение.'},
 5:{name:'Разгадай запись с кухни',goal:'Найди две кружки, по которым ЛУМА сможет проверить, что меняет температура.',first:'Проверь воду двух температур. Пока не размешивай.',pick:['Холодная: 20 °C','Тёплая: 60 °C'],settings:[{temperature:20,mixing:'no'},{temperature:60,mixing:'no'}],hint:'Здесь условное время, а не настоящие секунды.',predict:['Во втором стакане быстрее.','В стакане для сравнения быстрее.','В обоих одинаково.'],win:'Чтобы проверить одну причину, сравнивай записи, где изменилось только одно условие.'},
 6:{name:'Успей к верхней галерее',goal:'Отправь ЛУМУ по самому быстрому открытому маршруту.',first:'Запусти модель со ступенями в движении, затем останови их.',pick:['Ступени едут','Ступени стоят'],settings:[{belt:.5,runnerA:1.2,runnerB:1.2},{belt:0,runnerA:1.2,runnerB:1.2}],hint:'Участники начинают одновременно.',predict:['Первым будет А.','Первым будет Б.','Финишируют одновременно.'],win:'Если для пути нет результата, программа не принимает его за ноль.'},
 9:{name:'Перехитри сортировщика',goal:'Найди кубик, который опровергнет правило робота «большие — тонут».',first:'Опусти в воду два больших кубика из разных материалов.',pick:['Большая сосна','Большой алюминий'],settings:[{material:'wood',edge:7},{material:'metal',edge:7}],hint:'У обоих одно ребро: 7 см.',predict:['Кубик будет плавать.','Кубик утонет.'],win:'Одного верного контрпримера достаточно, чтобы опровергнуть утверждение «все».'},
 10:{name:'Нарисуй карту остановок',goal:'Покажи ЛУМЕ на графике, где остановится шарик после горки.',first:'Сделай два запуска с разной высотой. Мерь путь только от конца желоба.',pick:['Горка 1 см','Горка 3 см'],settings:[{height:1},{height:3}],hint:'Шарик и стол одинаковые.',predict:['Шарик прокатится недалеко.','Шарик прокатится далеко.','Путь будет примерно таким же.'],win:'График связывает высоту, которую меняли, и путь, который измеряли.'}
};
const el=(tag,val='',cls='')=>{
 const n=document.createElement(tag);if(val)n.textContent=val;if(cls)n.className=cls;return n;
};
const makeButton=(label,fn,cls='quest-choice')=>{
 const n=el('button',label,cls); n.type='button';n.onclick=fn;return n;
};
const reading=(t,label)=>String(t?.measurements?.find(v=>v.label===label)?.value??'');
const num=(t,label)=>{
 const m=reading(t,label).match(/^[-\d.,]+/);return m?Number(m[0].replace(',','.')):NaN;
};
const rub=n=>Number(n.toFixed(2)).toLocaleString('ru-RU');
const eventLabel=['Центр →','Край справа','← Центр','Край слева','Центр →'];
const cap=(t,study)=>({t,study});
const chronological=rows=>rows.map((t,i)=>cap(t,i+1)).filter(x=>x.t.settings);
function lastPair(rows,predicate){
 for(let j=rows.length-1;j>0;j--)for(let i=j-1;i>=0;i--)if(predicate(rows[i].t.settings,rows[j].t.settings))return [rows[i],rows[j]];
 return [];
}
export function readyFor(id,trials){
 const r=chronological(trials);
 if(id===1)return lastPair(r,(a,b)=>a.speed===b.speed&&a.angle!==b.angle);
 if(id===2)return r.filter(x=>x.t.settings.shape==='boat'&&x.t.settings.cargo>0&&reading(x.t,'Результат')==='плавает').slice(-1);
 if(id===3)return r.slice(-1);
 if(id===4)return r.filter(x=>num(x.t,'Высота тени')>0).slice(-1);
 if(id===5){
  const pair=lastPair(r,(a,b)=>a.mixing===b.mixing&&a.temperature!==b.temperature);
  return pair.sort((a,b)=>a.t.settings.temperature-b.t.settings.temperature);
 }
 if(id===6)return r.slice(-1);
 if(id===9)return r.filter(x=>Number(x.t.settings.edge)>=6).slice(-6);
 return lastPair(r,(a,b)=>a.height!==b.height).sort((a,b)=>a.t.settings.height-b.t.settings.height);
}
export function mountQuest(host,id,{trials,complete,preset,compute}){
 const q=quests[id], rows=readyFor(id,trials), feedback=el('p','','quest-response');feedback.setAttribute('role','status');
 const card=el('div','','quest-play');host.append(card);
 const choices=(items,handler)=>{
  const box=el('div','','quest-choices');
  items.forEach(item=>box.append(makeButton(item.label,event=>handler(item,event.currentTarget))));
  card.append(box);return box;
 };
 const show=(text,good=false)=>{feedback.textContent=text;feedback.dataset.good=good?'yes':'no';};
 const finish=(summary,artifact)=>{
  show('Готово! '+q.win,true);
  complete({summary,artifact:{...artifact,mode:'guided',trials:rows.map(r=>r.study)}});
 };
 const ask=prompt=>{card.append(el('h3',prompt));};
 const metrics=(...lines)=>{
  const box=el('div','','quest-metrics');
  lines.forEach(([label,value])=>{const cell=el('div','','quest-metric');cell.append(el('span',label),el('strong',value));box.append(cell);});
  card.append(box);
 };
 const train=()=>{
  ask('Сначала нужны данные');
  card.append(el('p',q.first),el('p','Нажми карточку, чтобы поставить настройки. Потом выбери прогноз и запусти опыт.'));
  if(id===1||id===5||id===10)card.append(el('p','Для этой игры нужны оба разных запуска.'));
  choices(q.pick.map((label,i)=>({label,i})),x=>preset(x.i));
 };
 if(!rows.length){train();return;}
 if(id===1){
  const [a,b]=rows, n1=num(a.t,'Дальность'), n2=num(b.t,'Дальность');
  if(![n1,n2].every(Number.isFinite)){train();return;}
  ask('Пришёл новый результат. Что делать с рекордом?');
  metrics(['Рекорд · '+a.t.settings.angle+'°',rub(n1)+' м'],['Новый бросок · '+b.t.settings.angle+'°',rub(n2)+' м']);
  choices([{label:'Оставить рекорд',key:'old'},{label:'Заменить рекорд',key:'new'},{label:'Запомнить оба угла',key:'both'}],x=>{
   const want=n1===n2?'both':n1>n2?'old':'new';
   if(x.key!==want){show('Сравни метры. Если расстояния равны, сохраняем оба угла.');return;}
   finish('На табло сохранена дальность '+rub(Math.max(n1,n2))+' м.',{meters:[n1,n2],decision:want});
  });
 }else if(id===2){
  const max=Number(rows[0].t.settings.cargo);
  const items=[['🔋 Батарея',.5,4],['🪢 Трос',.4,3],['📡 Антенна',.8,5]].map(([label,share,points])=>({label,weight:Math.round(max*share),points}));
  const pack=new Set();
  ask('Собери набор с наибольшей пользой');
  metrics(['Лодка удержала в опыте',max+' г']);
  const meter=el('output','Пока в лодке 0 г · 0 очков','quest-meter');meter.setAttribute('aria-live','polite');
  const deck=el('div','','quest-deck');deck.setAttribute('aria-hidden','true');
  deck.append(el('span','Пустая лодка'));
  const sums=()=>[...pack].reduce(([m,p],x)=>[m+x.weight,p+x.points],[0,0]);
  choices(items.map(x=>({...x,label:x.label+' · '+x.weight+' г · +'+x.points})),(x,node)=>{
   if(pack.has(x))pack.delete(x);else pack.add(x);node.setAttribute('aria-pressed',String(pack.has(x)));
   const [m,p]=sums();meter.textContent='В лодке '+m+' из '+max+' г · '+p+' очков'+(m>max?' · перевес!':'');meter.dataset.over=String(m>max);deck.dataset.over=String(m>max);
   const freight=[...pack].map(item=>el('span',item.label,'quest-freight'));
   deck.replaceChildren(...(freight.length?freight:[el('span','Пустая лодка')]));show('');
  }).querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed','false'));
  card.append(deck,meter,makeButton('Отправить лодку',()=>{
   const [m,p]=sums();if(m>max||p!==7){show(m>max?'Сними что-нибудь. Вес больше того, что проверили в опыте.':'Есть набор с большей пользой. Сложи очки двух лёгких вещей.');return;}
   finish('Лодка отправлена с грузом '+m+' г и '+p+' очками пользы.',{mass:m,points:p,limit:max});
  },'quest-check'));
 }else if(id===3){
  ask('Нажми «Плюс один» только после полного качания');
  card.append(el('p','Начинаем в центре, груз едет вправо. После какого события он снова окажется в центре и движется вправо?'));
  let tick=0;
  const swing=el('div','','quest-swing'), arm=el('span','','quest-arm');swing.setAttribute('aria-hidden','true');swing.append(arm);
  const frame=el('p','Старт: '+eventLabel[0],'quest-event');frame.setAttribute('aria-live','polite');
  const next=makeButton('Следующее положение',()=>{
   if(tick<4)tick++;frame.textContent=eventLabel[tick];arm.style.setProperty('--tilt',[0,-35,0,35,0][tick]+'deg');
   next.disabled=tick===4;show('');
  });
  card.append(swing,frame,next,makeButton('Плюс один',()=>{
   if(tick!==4){show('Груз ещё не вернулся в центр в том же направлении. Нажми «Следующее положение».');return;}
   const ten=reading(rows[0].t,'Десять колебаний');
   finish('Счётчик прибавляет единицу при возвращении в центр вправо. В опыте 10 качаний заняли '+ten+'.',{countAt:tick,forTen:ten});
  },'quest-check'));
 }else if(id===4){
  const height=num(rows[0].t,'Высота тени');
  const n=3;
  // Same fixed display frame for all experiments: tall shadows fill more rows.
  const tall=height>=25;
  const target=tall?[0,1,0,0,1,0,0,1,0]:[0,0,0,0,1,0,0,1,0];
  const cells=new Array(9).fill(0);
  ask('Включи на приёмнике клетки с цифрой 1');
  metrics(['Тень из вашего опыта',rub(height)+' см']);
  card.append(el('p','От ЛУМЫ пришёл значок тени. 1 = тёмная клетка, 0 = светлая.'));
  const zone=el('div','','quest-raster'), code=el('div','','quest-pixels'), pixels=el('div','','quest-pixels');
  target.forEach((v,i)=>{code.append(el('span',String(v)));const b=makeButton('0',()=>{
   cells[i]=1-cells[i];b.textContent=String(cells[i]);b.setAttribute('aria-pressed',String(Boolean(cells[i])));
  });b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','Строка '+(Math.floor(i/n)+1)+', клетка '+(i%n+1));pixels.append(b);});
  const packet=el('div'), receiver=el('div');
  packet.append(el('strong','Код ЛУМЫ','quest-raster-label'),code);
  receiver.append(el('strong','Твой экран','quest-raster-label'),pixels);
  zone.append(packet,receiver);card.append(zone,makeButton('Принять знак',()=>{
   if(!cells.every((v,i)=>v===target[i])){show('Сравни клетки по строкам слева направо. Тёмными должны стать только единицы.');return;}
   finish('Передали знак тени 3 × 3 без ошибок.',{raster:target,height});
  },'quest-check'));
 }else if(id===5){
  const [a,b]=rows;
  ask('Повар перепутал строки. Где менялась только температура?');
  const text=x=>x.temperature+' °C · '+(x.mixing==='yes'?'мешали':'не мешали');
  const {temperature,mixing}=b.t.settings;
  metrics(['Первая кружка',text(a.t.settings)]);
  choices([{label:text({temperature,mixing:mixing==='yes'?'no':'yes'}),ok:false},{label:text({temperature:a.t.settings.temperature,mixing}),ok:false},{label:text(b.t.settings),ok:true}],x=>{
   if(!x.ok){show('Выбери другую температуру, но такое же размешивание.');return;}
   const times=rows.map(r=>reading(r.t,'Второй стакан'));
   finish('При одной и той же настройке размешивания модель показала '+times.join(' и ')+'.',{times});
  });
 }else if(id===6){
  const row=rows[0].t;
  const a=num(row,'Время А'), b=num(row,'Время Б'), walk=22;
  const paths=[['🟦 Эскалатор А',a],['🟧 Эскалатор Б',b],['👣 Пеший обход',walk]];
  const best=Math.min(...paths.map(([,v])=>Number.isFinite(v)?v:Infinity));
  ask('Выбери самый быстрый доступный путь');
  card.append(el('p','Время обхода задано в игре. Если несколько путей одинаково быстрые, подойдёт любой из них.'));
  choices(paths.map(([name,v])=>({label:name+' · '+(Number.isFinite(v)?rub(v)+' с':'не довезёт до верха'),name,v})),x=>{
   if(x.v!==best){show(Number.isFinite(x.v)?'Есть доступный путь с меньшим временем.':'Этот путь не доведёт ЛУМУ до галереи. Сравни оставшиеся времена.');return;}
   finish(x.name+' · '+rub(x.v)+' с. Выбран самый быстрый доступный путь.',{path:x.name,time:x.v});
  });
 }else if(id===9){
  ask('Какой опыт ломает правило «большие — тонут»?');
  const mat={wood:'Сосна',plastic:'Полипропилен',metal:'Алюминий'};
  choices(rows.map(x=>({label:'Опыт '+x.study+' · '+mat[x.t.settings.material]+' '+x.t.settings.edge+' см · '+reading(x.t,'Результат').split(':')[0],row:x})),x=>{
   if(!reading(x.row.t,'Результат').startsWith('плавает')){show('Этот большой кубик действительно утонул. Ищи большой кубик, который плавал.');return;}
   finish('Опыт №'+x.row.study+' опровергает правило: большой кубик не утонул.',{counterexample:x.row.study});
  });
  card.append(el('p','Нет подходящего опыта? Возьми большой кубик из сосны и опусти его в воду.','small'));
  card.append(makeButton('Настроить большую сосну',()=>preset(0)));
 }else{
  const [a,b]=rows;
  ask('Что стояло под графиком, пока ЛУМА не потеряла подпись?');
  const points=rows.map(r=>({x:r.t.settings.height,y:num(r.t,'Путь по столу')}));
  if(!points.every(p=>Number.isFinite(p.y))){train();return;}
  const chart=el('div','','quest-chart');
  const max=Math.max(...points.map(p=>p.y));
  points.forEach(p=>{const col=el('div','','quest-column'),bar=el('span',rub(p.y)+' см');bar.style.height=(38+p.y/max*90)+'px';col.append(bar,el('strong',p.x+' см'));chart.append(col);});
  card.append(chart);
  choices([{label:'Номер запуска',ok:false},{label:'Высота горки',ok:true},{label:'Путь по столу',ok:false}],x=>{
   if(!x.ok){show('Посмотри, что ЛУМА задаёт перед запуском. Путь получается после запуска, его показывают столбики.');return;}
   finish('Подписали график: внизу высота горки, над столбиками путь по столу.',{points});
  });
 }
 card.append(feedback);
}
