export function createUnloadArt({cube,mat,mult,rgb}){
 const tone={bed:'3d494f',rails:'7a8989',steel:'38454a',dark:'161b20',tire:'22282c',hub:'8a968f',body:'e38a2b',trim:'b34d12',roof:'fcb848',glass:'1c4f5e',glint:'4f9499',lamp:'fae8b0',red:'e8311c',wood:'946333',wood2:'bd8547',chicken:'f3ac44',cow:'5488ba',pig:'c7687d',horse:'739147',sheep:'9f78c0'};
 const palette=Object.fromEntries(Object.entries(tone).map(([k,v])=>[k,rgb(v)])), white=[1,1,1];
 const box=(draw,x,y,z,w,h,d,c,glow=0)=>draw(cube,mat(x,y,z,w,h,d),palette[c],glow);
 const rz=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]};
 const parts=[];
 function truckGeometry(){
  const boxes=(...a)=>parts.push([cube,mat(...a.slice(0,6)),palette[a[6]],a[7]||0]);
  const z=13.25;
  boxes(-3.72,.32,z,9.64,.13,1.45,'dark');
  boxes(-2.55,.424,z,7.52,.126,2.0,'bed');
  for(let i=0;i<9;i++)boxes(-6.1+i*.88,.549,z,.04,.01,1.94,'rails');
  boxes(-7.46,.43,z,1.69,1.12,1.79,'body');
  boxes(-7.82,1.48,z,1.03,.13,1.92,'roof');
  boxes(-8.42,.49,z,.63,.535,1.82,'body');
  boxes(-8.34,1.055,z,.056,.443,1.60,'glass');
  boxes(-8.76,.558,z,.096,.19,.89,'dark');
  for(let r=0;r<3;r++)boxes(-8.817,.581+r*.055,z,.026,.016,.73,'rails');
  boxes(-8.74,.399,z,.21,.121,1.94,'rails');
  boxes(1.17,.326,z,.20,.104,1.90,'dark');
  for(const side of [-1,1]){
   boxes(-2.55,.439,z+side*.982,7.55,.105,.07,'rails');
   for(const x of [-7.65,-4.60,-.72]){
    for(let i=0;i<4;i++)parts.push([cube,mult(mult(mat(x,.282,z+side*.869),rz(i*Math.PI/4)),mat(0,-.099,0,.548,.198,.22)),palette.tire,0]);
    boxes(x,.152,z+side*.981,.26,.26,.040,'hub');
   }
   boxes(-7.53,.30,z+side*.943,1.35,.075,.115,'steel');
   boxes(-7.42,.50,z+side*.930,1.58,.80,.055,'trim');
   boxes(-7.72,1.035,z+side*.971,.78,.43,.042,'glass');
   boxes(-7.70,1.421,z+side*.997,.57,.035,.021,'glint');
   boxes(-7.02,.98,z+side*.987,.18,.039,.027,'steel');
   boxes(-8.15,1.089,z+side*1.138,.109,.162,.064,'steel');
   boxes(-8.764,.557,z+side*.67,.052,.15,.29,'lamp',.13);
   boxes(1.229,.459,z+side*.79,.05,.075,.18,'red',.08);
  }
 }
 truckGeometry();
 function truck(draw){for(const part of parts)draw(...part)}
 function load(p,draw,props){
  const frame=mat(p.x,p.y,p.z,1,1,1,p.angle||0);
  const block=(x,y,z,w,h,d,c)=>draw(cube,mult(frame,mat(x,y,z,w,h,d)),palette[c]);
  for(const x of [-.79,0,.79])block(x,.006,0,.14,.12,1.50,'wood');
  for(const z of [-.62,-.31,0,.31,.62])block(0,.126,z,1.76,.065,.246,'wood2');
  for(const x of [-.823,.823])for(const z of [-.697,.697])block(x,.191,z,.075,.609,.075,'steel');
  for(const y of [.381,.729]){
   for(const x of [-.823,.823])block(x,y,0,.045,.041,1.43,'rails');
   for(const z of [-.70,.70])block(0,y,z,1.68,.041,.047,'rails');
  }
  for(const z of [-.736,.736])block(.63,.24,z,.23,.151,.027,p.kind);
  const mesh=props[p.kind];if(!mesh)return;
  const place=(x,z,s,yaw)=>draw(mesh,mult(frame,mat(x,.191,z,s,s,s,yaw)),white);
  if(p.kind==='chicken'){
   for(let row=0;row<2;row++)for(let col=0;col<4;col++)place((col-1.5)*.343,(row-.5)*.584,.453,row?Math.PI:0);
  }else{
   const s={pig:.427,sheep:.435,cow:.48,horse:.47}[p.kind];
   for(let row=0;row<2;row++)for(let col=0;col<2;col++)place((col-.5)*.705,(row-.5)*.654,s,p.kind==='horse'?((row+col)%2)*Math.PI:row*Math.PI);
  }
 }
 return {truck,load};
}
