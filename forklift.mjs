export const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
export const bays=[5.0,8.05,11.10].map((x,i)=>({id:'bay-'+(i+1),x,z:11.65,w:2.78,d:2.65}));
export const slots=[-5.1,-2.55,0].map((x,i)=>({id:'truck-'+(i+1),x,z:13.25}));
export const BED=.55, RACK=.80, FORK_OFFSET=.112, REVERSE_DELAY=.46;
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const toward=(v,w,d)=>v+limit(w-v,-d,d);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const inRect=(x,z,l,r,b,f)=>x>l&&x<r&&z>b&&z<f;
const product={horse:'horse',cow:'cow',pig:'pig',sheep:'sheep',chicken:'chicken'};
const manifest=[['sheep','chicken','horse'],['pig','cow'],['horse','sheep']];
export function createDrive(){
 const loads=slots.flatMap((s,i)=>manifest[i].map((kind,j)=>({id:i+'-'+j,kind,x:s.x,z:s.z,y:BED+RACK*j,angle:0,pile:s.id})));
 return {x:slots[0].x,z:9.24,angle:0,speed:0,reverseHold:0,reversing:false,height:.09,tilt:0,steer:0,carrying:null,loads,total:loads.length,unloaded:0,focus:null,hint:'Pull up to a stack on the truck.'};
}
export function pose(x,z,a,lateral,forward){return {x:x+lateral*Math.cos(a)+forward*Math.sin(a),z:z-lateral*Math.sin(a)+forward*Math.cos(a)}}
function tops(f){
 const groups=new Map();
 for(const p of f.loads)if(p!==f.carrying&&(!groups.has(p.pile)||groups.get(p.pile).y<p.y))groups.set(p.pile,p);
 return groups;
}
function hits(f,x,z){
 if(x<-12.6||x>14.2||z<-13.0||z>16.1)return true;
 if(inRect(x,z,-10,-.45,-12.7,-3.2)||inRect(x,z,3.3,12.15,-3.54,-1.8))return true;
 if(inRect(x,z,-9.25,1.52,11.66,15.00))return true;
 if(!f.carrying&&f.loads.some(p=>!p.pile.startsWith('truck-')&&Math.hypot(x-p.x,z-p.z)<1.18))return true;
 return false;
}
export function stopDrive(f){f.speed=0;f.reverseHold=0;f.reversing=false}
export function stepDrive(f,c,dt){
 dt=limit(dt,0,.12);
 const brake=limit(c.brake||0,0,1),gas=limit(c.gas||0,0,1);
 const forward=(f.carrying?3.1:3.95),reverse=(f.carrying?1.60:2.05);
 if(c.stop){stopDrive(f)}
 else if(brake>.10&&(f.speed>.045||gas>.10)){
   f.speed=toward(f.speed,0,dt*(2+8*brake));f.reverseHold=0;f.reversing=false;
 }else if(brake>.10&&gas<=.10){
   if(!f.reversing)f.reverseHold+=dt;
   if(f.reverseHold>=REVERSE_DELAY)f.reversing=true;
   f.speed=toward(f.speed,f.reversing?-reverse*brake:0,dt*3.0);
 }else{
  f.reverseHold=0;f.reversing=false;
  const target=(gas>.05&&f.speed<-.035)?0:forward*gas;
  f.speed=toward(f.speed,target,dt*(gas>.05?4.7:2.15));
 }
 f.steer=toward(f.steer,limit(c.steer||0,-1,1),dt*6.5);
 const a=angle(f.angle-f.steer*f.speed*dt*.55),x=f.x+Math.sin(a)*f.speed*dt,z=f.z+Math.cos(a)*f.speed*dt;
 // With the initial north-facing approach, right is screen right.
 if(!hits(f,x,z)){f.angle=a;f.x=x;f.z=z}else f.speed=0;
 const old=f.height;
 f.height=c.lift==null?limit(f.height+(c.liftRate||0)*dt*1.13,.09,3.05):toward(f.height,.09+limit(c.lift,0,1)*2.96,dt*1.65);
 f.tilt=c.tilt==null?limit(f.tilt+(c.tiltRate||0)*dt*.22,-.18,.26):toward(f.tilt,limit(c.tilt,0,1)*.44-.18,dt*.52);
 const tip=pose(f.x,f.z,f.angle,0,1.76), stopped=Math.abs(f.speed)<.19, top=tops(f);
 const near=[...top.values()].filter(p=>distance(p,tip)<.59&&Math.abs(Math.sin(f.angle-p.angle))<.62).sort((a,b)=>distance(a,tip)-distance(b,tip))[0];
 f.focus=near?.id??null;
 if(!f.carrying&&near&&stopped){
  const engagement=near.y+FORK_OFFSET;
  if(f.height>old+.0002&&old<=engagement+.11&&f.height>=engagement+.035&&f.height<=engagement+.16){
    f.carrying=near;near.pile='in-transit';
  }
 }
 let note;
 if(f.carrying){
  const p=f.carrying;
  const lowerY=f.height-FORK_OFFSET;
  const dock=slots.find(q=>distance(q,tip)<.69);
  const bay=bays.find(q=>Math.abs(tip.x-q.x)<q.w*.48&&Math.abs(tip.z-q.z)<q.d*.48);
  const other=[...top.values()].find(q=>q.pile!=='in-transit'&&distance(q,tip)<.48);
  const dest=dock||bay||other;
  const pile=dest?.pile||dest?.id;
  const supporting=pile&&top.get(pile);
  const base=supporting?supporting.y+RACK:dock?BED:0;
  const onFlatbed=inRect(tip.x,tip.z,-6.3,1.2,12.25,14.25);
  const overlap=[...top.values()].some(q=>q!==p&&q.pile!==pile&&distance(q,tip)<1.00);
  p.x=tip.x;p.z=tip.z;p.y=Math.max(0,lowerY);p.angle=f.angle;
  if(stopped&&lowerY<=base+.055&&f.height<old-.0002&&!overlap&&(!onFlatbed||dock)&&(old-FORK_OFFSET)>=base-.055){
    p.x=dest?.x??tip.x;p.z=dest?.z??tip.z;p.y=base;
    p.angle=supporting?.angle??(dock||bay?0:angle(Math.round(f.angle/Math.PI)*Math.PI));
    p.pile=pile||'yard-'+p.id;f.carrying=null;
  }
  if(f.carrying)note=(dock||bay||other)?'Stop here and lower to set down the '+product[p.kind]+'.':'Carrying '+product[p.kind]+'. Set it down in any open bay.';
 }else if(near)note='Stop and raise the forks to lift the '+product[near.kind]+' pallet ('+Math.round((near.y+FORK_OFFSET)*100)+' cm).';
 const unloaded=f.loads.filter(p=>p!==f.carrying&&!p.pile.startsWith('truck-')).length;
 f.unloaded=unloaded;
 f.hint=unloaded===f.total?'Truck empty. Keep moving pallets or reset the load.':note||'Line up with the truck or any pallet you’ve set down.';
 return f;
}
