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
function surface(g,w=10,d=5){box(g,mat(0xb7cbbd),w,.22,d,0,-.12);}
function water(g,x,w,d){box(g,mat(0x567c9f),w,.17,d,x,-1.28);box(g,mat(0x73c7eb,.39),w,1.2,d,x,-.62);line(g,0x467c9f,[V(x-w/2,0,-d/2),V(x+w/2,0,-d/2),V(x+w/2,0,d/2),V(x-w/2,0,d/2),V(x-w/2,0,-d/2)]);}
const localNumber=x=>Number(String(x??'').match(/[\d\s,.-]+/)?.[0]?.replace(/\s/g,'').replace(',','.'));
const measure=(t,i)=>localNumber(t.measurements[i]?.value);
const steady=(f,seconds=4)=>({frame:f,seconds});

const models={
 1(g,s,t){surface(g);const a=Number(s.angle)*Math.PI/180,v=Number(s.speed),vx=a>=Math.PI/2-1e-8?0:v*Math.cos(a),vy=v*Math.sin(a),duration=2*vy/9.81;
   const scale=Math.min(.57,8/Math.max(1,measure(t,0)),3.45/Math.max(1,measure(t,1)));
   const point=p=>{const time=duration*p;return V(-4.2+vx*time*scale,.19+Math.max(0,vy*time-4.905*time*time)*scale);};
   line(g,0xe56c47,Array.from({length:65},(_,i)=>point(i/64)),.66);
   for(const p of [point(0),point(1)]){const v=mesh(g,new T.RingGeometry(.19,.25,28),flat(ink),p.x,.025);v.rotation.x=-Math.PI/2;}
   const b=ball(g,mat(coral),.18,-4.2,.19);return steady(p=>b.position.copy(point(p)),clamp(duration,1,5));},
 2(g,s,t){water(g,0,9,4.7);const compact=s.shape==='piece',w=Number(s.width)*.32,d=3.6;
   const b=group(g,0,1.3);const skin=mat(0xb07d69);const rim=.68;
   if(compact){box(b,skin,1.05,.65,.95,0,.33);}
   else{box(b,skin,w,.12,d,0,.06);for(const q of [-1,1]){box(b,skin,.105,rim,d,q*(w-.1)/2,rim/2);box(b,skin,w,rim,.11,0,rim/2,q*(d-.11)/2);}
    const n=Math.ceil(Number(s.cargo)/50);for(let i=0;i<n;i++)box(b,mat(ink),.39,.25,.39,0,.255+.24*Math.floor(i/3),(i%3-1)*.48);}
   const sink=t.measurements[3]?.value==='тонет',depth=sink?-1.17:-(Number(measure(t,0))/(12*Number(s.width)))*rim/3;
   return steady(p=>{b.position.y=mix(.85,depth,Math.min(1,p*1.35));},2.1);},
 3(g,s,t){surface(g);const length=Number(s.length)*1.5,m=Number(s.mass),moon=s.place==='moon',h=3.45;
   const marker=ball(g,mat(moon?0xb5b3c5:0x83aee2),.55,3.55,2.1,-.85);marker.material.roughness=1;
   rod(g,mat(ink),V(-1.5,.05,-.2),V(-1.5,h,-.2),.085);rod(g,mat(ink),V(-1.5,h,-.2),V(0,h,0),.075);
   const p=group(g,0,h);rod(p,mat(ink),V(0,0),V(0,-length),.022);ball(p,mat(coral),.16+m/3100,0,-length);ball(g,mat(blue),.1,0,h);
   const period=measure(t,0),duration=clamp(2*period,2,9);
   return steady(f=>{p.rotation.z=Math.PI/18*Math.cos(2*Math.PI*f*duration/period);},duration);},
 4(g,s,t){surface(g);const scale=.052,lx=-4.5,fx=lx+Number(s.figure)*scale,wx=lx+Number(s.screen)*scale,base=.67,fh=10*.17,shade=measure(t,1)*.17;
   const visualScale=Math.min(1,3.5/shade),fig=fh*visualScale,sh=shade*visualScale,zWidth=.30;
   rod(g,mat(ink),V(lx,0),V(lx,base),.055);ball(g,flat(0xffc15b),.17,lx,base);
   box(g,mat(green),.19,base+fig,.19,fx,(base+fig)/2);box(g,mat(0x639f88),.12,fig,zWidth,fx,base+fig/2);
   box(g,mat(0xdce9f3),.12,.28+base+sh,4.25,wx,(.28+base+sh)/2);
   box(g,flat(0x536982),.012,sh,zWidth*Number(s.screen)/Number(s.figure),wx-.069,base+sh/2);
   line(g,0xed9b36,[V(lx,base),V(fx,base+fig),V(wx-.08,base+sh)]);
   line(g,0xed9b36,[V(lx,base),V(wx-.08,base)]);
   return steady(()=>{},0);},
 5(g,s,t){surface(g);const time=[measure(t,0),measure(t,1)],temp=Number(s.temperature),stir=s.mixing==='yes';
   const cups=[];
   for(let i=0;i<2;i++){const x=i===0?-2.25:2.25,q=group(g,x);
    const glass=mat(0x8bc4e7,.23);glass.side=T.DoubleSide;
    mesh(q,new T.CylinderGeometry(1.11,1.11,2.5,36,1,true),glass,0,1.28);
    mesh(q,new T.CylinderGeometry(1.05,1.05,1.71,34),mat(i===0?0x65bafa:new T.Color().setRGB(.28+temp*.006,.63,.79-temp*.005),.47),0,.87);
    const rim=mesh(q,new T.TorusGeometry(1.11,.033,8,36),mat(ink),0,2.52);rim.rotation.x=Math.PI/2;
    const sugar=box(q,mat(0xfff6de),.73,.73,.73,0,.53);
    const spoon=i===1&&stir?rod(q,mat(ink),V(0,.52),V(.5,2.9),.041):null;
    cups.push({sugar,spoon});}
   return steady(p=>cups.forEach(({sugar,spoon},i)=>{const a=Math.max(0,1-p*Math.max(...time)/time[i]);sugar.visible=a>.02;sugar.scale.setScalar(Math.max(.02,a));if(spoon){spoon.rotation.z=.24*Math.cos(p*33);spoon.rotation.x=.24*Math.sin(p*33);}}),4.6);},
 6(g,s,t){surface(g,10.7,5.6);const z=[-1.25,1.25],colors=[blue,coral],runners=[],steps=[];
   const width=7.6,rise=2.6,start=-3.8,n=18;
   for(let j=0;j<2;j++){const m=mat(colors[j]),rail=mat(ink);const rows=[];
    for(let i=0;i<n;i++)rows.push(box(g,mat(i%2?0xa9bbc7:0xd9e4e9),width/n+.026,.19,1.46,0,.1,z[j]));
    steps.push(rows);
    rod(g,rail,V(start,.45,z[j]-.8),V(-start,rise+.45,z[j]-.8));
    rod(g,rail,V(start,.45,z[j]+.8),V(-start,rise+.45,z[j]+.8));
    box(g,rail,1,.20,1.48,-start+.5,rise+.04,z[j]);
    const f=group(g,start,.13,z[j]);ball(f,m,.17,0,.74);rod(f,m,V(0,.26),V(0,.59),.078);
    for(const n of [-1,1]){rod(f,m,V(0,.52),V(n*.15,.35,n*.1),.033);rod(f,m,V(0,.29),V(n*.12,.07,n*.085),.036);}runners.push(f);}
   const speed=[Number(s.runnerA)+Number(s.belt),Number(s.runnerB)-Number(s.belt)];
   const slow=Math.max(...speed.map(v=>v>0?24/v:0)),visualSeconds=5; 
   return steady(p=>{for(let j=0;j<2;j++){const pos=clamp(p*slow*speed[j]/24,0,1);runners[j].position.set(start+width*pos,.16+rise*pos,z[j]);
     steps[j].forEach((v,i)=>{const q=((i/n+p*slow*Number(s.belt)/24*(j===0?1:-1))%1+1)%1;v.position.set(start+width*q,.11+rise*q,z[j]);});}},visualSeconds);},
 9(g,s,t){water(g,0,9,4.7);const rho=measure(t,2),size=Number(s.edge)*.22,body=box(g,mat(s.material==='wood'?0xc8945b:rho>1?0x8798ab:green),size,size,size,0,1.36);
   const target=rho>1?-1.18+size/2:size*(.5-rho);
   return steady(p=>{body.position.y=mix(1.18+size/2,target,Math.min(1,p*1.25));},2.2);},
 10(g,s,t){surface(g,11,5);const h=Number(s.height),distance=measure(t,0),end=-1.52+distance*.071,top=V(-4.45,.17+h*.40),bottom=V(-1.52,.17);
   rod(g,mat(ink),V(-4.45,0),V(-4.45,top.y),.08);
   for(const z of [-.24,.24])rod(g,mat(blue),V(top.x,top.y-.12,z),V(bottom.x,.055,z),.075);
   for(let i=0;i<=8;i++){const x=-1.52+i*.71;box(g,mat(ink),.032,.014,.22,x,.012,.65);}
   const b=ball(g,mat(coral),.16,top.x,top.y);
   const marker=mesh(g,new T.RingGeometry(.13,.21,24),flat(green),end,.018);marker.rotation.x=-Math.PI/2;
   return steady(p=>{if(p<.35)b.position.copy(top).lerp(bottom,(p/.35)**2);else{const q=(p-.35)/.65;b.position.set(mix(bottom.x,end,2*q-q*q),bottom.y,0);}},3.45);}
};
export function showLab3D(host,id,values,trial,onLost){
 let render;
 try{render=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});}
 catch{return null;}
 const world=new T.Scene();world.background=new T.Color(0xeaf0f6);
 const view=new T.PerspectiveCamera(36,1,.15,80);
 world.add(new T.HemisphereLight(0xfffcf4,0xa2b4d4,2.15));
 const lamp=new T.DirectionalLight(0xfff2d5,2.05);lamp.position.set(-5,9,6);world.add(lamp);
 let sim;try{sim=models[id](world,values,trial);}catch{render.dispose();return null;}
 render.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));
 const canvas=render.domElement;canvas.setAttribute('aria-hidden','true');canvas.dataset.lab3d=String(id);host.append(canvas);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const camera={yaw:id===4?-.58:.33,pitch:.42};let drag,watched,frame=0,dead=false;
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
 const dispose=()=>{if(dead)return;dead=true;cancelAnimationFrame(frame);watched?.disconnect();canvas.removeEventListener('webglcontextlost',lost);world.traverse(v=>{v.geometry?.dispose();v.material?.dispose();});render.dispose();render.forceContextLoss();canvas.remove();};
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);});
 canvas.addEventListener('pointermove',move);canvas.addEventListener('pointercancel',stop);canvas.addEventListener('pointerup',stop);canvas.addEventListener('webglcontextlost',lost);
 watched=new ResizeObserver(draw);watched.observe(host);
 try{replay();}catch{dispose();return null;}
 return {dispose,replay,turn};
}
