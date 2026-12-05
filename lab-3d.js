import * as T from './assets/vendor/three.module.min.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const blue=0x5169e5, coral=0xea8965, ink=0x293d62, green=0x75b49b;
const V=(x,y,z=0)=>new T.Vector3(x,y,z);
const mix=(a,b,t)=>a+(b-a)*t;
const mat=(color,opacity=1)=>new T.MeshStandardMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1,roughness:.65});
const flat=(color,opacity=1)=>new T.MeshBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1,side:T.DoubleSide});
function mesh(group,g,m,x=0,y=0,z=0){const v=new T.Mesh(g,m);v.position.set(x,y,z);group.add(v);return v;}
function box(g,m,w,h,d,x,y,z=0){return mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);}
function ball(g,m,r,x,y,z=0){return mesh(g,new T.SphereGeometry(r,20,14),m,x,y,z);}
function rod(g,m,a,b,r=.04){const v=mesh(g,new T.CylinderGeometry(r,r,a.distanceTo(b),10),m);v.position.copy(a).lerp(b,.5);v.quaternion.setFromUnitVectors(V(0,1),b.clone().sub(a).normalize());return v;}
function line(g,color,pts,opacity=1){const l=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color,opacity,transparent:opacity<1}));g.add(l);return l;}
function group(g,x=0,y=0,z=0){const q=new T.Group();q.position.set(x,y,z);g.add(q);return q;}
const slate=0x284456, metal=0x829caf, brass=0xe6b95d, violet=0x6a66b9, chalk=0xdce9e7;
function cylinder(g,m,top,bottom,h,x,y,z=0){return mesh(g,new T.CylinderGeometry(top,bottom,h,28),m,x,y,z);}
function ring(g,m,r,t,x,y,z=0){const v=mesh(g,new T.TorusGeometry(r,t,8,36),m,x,y,z);v.rotation.x=-Math.PI/2;return v;}
function badge(g,caption,x,y,z,w=1.5,color='#345967',ground=false){
 const c=document.createElement('canvas');c.width=416;c.height=100;const q=c.getContext('2d');if(!q)return;
 const rounded=(x,y,w,h,r)=>{q.beginPath();if(q.roundRect)q.roundRect(x,y,w,h,r);else q.rect(x,y,w,h);q.fill();};
 q.fillStyle='#153341';rounded(2,2,412,96,23);
 q.fillStyle=color;rounded(15,18,8,64,4);
 q.font='700 36px system-ui, sans-serif';q.fillStyle='#f1f8f2';q.textAlign='center';q.textBaseline='middle';q.fillText(caption,218,50,365);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const v=mesh(g,new T.PlaneGeometry(w,w*.24),new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,depthWrite:false}),x,y,z);
 if(ground)v.rotation.x=-Math.PI/2;
}
function platform(g,w,d,y){
 box(g,mat(slate),w+.18,.29,d+.18,0,y-.20);
 box(g,mat(0x9caea8),w,.15,d,0,y);
 for(const x of [-w*.40,w*.40])for(const z of [-d*.37,d*.37])box(g,mat(ink),.48,.18,.43,x,y-.41,z);
}
function surface(g,w=10,d=5){
 platform(g,w,d,-.10);
 const grid=[];
 for(let x=Math.ceil(-w/2);x<w/2;x+=.5)grid.push(V(x,-.018,-d/2+.18),V(x,-.018,d/2-.18));
 for(let z=Math.ceil(-d/2);z<d/2;z+=.5)grid.push(V(-w/2+.18,-.018,z),V(w/2-.18,-.018,z));
 g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(grid),new T.LineBasicMaterial({color:0xe9f0e2,transparent:true,opacity:.37})));
}
function water(g,x,w,d){
 platform(g,w,d,-1.30);
 const edge=mat(metal), panel=mat(0x7bb3c2,.17);
 panel.side=T.DoubleSide;
 for(const i of [-1,1]){
  box(g,edge,w+.10,.07,.07,x,0,i*d/2);
  box(g,edge,.07,.07,d,x+i*w/2,0);
  mesh(g,new T.PlaneGeometry(w,1.20),panel,x,-.62,i*d/2);
  const end=mesh(g,new T.PlaneGeometry(d,1.20),panel,x+i*w/2,-.62);end.rotation.y=Math.PI/2;
  for(const z of [-d/2,d/2])box(g,edge,.075,1.23,.075,x+i*w/2,-.61,z);
 }
 const reservoir=box(g,mat(0x58abcf,.33),w-.07,1.17,d-.07,x,-.59);
 reservoir.renderOrder=1;reservoir.material.roughness=.24;
 for(const z of [-d/2+.01,d/2-.01])line(g,0x46edce,[V(x-w/2+.12,0,z),V(x+w/2-.12,0,z)],.72);
 for(let i=0;i<6;i++)box(g,flat(0x79f0db),.18,.018,.019,w/2-.3,-i*.18,d/2+.036);
}
function flag(g,x,z,text,color){rod(g,mat(slate),V(x,.02,z),V(x,.50,z),.025);badge(g,text,x,.52,z,1.44,color);}
const localNumber=x=>Number(String(x??'').match(/[\d\s,.-]+/)?.[0]?.replace(/\s/g,'').replace(',','.'));
const measure=(t,i)=>localNumber(t.measurements[i]?.value);
const steady=(f,seconds=4)=>({frame:f,seconds});

