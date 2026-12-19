import {setupUSB} from './usb.mjs';
import {createDrive,stepDrive,stopDrive,bays as unloadBays} from './forklift.mjs';
import {createUnloadArt} from './truck-art.mjs';
import {createForkliftRenderer} from './forklift-render.mjs';
const cv=document.querySelector('#yard'), status=document.querySelector('#notice'), main=document.querySelector('main');
const hardware=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false});
const gl=hardware||software(cv);
const get=id=>document.getElementById(id);

const shader=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
const prog=gl.createProgram();
gl.attachShader(prog,shader(gl.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 pos;layout(location=1) in vec3 norm;layout(location=2) in vec3 tint;
uniform mat4 vp,model;out vec3 n;out vec3 w;out vec3 c;
void main(){vec4 p=model*vec4(pos,1.); w=p.xyz;n=normalize(transpose(inverse(mat3(model)))*norm);c=tint;gl_Position=vp*p;}`));
gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec3 n;in vec3 w;in vec3 c;uniform vec3 col,light,eye,fog;uniform float night,emit;out vec4 frag;
void main(){vec3 base=c*col;float d=max(0.,dot(normalize(n),light));vec3 lit=base*(mix(vec3(.70,.73,.67),vec3(.42,.48,.64),night)+d*mix(vec3(.49,.43,.30),vec3(.38,.43,.63),night));lit=mix(lit,base,emit);frag=vec4(mix(lit,fog,smoothstep(42.,135.,distance(w,eye))*.88),1.);}`));
gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
const U=Object.fromEntries('vp model col light eye fog night emit'.split(' ').map(k=>[k,gl.getUniformLocation(prog,k)]));
gl.enable(gl.DEPTH_TEST);
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);
const mat=(x=0,y=0,z=0,sx=1,sy=sx,sz=sx,a=0)=>{const c=Math.cos(a),s=Math.sin(a);return [c*sx,0,-s*sx,0,0,sy,0,0,s*sz,0,c*sz,0,x,y,z,1]};
const mult=(a,b)=>{const o=new Float32Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)o[i+j*4]+=a[i+k*4]*b[k+j*4];return o};
const sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)},dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const look=(p,t)=>{const z=norm(sub(p,t)),x=norm(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,p),-dot(y,p),-dot(z,p),1]};
const mesh=(data)=>{const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,12*i)}return {vao,n:data.length/9}};
function tri(d,a,b,c){const n=norm(cross(sub(b,a),sub(c,a)));for(const u of [a,b,c])d.push(...u,...n,1,1,1)}
const quad=(d,a,b,c,e)=>{tri(d,a,b,c);tri(d,a,c,e)};
const cube=(()=>{let d=[];for(const [a,b,c,e] of [[[0,0,0],[1,0,0],[1,0,1],[0,0,1]],[[0,1,1],[1,1,1],[1,1,0],[0,1,0]],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]],[[1,0,0],[0,0,0],[0,1,0],[1,1,0]],[[0,0,0],[0,0,1],[0,1,1],[0,1,0]],[[1,0,1],[1,0,0],[1,1,0],[1,1,1]]])quad(d,...[a,b,c,e].map(v=>[v[0]-.5,v[1],v[2]-.5]));return mesh(d)})();
function radial(rings,n){const d=[];const p=(r,i)=>[r[0]*Math.sin(i*6.283185307/n),r[1],r[0]*Math.cos(i*6.283185307/n)];for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++)quad(d,p(rings[j],i),p(rings[j],i+1),p(rings[j+1],i+1),p(rings[j+1],i));return mesh(d)}
const cone=radial([[.5,0],[0,1]],7), rock=radial([[.22,0],[.53,.27],[.34,.77],[0,1]],6), egg=radial([[0,0],[.36,.08],[.49,.33],[.42,.65],[.24,.9],[0,1]],8);
const white=[1,1,1], fixed=[], dynamic=[];
const add=(m,t,c=white,e=0)=>fixed.push([m,t,typeof c==='string'?rgb(c):c,e]);
const box=(x,y,z,w,h,l,c,a=0)=>add(cube,mat(x,y,z,w,h,l,a),c);
const toSrgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
function decode(buf){
 const view=new DataView(buf);if(view.getUint32(0,true)!==0x46546c67)throw Error('Expected a GLB model');
 const len=view.getUint32(12,true), j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))), offset=28+len;
 function acc(id){const a=j.accessors[id],b=j.bufferViews[a.bufferView],sz={5121:1,5123:2,5125:4,5126:4}[a.componentType],get={5121:'getUint8',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];return {count:a.count,at(i,k=0){const v=view[get](offset+(b.byteOffset||0)+(a.byteOffset||0)+i*(b.byteStride||sz*n)+k*sz,true);return a.normalized?v/(sz===1?255:65535):v}}}
 function local(n){if(n.matrix)return n.matrix;const [x,y,z,w]=n.rotation||[0,0,0,1], [a,b,c]=n.scale||[1,1,1],[d,e,f]=n.translation||[0,0,0];return [a*(1-2*y*y-2*z*z),a*(2*x*y+2*w*z),a*(2*x*z-2*w*y),0,b*(2*x*y-2*w*z),b*(1-2*x*x-2*z*z),b*(2*y*z+2*w*x),0,c*(2*x*z+2*w*y),c*(2*y*z-2*w*x),c*(1-2*x*x-2*y*y),0,d,e,f,1]}
 const data=[];
 function visit(id,t){const n=j.nodes[id],m=mult(t,local(n));if(n.mesh!==undefined)for(const p of j.meshes[n.mesh].primitives){if((p.mode??4)!==4)continue;const idx=p.indices===undefined?null:acc(p.indices),a=acc(p.attributes.POSITION),clr=p.attributes.COLOR_0===undefined?null:acc(p.attributes.COLOR_0),c=j.materials?.[p.material]?.pbrMetallicRoughness?.baseColorFactor||[.6,.6,.6];for(let i=0;i+2<(idx?.count??a.count);i+=3){const ids=[0,1,2].map(k=>idx?idx.at(i+k):i+k), pts=ids.map(q=>[0,1,2].map(k=>m[k]*a.at(q,0)+m[k+4]*a.at(q,1)+m[k+8]*a.at(q,2)+m[k+12])),nrm=norm(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));ids.forEach((q,k)=>data.push(...pts[k],...nrm,...[0,1,2].map(v=>toSrgb(c[v]*(clr?clr.at(q,v):1)))))}}for(const ch of n.children||[])visit(ch,m)}
 for(const id of j.scenes[j.scene??0].nodes)visit(id,mat());
 if(!data.length)throw Error('Empty model');return mesh(data)
}
async function model(path){const res=await fetch(path);if(!res.ok)throw Error(path+': '+res.status);return decode(await res.arrayBuffer())}
const bays=[
 {id:'cow',label:'Cow',x:-8,z:5,h:1.55,c:'efb87b',note:'Cream coat, charcoal patches, pink muzzle.'},
 {id:'pig',label:'Pig',x:-4.15,z:6.6,h:1.06,c:'efa9ad',note:'Rose-pink coat and darker snout.'},
 {id:'sheep',label:'Sheep',x:.15,z:6.6,h:1.18,c:'f4e2b0',note:'Ivory wool and matching painted face.'},
 {id:'chicken',label:'Chicken',x:4.3,z:5.6,h:.83,c:'e8c37c',note:'Cream feathers, red comb, and golden feet.'},
 {id:'horse',label:'Horse',x:8.5,z:4,h:1.75,c:'cc9267',note:'Painted mane and coat from the horse reference.'}
];
const center=[0,.9,1.2], initial={t:center.slice(),a:.48,p:.59,r:34};
let cam={...initial,t:center.slice()}, goal={...initial,t:center.slice()}, spinning=false, mode='day', selected=null;
let seed=19;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
const range=(a,b)=>a+(b-a)*random(), choose=a=>a[Math.floor(random()*a.length)];
for(let z=-65;z<=35;z+=10)for(let x=-75;x<=75;x+=10)box(x,-.07,z,10.01,.07,10.01,'7a9a49');
box(0,.011,.8,25,.06,18,'ba975f',-.02);
box(0,.023,12,7.8,.048,20,'c29e64',-.07);
box(-7,.019,-9,15,.055,12,'bd9d66');
for(let i=0;i<130;i++){const x=range(-31,31),z=range(-31,24);if(Math.abs(x)<13&&z>-16&&z<13||Math.abs(x)<5&&z>=13)continue;box(x,.001,z,range(.3,3.8),.009,range(.24,1.2),choose(['8ca653','9baa58','67904b','719347']),range(-.5,.5))}
for(let i=0;i<11;i++){
 const x=-18+i*.64; box(x,.01,-10,.42,.085,11,'8c5a3c');for(let k=0;k<10;k++){const z=-14.5+k;add(cone,mat(x,.07,z,.29,range(.24,.48),.29,0),'b8c34e')}
}
for(let i=0;i<21;i++){
 const x=-68+i*6.6,z=range(-68,-48);add(rock,mat(x,-3,z,range(16,33),range(8,16),range(14,23),range(-2,2)),choose(['659575','749e77','78976a','85a081','5f8c77']));
}
for(let i=0;i<26;i++){
 const x=range(-32,32),z=range(-28,16);if(Math.abs(x)<15&&z>-19)continue;
 const h=range(1.1,4.2);box(x,0,z,.19*h,h*.52,.19*h,'6d533d');for(let q=0;q<3;q++)add(cone,mat(x,h*(.24+q*.163),z,h*(.6-q*.10),.57*h,h*(.6-q*.10),range(0,6)),['477d55','559457','6ba460'][q]);
}
for(let i=0;i<85;i++){const x=range(-28,28),z=range(-26,20);if(Math.abs(x)<13&&z>-15&&z<13||Math.abs(x)<5&&z>=13)continue;for(let k=0;k<3;k++)add(cone,mat(x+(k-1)*.12,0,z,.18,range(.2,.47),.15,i),'a2b959')}
function pallet(x,z,w,l){
 for(let j=-1;j<=1;j++)box(x+j*w*.34,.077,z,w*.14,.16,l,'8f5a31');
 for(let j=-2;j<=2;j++)box(x,.237,z+j*l*.20,w,.10,l*.164,j%2?'c38a51':'d5a263');
}
function stack(x,z){for(let i=0;i<3;i++)box(x,.08+i*.46,z,.9,.43,.9,i%2?'a77346':'bb8a54')}
stack(-9,-1.9);stack(-10,-2.3);stack(2.7,-7.5);
for(const b of bays){
 pallet(b.x,b.z,3.05,2.25);
 box(b.x,.08,b.z+1.23,1.70,.075,.11,b.c);
}
for(let i=0;i<4;i++)box(-2+i*2,.084,-3.5,1,.012,.06,'e8c578');
function conveyor(){
 const sx=4,ex=11.1,z=-2.65,y=.67;
 for(let x=sx+.4;x<ex;x+=1.5){for(const off of [-.42,.42])box(x,0,z+off,.12,y,.12,'46645b')}
 box((sx+ex)/2,y-.09,z,ex-sx,.14,1.02,'4f6d62');
 for(let x=sx+.14;x<ex;x+=.22)box(x,y+.061,z,.189,.075,.77,'36474a');
 for(const off of [-.48,.48])box((sx+ex)/2,y+.06,z+off,ex-sx,.10,.10,'d5a644');
 box(ex+.26,.08,z,.70,.48,.96,'a26940');box(ex+.32,.563,z,.78,.05,1.05,'c89253');
 for(let i=0;i<9;i++)dynamic.push((t,draw)=>{const x=sx+((t*.91+i*.79)%(ex-sx-.09));draw(egg,mat(x,y+.144,z+Math.sin(i*4.1)*.19,.37,.48,.37,i),rgb(i%3?'f7e9bc':'d8ad78'))});
}
conveyor();
for(const [x,z] of [[-11,-4],[10.7,-7.4],[11.6,7.9],[-11.6,7.5]]){
 box(x,0,z,.14,2.75,.14,'4c5144');box(x,2.7,z,.53,.12,.43,'3e4941');
 dynamic.push((_,draw,n)=>draw(cube,mat(x,2.61,z,.37,.095,.29),rgb(n>.3?'ffd980':'e4e3b3'),.9));
}
// Three neutral staging bays. No destination or animal-matching rules.
for(const b of unloadBays){
 box(b.x,.071,b.z,b.w,.014,b.d,'a27e49');
 for(const sign of [-1,1]){
   box(b.x+sign*b.w/2,.088,b.z,.075,.024,b.d,'f6cd60');
   box(b.x,.088,b.z+sign*b.d/2,b.w,.024,.075,'f6cd60');
 }
 const ticks=1+unloadBays.indexOf(b);
 for(let j=0;j<ticks;j++)box(b.x+(j-(ticks-1)/2)*.25,.095,b.z+.55,.105,.02,.20,'ffe082');
}
box(-4.0,.069,13.7,12.4,.016,5.25,'aa884c');
const wheel=radial([[0,0],[.42,0],[.50,.20],[.50,.80],[.42,1],[0,1]],12);
const renderForklift=createForkliftRenderer({box:cube,wheel,mat,mult,rgb});
const unloadArt=createUnloadArt({cube,wheel,mat,mult,rgb});
let truck=createDrive(),driving=false,orbit=0;
const usb=setupUSB();
const cloudList=[[-25,9,-34,1.8],[-15,10,-28,1.25],[1,9,-31,1.55],[15,10,-24,1.75],[28,8,-36,1.6],[-30,11,-52,1.4],[35,9,-52,1.6]];
const assetNames=[...bays.map(b=>['pha-'+b.id+'.glb',b.id]),...['barn-red','cloud-puff','cloud-wide','fence-rail-2p8m','fence-end-post'].map(x=>['php-'+x+'.glb',x])];
const props=Object.create(null);
for(const b of bays){
 const btn=document.createElement('button'); btn.textContent=b.label;btn.setAttribute('aria-pressed','false');
 btn.addEventListener('click',()=>{if(driving)setDrive(false);selected=b.id;for(const other of get('bays').children)other.setAttribute('aria-pressed',String(other===btn));goal={t:[b.x,.9,b.z],a:.40,p:.37,r:5.0};get('focus').textContent=b.note});get('bays').append(btn);
}
function reset(){if(driving){orbit=0;goal.p=.59;goal.r=9.7;return}goal={...initial,t:center.slice()};selected=null;get('focus').textContent='Select an animal to take a closer look.';for(const b of get('bays').children)b.setAttribute('aria-pressed','false')}
get('reset').onclick=reset;
function setDrive(on){
 driving=on;stopDrive(truck);keys.clear();get('drive-hud').hidden=!on;
 get('drive').textContent=on?'Park forklift':'Drive forklift';get('drive').setAttribute('aria-pressed',String(on));
 if(on){orbit=0;goal.p=.59;goal.r=9.7; const a=truck.angle+Math.PI;goal.a=cam.a+Math.atan2(Math.sin(a-cam.a),Math.cos(a-cam.a));}
 else reset();
}
get('drive').onclick=()=>setDrive(!driving);
get('usb').onclick=()=>{keys.clear();stopDrive(truck);usb.open()};
get('jobreset').onclick=()=>{truck=createDrive();orbit=0};

