// Browser Gamepad support. Calibration remains on this browser only.
const SAVE='pickup-farm-usb-v1';
const ROLES={
 gas:{name:'Accelerator',what:'Release the accelerator, then choose Learn. Press its pedal fully and release.'},
 brake:{name:'Brake',what:'Release the brake, then choose Learn. Press its pedal fully and release.'},
 steer:{name:'Steering',what:'Center steering, then choose Learn. Turn fully right first, then fully left and return to center.'},
 lift:{name:'Fork lift',what:'Put the lift lever at its lowest position, then choose Learn. Sweep to the highest position and back.'},
 tilt:{name:'Fork tilt',what:'Put the tilt lever fully forward, then choose Learn. Sweep fully back and forward.'},
 reverse:{name:'Reverse (optional)',what:'With all buttons released, choose Learn and press your reverse button.'}
};
const blank=()=>({gas:0,brake:0,steer:0,lift:null,tilt:null,reverse:false});
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const validNum=n=>typeof n==='number'&&Number.isFinite(n);
const axisAt=(pad,i)=>validNum(pad?.axes?.[i])?pad.axes[i]:null;
const buttonAt=(pad,i)=>pad?.buttons?.[i]?.pressed===true;
export function resolvePad(pads,b){
 const matches=pads.filter(p=>p.id===b.id);
 // Don't silently drive with a lookalike second controller.
 if(matches.length===1&&!b.duplicate)return matches[0];
 return matches.find(p=>p.index===b.index)??null;
}
export function applyAxis(role,b,x){
 if(!validNum(x))return null;
 const rev=b.flip?-1:1;
 if(role==='gas'||role==='brake'){
  const end=(Math.abs(b.hi-b.rest)>Math.abs(b.lo-b.rest))?b.hi:b.lo;
  const pedal=clamp((x-b.rest)/(end-b.rest));
  const v=b.flip?1-pedal:pedal;
  return v<.035?0:clamp((v-.035)/.965);
 }
 if(role==='steer'){
  const delta=x-b.rest;
  const v=rev*b.direction*clamp(delta/Math.max(.001,delta<0?b.rest-b.lo:b.hi-b.rest),-1,1);
  return Math.abs(v)<.06?0:Math.sign(v)*clamp((Math.abs(v)-.06)/.94);
 }
 const pos=clamp((x-b.lo)/(b.hi-b.lo));
 return b.direction*rev<0?1-pos:pos;
}
function valid(role,b){
 return b&&typeof b.id==='string'&&b.id.length<=1024&&Number.isInteger(b.index)&&b.index>=0&&Number.isInteger(b.control)&&b.control>=0&&
  (role==='reverse'||([b.lo,b.hi,b.rest].every(n=>validNum(n)&&n>=-1.01&&n<=1.01)&&b.hi-b.lo>=.25&&(b.direction===1||b.direction===-1)&&b.rest>=b.lo&&b.rest<=b.hi));
}
function load(){
 try{const v=JSON.parse(localStorage.getItem(SAVE));return Object.fromEntries(Object.keys(ROLES).filter(k=>valid(k,v?.[k])).map(k=>[k,v[k]]));}
 catch{return {}}
}
export function readBindings(pads,bindings){
 const out=blank();
 for(const role of Object.keys(ROLES)){
  const b=bindings[role];if(!valid(role,b))continue;
  const pad=resolvePad(pads,b);if(!pad)continue;
  if(role==='reverse')out.reverse=buttonAt(pad,b.control);
  else out[role]=applyAxis(role,b,axisAt(pad,b.control))??out[role];
 }
 return out;
}
const getPads=()=>{try{return Array.from(navigator.getGamepads?.()??[]).filter(p=>p?.connected);}catch{return []}};
const node=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value)e.textContent=value;return e;};
export function setupUSB(){
 const dialog=node('dialog','usb-panel');dialog.setAttribute('aria-labelledby','usb-heading');
 const title=node('h2',null,'USB controls');title.id='usb-heading';
 const sub=node('p','usb-intro','Calibrate one control at a time. Pedals and levers can be on different devices. Settings stay in this browser.');
 const deviceList=node('p','usb-devices');
 const rows=node('div','usb-rows');
 const feedback=node('p','usb-feedback');feedback.setAttribute('role','status');
 const actions=node('div','usb-actions');
 const makeBtn=(name,fn)=>{const b=node('button',null,name);b.type='button';b.addEventListener('click',fn);return b;};
 const finish=makeBtn('Save control',()=>saveLearning());
 const cancel=makeBtn('Cancel learn',()=>{learning=null;message('Calibration cancelled.');draw();});
 const done=makeBtn('Done',()=>dialog.close());
 actions.append(finish,cancel,done);
 dialog.append(title,sub,deviceList,rows,feedback,actions);
 document.body.append(dialog);
 let bindings=load(),learning=null,frame=0,lastDeviceNames='';
 const ui={};
 for(const [role,def] of Object.entries(ROLES).filter(([role])=>role!=='reverse')){
  const row=node('div','usb-row'),head=node('strong',null,def.name),meta=node('span','usb-binding');
  const meter=node('meter','usb-meter');meter.min=role==='steer'?-1:0;meter.max=1;meter.setAttribute('aria-label',def.name+' live input');
  const hint=node('span','usb-hint',def.what);hint.id='usb-hint-'+role;
  const learn=makeBtn('Learn',()=>start(role));learn.setAttribute('aria-describedby',hint.id);
  // Pedal invert is intentionally omitted; automatic rest detection picks polarity.
  const flip=makeBtn('Invert',()=>{if(bindings[role]){bindings[role].flip=!bindings[role].flip;save();draw();}});
  const clear=makeBtn('Clear',()=>{delete bindings[role];save();draw();});
  const btns=node('div','usb-row-actions');btns.append(learn,flip,clear);
  row.append(head,meta,hint,meter,btns);rows.append(row);
  ui[role]={row,meta,meter,flip,clear,learn};
 }
 function message(msg){if(feedback.textContent!==msg)feedback.textContent=msg;}
 function save(){try{localStorage.setItem(SAVE,JSON.stringify(bindings));return true;}catch{return false;}}
 function start(role){
  const pads=getPads();
  if(!pads.length){message('No USB controllers detected. Press a controller button to wake it, then try Learn again.');return;}
  learning={role,pads:pads.map(p=>({id:p.id,index:p.index,duplicate:pads.filter(q=>q.id===p.id).length>1,axes:Array.from(p.axes),buttons:Array.from(p.buttons,b=>b.pressed)})),candidate:null};
  message(ROLES[role].what.split('then choose Learn. ').at(-1));draw();
 }
 function matchControl(learn,pads){
  const best=[];
  for(const base of learn.pads){
   const pad=pads.find(p=>p.index===base.index&&p.id===base.id);if(!pad)continue;
   if(learn.role==='reverse'){
    for(let i=0;i<base.buttons.length;i++)if(!base.buttons[i]&&buttonAt(pad,i))return {...base,control:i};
   }else{
    for(let i=0;i<base.axes.length;i++){
     const x=axisAt(pad,i),rest=base.axes[i],delta=x===null?0:x-rest;if(Math.abs(delta)<.21)continue;
     // A brake never inherits the gas binding by mistake, or vice versa.
     const other=learn.role==='gas'?'brake':learn.role==='brake'?'gas':null,b=bindings[other];
     if(b&&resolvePad(pads,b)?.index===base.index&&b.control===i)continue;
     best.push({id:base.id,index:base.index,duplicate:base.duplicate,control:i,rest,lo:Math.min(x,rest),hi:Math.max(x,rest),direction:Math.sign(delta),delta:Math.abs(delta)});
    }
   }
  }
  best.sort((a,b)=>b.delta-a.delta);
  // Axes sometimes move together. Give the intended axis room to pull ahead.
  return best[0]&&(!best[1]||best[0].delta-best[1].delta>=.08)?best[0]:null;
 }
 function canSave(){
  const b=learning?.candidate;
  if(!b)return false;
  return learning.role==='steer'?b.rest-b.lo>=.16&&b.hi-b.rest>=.16:b.hi-b.lo>=.35;
 }
 function saveLearning(){
  if(!canSave())return;
  const {role,candidate:b}=learning;
  bindings[role]={id:b.id,index:b.index,duplicate:b.duplicate,control:b.control,rest:b.rest,lo:b.lo,hi:b.hi,direction:b.direction,flip:false};
  learning=null;message(save()?ROLES[role].name+' saved.':'Mapped for this session. Browser storage is unavailable.');draw();
 }
 function tick(){
  if(!dialog.open)return;
  const pads=getPads();
  if(learning){
   const b=learning.candidate;
   if(!b){
    const picked=matchControl(learning,pads);
    if(picked){
     if(learning.role==='reverse'){
      bindings.reverse={id:picked.id,index:picked.index,duplicate:picked.duplicate,control:picked.control};
      learning=null;message(save()?'Reverse button saved.':'Mapped for this session. Browser storage is unavailable.');
     }else learning.candidate=picked;
    }
   }else{
    const p=pads.find(p=>p.index===b.index&&p.id===b.id),x=axisAt(p,b.control);
    if(x===null){learning=null;message('Controller disconnected. Previous settings were kept.');}
    else{b.lo=Math.min(b.lo,x);b.hi=Math.max(b.hi,x);}
   }
   if(learning?.candidate)message(canSave()?'Range detected. Finish the full sweep, then choose Save control.':'Axis detected. Continue to the full end of travel'+(learning.role==='steer'?' in both directions.':'.'));
  }
  draw(pads);
  frame=requestAnimationFrame(tick);
 }
 function draw(pads=getPads()){
  const names=pads.length?pads.map(p=>p.id||'USB controller').join(' · '):'No controllers detected. Press a button on a plugged-in controller to wake it.';
  if(names!==lastDeviceNames){lastDeviceNames=names;deviceList.textContent=names;}
  const live=readBindings(pads,bindings);
  for(const [role,u] of Object.entries(ui)){
   const b=bindings[role],p=b?resolvePad(pads,b):null;
   const label=b?(p?'':'Disconnected · ')+(b.id||'USB controller')+' · '+(role==='reverse'?'button ':'axis ')+(b.control+1)+(b.flip?' · inverted':''):'Not mapped';
   if(u.meta.textContent!==label)u.meta.textContent=label;
   u.clear.disabled=!b||!!learning;
   u.flip.hidden=['gas','brake','reverse'].includes(role);
   u.flip.disabled=!b||!!learning;
   u.flip.setAttribute('aria-pressed',String(!!b?.flip));
   u.learn.disabled=!!learning;
   u.row.classList.toggle('learning',learning?.role===role);
   u.meter.value=Number(live[role]??0);
  }
  cancel.hidden=!learning;finish.hidden=!learning||learning.role==='reverse';finish.disabled=!canSave();
 }
 function open(){
  if(dialog.open)return;
  if(typeof dialog.showModal!=='function')return;
  message('');dialog.showModal();draw();frame=requestAnimationFrame(tick);
 }
 dialog.addEventListener('close',()=>{cancelAnimationFrame(frame);learning=null;});
 return {open,isOpen:()=>dialog.open,poll:()=>dialog.open?blank():readBindings(getPads(),bindings)};
}