const models={
 1(g,s,t){surface(g);const a=Number(s.angle)*Math.PI/180,v=Number(s.speed),vx=a>=Math.PI/2-1e-8?0:v*Math.cos(a),vy=v*Math.sin(a),duration=2*vy/9.81;
   const scale=Math.min(.57,8/Math.max(1,measure(t,0)),3.45/Math.max(1,measure(t,1)));
   const point=p=>{const time=duration*p;return V(-4.2+vx*time*scale,.19+Math.max(0,vy*time-4.905*time*time)*scale);};
   line(g,0xfe7443,Array.from({length:65},(_,i)=>point(i/64)),.92);
   for(let i=0;i<=8;i++){const x=-4.2+i*.97;box(g,flat(0xe4b65f),.027,.007,i%2?.14:.24,x,.014,.85);}
   box(g,mat(slate),8.43,.026,.29,0,.001,.87);
   flag(g,-4.2,-.78,'СТАРТ','#5aecbd');flag(g,point(1).x,.92,'ФИНИШ','#fec077');
   if(point(1).x-point(0).x>.6)line(g,0x305b74,[V(point(0).x,.024,.68),V(point(1).x,.024,.68)],.78);
   for(const p of [point(0),point(1)]){const v=mesh(g,new T.RingGeometry(.19,.25,28),flat(ink),p.x,.025);v.rotation.x=-Math.PI/2;}
   const b=group(g,-4.2,.20), radius=.205;ball(b,mat(coral),radius,0,0);
   ring(b,mat(0xffead5),radius-.008,.012,0,0);const seam=ring(b,mat(0xffead5),radius-.008,.012,0,0);seam.rotation.z=Math.PI/2;
   return steady(p=>{b.position.copy(point(p));b.rotation.z=-p*14;},clamp(duration,1,5));},
 2(g,s,t){water(g,0,9,4.7);const compact=s.shape==='piece',w=Number(s.width)*.32,d=3.6;
   const b=group(g,0,1.3);const skin=mat(0xb07d69);const rim=.68;
   if(compact){const clay=mesh(b,new T.IcosahedronGeometry(.63,1),skin,0,.34);clay.scale.set(1,.68,.78);}
   else{box(b,skin,w,.12,d,0,.06);for(const q of [-1,1]){box(b,skin,.105,rim,d,q*(w-.1)/2,rim/2);box(b,skin,w,rim,.11,0,rim/2,q*(d-.11)/2);}
    for(const q of [-1,1]){box(b,mat(0xe7b18b),.135,.078,d,q*(w-.10)/2,rim);box(b,mat(0xe7b18b),w,.078,.135,0,rim,q*(d-.11)/2);}
    for(let i=0;i<7;i++)box(b,mat(0xc58a6e),w-.20,.035,.042,0,.14,(i-3)*.44);
    const n=Math.ceil(Number(s.cargo)/50);for(let i=0;i<n;i++){const y=.25+.23*Math.floor(i/3),z=(i%3-1)*.48;cylinder(b,mat(slate),.19,.204,.21,0,y,z);ring(b,mat(brass),.161,.012,0,y+.105,z);}}
   badge(g,compact?'ПЛАСТИЛИН':'ИСПЫТАНИЕ ЛОДКИ',0,-.8,2.38,2.25,'#58e2ca');
   const sink=t.measurements[3]?.value==='тонет',depth=sink?-1.17:-(Number(measure(t,0))/(12*Number(s.width)))*rim/3;
   return steady(p=>{b.position.y=mix(.85,depth,Math.min(1,p*1.35));},2.1);},
 3(g,s,t){surface(g);const length=Number(s.length)*1.5,m=Number(s.mass),moon=s.place==='moon',h=3.45;
   const marker=ball(g,mat(moon?0xa9a4bb:0x648eca),.48,3.55,2.10,-.85);marker.material.roughness=1;
   ring(g,flat(moon?0xcfbee8:0x9fdacc),.66,.018,3.55,2.10,-.85).rotation.z=.28;
   badge(g,moon?'ЛУНА':'ЗЕМЛЯ',3.55,1.18,-.45,1.38,moon?'#b8b2f3':'#63e1bc');
   box(g,mat(slate),3.12,.12,2.16,-.76,.08,-.14);box(g,mat(metal),.54,.12,.58,-1.5,.18,-.2);
   for(const z of [-.35,.03])cylinder(g,mat(brass),.057,.06,.05,-1.65,.255,z);
   for(let i=0;i<11;i++)box(g,flat(brass),.028,.006,i===5?.23:.12,-.78+i*.15,.148,.69);
   rod(g,mat(ink),V(-1.5,.05,-.2),V(-1.5,h,-.2),.085);rod(g,mat(ink),V(-1.5,h,-.2),V(0,h,0),.075);
   const p=group(g,0,h);rod(p,mat(ink),V(0,0),V(0,-length),.022);const r=.16+m/3100;ball(p,mat(coral),r,0,-length);ring(p,mat(brass),r*.92,.012,0,-length,0);
   cylinder(p,mat(slate),.06,.06,.075,0,-length+r,0);ball(g,mat(blue),.1,0,h);
   line(g,0x6884b3,[V(.65,h),V(.92,h),V(.92,h-length),V(.65,h-length)],.65);
   badge(g,String(s.length).replace('.',',')+' м',1.45,h-length/2,.12,1.10,'#8fbaf9');
   const period=measure(t,0),duration=clamp(2*period,2,9);
   return steady(f=>{p.rotation.z=Math.PI/18*Math.cos(2*Math.PI*f*duration/period);},duration);},
 4(g,s,t){surface(g);const scale=.052,lx=-4.5,fx=lx+Number(s.figure)*scale,wx=lx+Number(s.screen)*scale,base=.67,fh=10*.17,shade=measure(t,1)*.17;
   const visualScale=Math.min(1,3.5/shade),fig=fh*visualScale,sh=shade*visualScale,zWidth=.30;
   cylinder(g,mat(slate),.43,.5,.13,lx,.065);rod(g,mat(ink),V(lx,0),V(lx,base),.065);
   const shadeHousing=cylinder(g,mat(slate),.29,.17,.31,lx-.16,base);shadeHousing.rotation.z=-Math.PI/2;
   ball(g,flat(0xffc15b),.14,lx,base);flag(g,lx,-1.3,'ЛАМПА','#ffce7e');
   box(g,mat(ink),.48,.1,.76,fx,.05);flag(g,fx,1.25,'ФИГУРКА','#61ddae');
   box(g,mat(green),.19,base+fig,.19,fx,(base+fig)/2);box(g,mat(0x639f88),.12,fig,zWidth,fx,base+fig/2);
   box(g,mat(0xdce9f3),.12,.28+base+sh,4.25,wx,(.28+base+sh)/2);
   const wallH=.28+base+sh;
   for(const q of [-1,1])box(g,mat(slate),.19,wallH,.072,wx,wallH/2,q*2.12);
   box(g,mat(slate),.19,.08,4.30,wx,wallH,0);
   for(let i=0;i<10;i++){const y=.15+i*(wallH-.20)/10;line(g,0x739bb9,[V(wx-.071,y,-1.9),V(wx-.071,y,-1.9+(i%2?.12:.23))],.62);}
   box(g,flat(0x536982),.012,sh,zWidth*Number(s.screen)/Number(s.figure),wx-.069,base+sh/2);
   line(g,0xed9b36,[V(lx,base),V(fx,base+fig),V(wx-.08,base+sh)]);
   line(g,0xed9b36,[V(lx,base),V(wx-.08,base)]);
   return steady(()=>{},0);},
 5(g,s,t){surface(g);const time=[measure(t,0),measure(t,1)],temp=Number(s.temperature),stir=s.mixing==='yes';
   const cups=[];
   for(let i=0;i<2;i++){const x=i===0?-2.25:2.25,q=group(g,x);
    cylinder(q,mat(slate),1.25,1.27,.09,0,.04);
    badge(q,i===0?'20 °С · КОНТРОЛЬ':temp+' °С · ОБРАЗЕЦ',0,.23,1.26,2.45,i===0?'#64cbff':'#ffc17c');
    const glass=mat(0x8bc4e7,.23);glass.side=T.DoubleSide;
    mesh(q,new T.CylinderGeometry(1.11,1.11,2.5,36,1,true),glass,0,1.28);
    mesh(q,new T.CylinderGeometry(1.05,1.05,1.71,34),mat(i===0?0x65bafa:new T.Color().setRGB(.28+temp*.006,.63,.79-temp*.005),.47),0,.87);
    const rim=mesh(q,new T.TorusGeometry(1.11,.033,8,36),mat(ink),0,2.52);rim.rotation.x=Math.PI/2;
    const sugar=box(q,mat(0xfff6de),.73,.73,.73,0,.53);
    for(let j=0;j<7;j++)box(q,flat(0xbde4ec),.018,.024,j%2?.11:.19,1.075,.39+j*.24,.08);
    const spoon=i===1&&stir?group(q,0,.45):null;
    if(spoon){rod(spoon,mat(metal),V(0,.20),V(.42,2.55),.038);const head=ball(spoon,mat(metal),.21,0,.05);head.scale.set(.74,.32,1.25);}
    cups.push({sugar,spoon});}
   return steady(p=>cups.forEach(({sugar,spoon},i)=>{const a=Math.max(0,1-p*Math.max(...time)/time[i]);sugar.visible=a>.02;sugar.scale.setScalar(Math.max(.02,a));if(spoon){spoon.rotation.z=.24*Math.cos(p*33);spoon.rotation.x=.24*Math.sin(p*33);}}),4.6);},
 6(g,s,t){surface(g,10.7,5.6);const z=[-1.25,1.25],colors=[blue,coral],runners=[],steps=[];
   const width=7.6,rise=2.6,start=-3.8,n=18;
   for(let j=0;j<2;j++){const m=mat(colors[j]),rail=mat(ink);const rows=[];
    for(let i=0;i<n;i++)rows.push(box(g,mat(i%2?0xa9bbc7:0xd9e4e9),width/n+.026,.19,1.46,0,.1,z[j]));
    steps.push(rows);
    const beam=box(g,mat(0x526c7c),Math.hypot(width,rise),.15,1.68,0,rise/2-.16,z[j]);beam.rotation.z=Math.atan2(rise,width);
    for(const x of [-2.5,0,2.5]){const y=(x-start)*rise/width;for(const dz of [-.80,.80])rod(g,mat(metal),V(x,0,z[j]+dz),V(x,y+.43,z[j]+dz),.048);}
    badge(g,Number(s.belt)===0?(j===0?'А · СТОП':'Б · СТОП'):(j===0?'А · ВВЕРХ':'Б · ВНИЗ'),-4.25,.25,z[j]+.68,1.65,j===0?'#9cc3fd':'#ffb896');
    rod(g,rail,V(start,.45,z[j]-.8),V(-start,rise+.45,z[j]-.8));
    rod(g,rail,V(start,.45,z[j]+.8),V(-start,rise+.45,z[j]+.8));
    box(g,rail,1,.20,1.48,-start+.5,rise+.04,z[j]);
    const f=group(g,start,.13,z[j]);ball(f,mat(0xf0c6a9),.14,0,.72);rod(f,m,V(0,.25),V(0,.59),.102);box(f,mat(slate),.16,.22,.11,-.08,.46,.08);
    for(const n of [-1,1]){rod(f,m,V(0,.52),V(n*.15,.35,n*.1),.033);rod(f,m,V(0,.29),V(n*.12,.07,n*.085),.036);}runners.push(f);}
   const speed=[Number(s.runnerA)+Number(s.belt),Number(s.runnerB)-Number(s.belt)];
   const slow=Math.max(...speed.map(v=>v>0?24/v:0)),visualSeconds=5; 
   return steady(p=>{for(let j=0;j<2;j++){const pos=clamp(p*slow*speed[j]/24,0,1);runners[j].position.set(start+width*pos,.16+rise*pos,z[j]);
     steps[j].forEach((v,i)=>{const q=((i/n+p*slow*Number(s.belt)/24*(j===0?1:-1))%1+1)%1;v.position.set(start+width*q,.11+rise*q,z[j]);});}},visualSeconds);},
 9(g,s,t){water(g,0,9,4.7);const rho=measure(t,2),size=Number(s.edge)*.22,body=box(g,mat(s.material==='wood'?0xc8945b:rho>1?0x8798ab:green),size,size,size,0,1.36);
   const edge=new T.LineSegments(new T.EdgesGeometry(body.geometry),new T.LineBasicMaterial({color:s.material==='wood'?0x805038:ink,opacity:.64,transparent:true}));body.add(edge);
   for(let i=0;i<3;i++){const y=(i-1)*size*.22;
    line(body,s.material==='wood'?0xa96a49:0xc2d6d7,[V(-size*.37,y,size*.501),V(size*.37,y+size*.03,size*.501)],.64);}
   badge(g,'УРОВЕНЬ ВОДЫ',-2.85,.22,2.32,2.12,'#66ead9');
   const target=rho>1?-1.18+size/2:size*(.5-rho);
   return steady(p=>{body.position.y=mix(1.18+size/2,target,Math.min(1,p*1.25));},2.2);},
 10(g,s,t){surface(g,11,5);const h=Number(s.height),distance=measure(t,0),end=-1.52+distance*.071,top=V(-4.45,.17+h*.40),bottom=V(-1.52,.17);
   cylinder(g,mat(slate),.41,.50,.11,-4.45,.065);
   rod(g,mat(metal),V(-4.45,.11),V(-4.45,top.y+.20),.075);
   box(g,mat(slate),.32,.19,.68,-4.45,top.y-.08);
   const trough=box(g,mat(0x5790b3),top.distanceTo(bottom),.07,.46,(top.x+bottom.x)/2,(top.y+bottom.y)/2-.13);trough.rotation.z=Math.atan2(bottom.y-top.y,bottom.x-top.x);
   box(g,mat(slate),6.1,.022,.28,1.3,.014,.65);
   for(let i=0;i<=40;i++)box(g,flat(i%5===0?0xffd183:0xadcbd0),.014,.009,i%5===0?.19:.09,-1.52+i*.142,.029,.65);
   flag(g,-1.52,-.72,'ОТСЧЁТ','#65d4fd');flag(g,end,.92,'СТОП','#68e6b6');
   for(const z of [-.24,.24])rod(g,mat(blue),V(top.x,top.y-.12,z),V(bottom.x,.055,z),.075);
   const b=ball(g,mat(coral),.16,top.x,top.y);
   const marker=mesh(g,new T.RingGeometry(.13,.21,24),flat(green),end,.018);marker.rotation.x=-Math.PI/2;
   return steady(p=>{if(p<.35)b.position.copy(top).lerp(bottom,(p/.35)**2);else{const q=(p-.35)/.65;b.position.set(mix(bottom.x,end,2*q-q*q),bottom.y,0);}},3.45);}
};
export function showLab3D(host,id,values,trial,onLost){
 let render;
 try{render=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});}
 catch{return null;}
 const world=new T.Scene();world.background=new T.Color(0xe1eae8);world.fog=new T.Fog(0xe1eae8,16,34);
 const view=new T.PerspectiveCamera(36,1,.15,80);
 world.add(new T.HemisphereLight(0xfffcf3,0x798dc3,1.36));
 const lamp=new T.DirectionalLight(0xffefcf,2.55);lamp.position.set(-5.4,8.5,6.6);world.add(lamp);
 const rimLamp=new T.DirectionalLight(0xa1d8ff,1.35);rimLamp.position.set(6,5,-5);world.add(rimLamp);
 render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.17;
 render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;
 lamp.castShadow=true;lamp.shadow.mapSize.set(512,512);Object.assign(lamp.shadow.camera,{left:-7,right:7,top:6,bottom:-6,near:.5,far:23});
 lamp.shadow.bias=-.0002;lamp.shadow.normalBias=.035;
 const floor=mesh(world,new T.PlaneGeometry(200,200),mat(0xd6e2e1),0,-1.63);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
 let sim;try{sim=models[id](world,values,trial);}catch{world.traverse(v=>{v.geometry?.dispose();v.material?.map?.dispose();v.material?.dispose();});render.dispose();render.forceContextLoss();return null;}
 world.traverse(o=>{if(o.isMesh&&o!==floor&&o.material.isMeshStandardMaterial&&!o.material.transparent){o.castShadow=true;o.receiveShadow=true;}});
 render.setPixelRatio(Math.min(window.devicePixelRatio||1,1.55));
 const canvas=render.domElement;canvas.setAttribute('aria-hidden','true');canvas.dataset.lab3d=String(id);host.append(canvas);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const camera={yaw:id===4?-.74:id===6?.19:.28,pitch:.44};let drag,watched,frame=0,dead=false;
 const draw=()=>{const r=host.getBoundingClientRect();if(!r.width||!r.height||dead)return;
  const aspect=r.width/r.height,dist=Math.max(12.6,12.6/aspect)*1.15;
  if(canvas.clientWidth!==Math.round(r.width)||canvas.clientHeight!==Math.round(r.height))render.setSize(r.width,r.height);
  view.aspect=aspect;view.updateProjectionMatrix();view.position.set(Math.sin(camera.yaw)*Math.cos(camera.pitch)*dist,Math.sin(camera.pitch)*dist+1,Math.cos(camera.yaw)*Math.cos(camera.pitch)*dist);view.lookAt(0,1,0);render.render(world,view);};
 const replay=()=>{cancelAnimationFrame(frame);const start=performance.now();if(reduced||!sim.seconds){sim.frame(1);draw();return;}
  const tick=now=>{const p=clamp((now-start)/(sim.seconds*1000),0,1);sim.frame(p);draw();if(p<1&&!dead)frame=requestAnimationFrame(tick);};sim.frame(0);draw();frame=requestAnimationFrame(tick);};
 const turn=dx=>{camera.yaw+=dx;draw();};
 const move=e=>{if(!drag)return;turn((drag.x-e.clientX)*.013);camera.pitch=clamp(camera.pitch+(e.clientY-drag.y)*.008,.05,1.18);drag={x:e.clientX,y:e.clientY};draw();};
 const stop=()=>{drag=null;};
 const lost=e=>{e.preventDefault();dispose();onLost?.();};
 const dispose=()=>{if(dead)return;dead=true;cancelAnimationFrame(frame);watched?.disconnect();canvas.removeEventListener('webglcontextlost',lost);world.traverse(v=>{v.geometry?.dispose();v.material?.map?.dispose();v.material?.dispose();});lamp.shadow.map?.dispose();render.dispose();render.forceContextLoss();canvas.remove();};
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);});
 canvas.addEventListener('pointermove',move);canvas.addEventListener('pointercancel',stop);canvas.addEventListener('pointerup',stop);canvas.addEventListener('webglcontextlost',lost);
 watched=new ResizeObserver(draw);watched.observe(host);
 try{replay();}catch{dispose();return null;}
 return {dispose,replay,turn};
}