function setMode(m){mode=m;get('clock').textContent=m==='night'?'Day':'Night';get('clock').setAttribute('aria-pressed',String(m==='night'));get('auto').setAttribute('aria-pressed',String(m==='auto'))}
get('clock').onclick=()=>setMode(mode==='night'?'day':'night');get('auto').onclick=()=>setMode(mode==='auto'?'day':'auto');
let hold=new Map();
cv.onpointerdown=e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);hold.set(e.pointerId,[e.clientX,e.clientY])};
cv.onpointermove=e=>{if(!hold.has(e.pointerId))return;const [x,y]=hold.get(e.pointerId);
 if(hold.size===2){const other=[...hold].find(p=>p[0]!==e.pointerId)[1], prev=Math.hypot(x-other[0],y-other[1]), next=Math.hypot(e.clientX-other[0],e.clientY-other[1]);goal.r=Math.min(65,Math.max(3,goal.r*prev/Math.max(1,next)))}
 else{if(driving)orbit-=(e.clientX-x)*.006;else goal.a-=(e.clientX-x)*.006;goal.p=Math.min(1.45,Math.max(.06,goal.p+(e.clientY-y)*.006))}
 hold.set(e.pointerId,[e.clientX,e.clientY]);};
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>hold.delete(e.pointerId);
cv.addEventListener('wheel',e=>{e.preventDefault();goal.r=Math.min(65,Math.max(3,goal.r*Math.exp(e.deltaY*.0011)))},{passive:false});
const keys=new Set();
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright','e','q','c','z',' '].includes(k)&&!usb.isOpen()&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)&&(k!==' '||driving&&e.target.tagName!=='BUTTON')){keys.add(k);e.preventDefault()}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();stopDrive(truck)});
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);e.preventDefault()};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(b.dataset.key);
}

