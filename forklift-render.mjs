export function createForkliftRenderer({box,wheel,mat,mult,rgb}){
 const pitch=a=>[1,0,0,0,0,Math.cos(a),-Math.sin(a),0,0,Math.sin(a),Math.cos(a),0,0,0,0,1];
 const roll=a=>[Math.cos(a),Math.sin(a),0,0,-Math.sin(a),Math.cos(a),0,0,0,0,1,0,0,0,0,1];
 const body=[
  [-.0,.30,-.10,1.33,.29,1.78,'c98a22'],[0,.58,-.64,1.33,.51,.68,'e7ac32'],
  [0,.57,.34,1.22,.38,1.17,'e5ab32'],[0,.67,-.67,.99,.038,.64,'3e4d48'],
  [0,.94,-.34,.49,.12,.40,'343c3b'],[0,1.02,-.54,.49,.39,.12,'393e3b'],
  [0,1.02,.35,.78,.13,.17,'414b44'],[0,1.14,.25,.31,.06,.19,'1c2d2e'],
  [0,1.94,-.29,1.37,.14,1.27,'34413e'],[0,2.08,-.64,.20,.15,.19,'ff9e23',.43],
  [0,.44,.98,1.05,.11,.22,'4a5554']
 ];
 for(const x of [-.59,.59])for(const z of [-.80,.36])body.push([x,.65,z,.10,1.36,.11,'424e47']);
 for(const x of [-.38,.38])body.push([x,.71,.73,.19,.13,.05,'fff3b8',.45]);
 const render=(f,draw,chicken)=>{
  const pivot=mat(f.x,0,f.z,1,1,1,f.angle);
  const b=(root,arr)=>{const [x,y,z,w,h,d,c,e]=arr;draw(box,mult(root,mat(x,y,z,w,h,d)),rgb(c),e||0)};
  for(const a of body)b(pivot,a);
  for(const z of [-.66,.61])for(const x of [-.72,.72]){
   const radius=z>0?.42:.34, w=mult(mult(pivot,mat(x,radius, z)),roll(Math.PI/2));
   draw(wheel,mult(w,mat(0,-.13,0,radius*2,.26,radius*2)),rgb('2c3531'));
   draw(wheel,mult(w,mat(0,-.142,0,radius*1.03,.284,radius*1.03)),rgb('9b9f87'));
  }
  const mast=mult(mult(pivot,mat(0,.09,.90)),pitch(f.tilt));
  for(const x of [-.405,.405]){
   b(mast,[x,0,0,.13,1.91,.16,'354644']);
   b(mast,[x,.22+f.height*.67,.083,.08,1.40,.095,'738580']);
  }
  b(mast,[0,1.78,0,.89,.12,.14,'394947']);
  b(mast,[0,f.height-.045,.18,1.06,.19,.15,'415451']);
  for(const x of [-.32,.32]){
    b(mast,[x,f.height,.59,.139,.066,.88,'526763']);
    b(mast,[x,f.height+.02,.205,.138,.20,.09,'526763']);
  }
 };
 return render;
}