function draw(m,t,c=white,e=0){if(!m)return;gl.uniformMatrix4fv(U.model,false,t);gl.uniform3fv(U.col,c);gl.uniform1f(U.emit,e);gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,0,m.n)}
let night=0, prev=0, lastDraw=-1;
function frame(ms){
 const t=ms/1000; if(!hardware&&t-lastDraw<.055){requestAnimationFrame(frame);return} lastDraw=t; const dt=Math.min(.12,t-prev);prev=t;
 const k=1-Math.pow(.00008,dt);
 const target=mode==='night'?1:mode==='day'?0:.5-.5*Math.cos(t*.074);
 night+=(target-night)*Math.min(1,dt*2.6);main.classList.toggle('night',night>.55);
 main.style.background='linear-gradient('+mix('72bbdf','101a38',night)+','+mix('d5e8bd','535870',night)+' 87%)';
 const lr=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),fb=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
 const physical=usb.poll();
 if(driving){
  if(usb.isOpen()||document.hidden||!document.hasFocus()){stopDrive(truck);keys.clear()}
  else{
    const key=(...choices)=>choices.some(k=>keys.has(k))?1:0;
    const liftRate=key('e')-key('q'),tiltRate=key('c')-key('z');
    stepDrive(truck,{gas:Math.max(physical.gas,key('w','arrowup')),brake:Math.max(physical.brake,key('s','arrowdown')),steer:lr||physical.steer,lift:liftRate?null:physical.lift,tilt:tiltRate?null:physical.tilt,liftRate,tiltRate,stop:keys.has(' ')},dt);
  }
  const a=truck.angle+Math.PI+orbit;
  goal.a=cam.a+Math.atan2(Math.sin(a-cam.a),Math.cos(a-cam.a));
  goal.t=[truck.x+Math.sin(truck.angle)*.68,.80,truck.z+Math.cos(truck.angle)*.68];
  const st=truck.unloaded+' / '+truck.total+' unloaded · '+(truck.speed<-.02?'REV ':'')+(Math.abs(truck.speed)*3.6).toFixed(1)+' km/h · Lift '+Math.round(truck.height*100)+' cm';
  if(get('drive-stats').textContent!==st)get('drive-stats').textContent=st;
  if(get('drive-hint').textContent!==truck.hint)get('drive-hint').textContent=truck.hint;
 }else{
 goal.t[0]=Math.min(22,Math.max(-22,goal.t[0]+(lr*Math.cos(goal.a)+fb*Math.sin(goal.a))*dt*8));goal.t[2]=Math.min(23,Math.max(-20,goal.t[2]+(fb*Math.cos(goal.a)-lr*Math.sin(goal.a))*dt*8));}
 for(const n of ['a','p','r'])cam[n]+=(goal[n]-cam[n])*k;
 cam.t=cam.t.map((x,i)=>x+(goal.t[i]-x)*k);
 const eye=[cam.t[0]+Math.sin(cam.a)*Math.cos(cam.p)*cam.r,cam.t[1]+Math.sin(cam.p)*cam.r,cam.t[2]+Math.cos(cam.a)*Math.cos(cam.p)*cam.r];
 const scale=Math.min(window.devicePixelRatio||1,1.65), w=Math.max(1,Math.round(cv.clientWidth*scale)),h=Math.max(1,Math.round(cv.clientHeight*scale));
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const f=1/Math.tan((w/h<.9?64:48)*Math.PI/360), n=.15,far=200;
 if(!hardware){
   const horizon=Math.max(0,Math.min(100,(1-f*Math.tan(cam.p))*50));
   cv.style.background=driving?'linear-gradient(transparent '+horizon.toFixed(1)+'%, '+mix('7a9a49','384a44',night)+' '+horizon.toFixed(1)+'%)':'';
 }
 gl.uniformMatrix4fv(U.vp,false,mult([f*h/w,0,0,0,0,f,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0],look(eye,cam.t)));
 gl.uniform3fv(U.eye,eye);gl.uniform3fv(U.fog,rgbMix('c3d7b1','3c4960',night));gl.uniform1f(U.night,night);gl.uniform3fv(U.light,norm([-.65+.3*night,.86,.45]));
 for(const o of fixed)draw(...o);
 for(const f of dynamic)f(t,draw,night);
 unloadArt.truck(draw);
 for(const load of truck.loads)unloadArt.load(load,draw,props);
 renderForklift(truck,draw);
 draw(rock,mat(-28+54*night,11+2*night,-58,4.7,4.7,4.7),rgbMix('ffdf7e','e3ecfa',night),1);
 for(let i=0;i<cloudList.length;i++){const [x,y,z,s]=cloudList[i];draw(props[i%2?'cloud-puff':'cloud-wide'],mat(((x+55+t*.42)%110)-55,y,z,s,s,s),white,.2)}
 gl.finishFrame?.();requestAnimationFrame(frame)
}
const rgbMix=(a,b,n)=>rgb(a).map((v,i)=>v*(1-n)+rgb(b)[i]*n),mix=(a,b,n)=>'rgb('+rgbMix(a,b,n).map(v=>Math.round(v*255)).join(',')+')';
requestAnimationFrame(frame);
const loaded=await Promise.allSettled(assetNames.map(async ([p,id])=>{props[id]=await model(p);return id}));
for(const [i,r] of loaded.entries())if(r.status==='rejected')console.error(assetNames[i][0],r.reason);
add(props['barn-red'],mat(-5,0,-8,1.35,1.35,1.35));
for(let i=0;i<8;i++)add(props['fence-rail-2p8m'],mat(-11.2+i*2.8,0,-13.8));
for(let i=0;i<4;i++){
 add(props['fence-rail-2p8m'],mat(-11.2,0,-13.8+i*2.8,1,1,1,-Math.PI/2));
 add(props['fence-rail-2p8m'],mat(11.2,0,-13.8+i*2.8,1,1,1,-Math.PI/2));
}
for(const x of [-11.2,11.2])add(props['fence-end-post'],mat(x,0,-2.6));
for(const b of bays){
 const du=b.id==='chicken'?3:2;
 for(let j=0;j<du;j++){const off=(j-(du-1)/2)*(b.id==='chicken'?.84:1.23);add(props[b.id],mat(b.x+off,.337,b.z+(j%2?.43:-.30),b.h,b.h,b.h,j%2?.77:-.46))}
}
const missing=loaded.filter(x=>x.status==='rejected').length;
if(missing){status.textContent=missing+' model(s) did not load. Reload to try again.'}else{status.hidden=true;main.dataset.ready='true'}

function software(canvas){
 // Canvas fallback projects the same 3D meshes when the browser has no WebGL.
 const ctx=canvas.getContext('2d',{alpha:true}), u=Object.create(null);
 const nop=()=>{}, yes=()=>true;
 let vao, layer=0, ground=[], polys=[];
 function project(count){
  const d=vao.data, m=u.model, v=u.vp, cc=u.col, l=u.light, f=u.fog, n=u.night,e=u.emit,eye=u.eye;
  const q=mult(v,m), w=canvas.width,h=canvas.height, low=m[5]<.10&&m[13]<.06;
  const dx=m[12]-eye[0],dy=m[13]-eye[1],dz=m[14]-eye[2],x=Math.max(0,Math.min(1,(Math.hypot(dx,dy,dz)-42)/93)), haze=x*x*(3-2*x)*.88;
  const tx=m[0], tz=m[2], zx=m[8], zz=m[10], sy=m[5];
  const sx2=tx*tx+tz*tz,sz2=zx*zx+zz*zz;
  const px=[0,0,0],py=[0,0,0],depth=[0,0,0];
  for(let i=0;i<count*9;i+=27){
   let ok=true;
   for(let j=0;j<3;j++){
    const a=i+j*9,X=d[a], Y=d[a+1],Z=d[a+2];
    const t=q[3]*X+q[7]*Y+q[11]*Z+q[15]; depth[j]=t;
    if(t<.15){ok=false;break}
    const r=Math.max(.15,t);
    px[j]=(1+(q[0]*X+q[4]*Y+q[8]*Z+q[12])/r)*w*.5;
    py[j]=(1-(q[1]*X+q[5]*Y+q[9]*Z+q[13])/r)*h*.5;
   }
   if(!ok||Math.max(...px)<0||Math.min(...px)>w||Math.max(...py)<0||Math.min(...py)>h)continue;
   if((px[1]-px[0])*(py[2]-py[0])-(py[1]-py[0])*(px[2]-px[0])>-.19)continue;
   const nx=tx*d[i+3]/sx2+zx*d[i+5]/sz2,ny=d[i+4]/sy,nz=tz*d[i+3]/sx2+zz*d[i+5]/sz2;
   const ln=Math.max(0,(nx*l[0]+ny*l[1]+nz*l[2])/(Math.hypot(nx,ny,nz)||1)); 
   if(low&&ny<.8)continue;
   const c0=cc[0]*d[i+6],c1=cc[1]*d[i+7],c2=cc[2]*d[i+8],s=1-e;
   const R=((c0*(1+s*(-.30-.28*n+ln*(.49-.11*n))))*(1-haze)+f[0]*haze)*255;
   const G=((c1*(1+s*(-.27-.25*n+ln*.43)))*(1-haze)+f[1]*haze)*255;
   const B=((c2*(1+s*(-.33-.03*n+ln*(.30+.33*n))))*(1-haze)+f[2]*haze)*255;
   const p=[(depth[0]+depth[1]+depth[2])/3,px[0],py[0],px[1],py[1],px[2],py[2],`rgb(${R|0},${G|0},${B|0})`];
   (low?ground:polys).push(p);
  }
 }
 return {
  VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,FLOAT:5,
  createShader:()=>({}),shaderSource:nop,compileShader:nop,getShaderParameter:yes,createProgram:()=>({}),attachShader:nop,linkProgram:nop,getProgramParameter:yes,useProgram:nop,getUniformLocation:(_,k)=>k,enable:nop,
  createVertexArray:()=>({}),createBuffer:()=>({}),bindVertexArray:a=>{vao=a},bindBuffer:nop,bufferData:(_,d)=>{vao.data=d},enableVertexAttribArray:nop,vertexAttribPointer:nop,
  uniformMatrix4fv:(k,_,d)=>{u[k]=d},uniform3fv:(k,d)=>{u[k]=d},uniform1f:(k,d)=>{u[k]=d},
  viewport:nop,clearColor:nop,clear:()=>{ground=[];polys=[];ctx.clearRect(0,0,canvas.width,canvas.height)},drawArrays:(_a,_b,c)=>project(c),
  finishFrame:()=>{ctx.lineWidth=.55;polys.sort((a,b)=>b[0]-a[0]);for(const p of [...ground,...polys]){ctx.beginPath();ctx.moveTo(p[1],p[2]);ctx.lineTo(p[3],p[4]);ctx.lineTo(p[5],p[6]);ctx.closePath();ctx.fillStyle=ctx.strokeStyle=p[7];ctx.fill();ctx.stroke()}}
 };
}
