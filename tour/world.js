// Shared shell, walkable surfaces and furniture. Colliders and contact
// shadows are authored with each object so the three stay aligned.
const barriers=[[],[]],propCache=new Map();
let batches=[],layers=[],atlasDirty=true;
const shadow=document.createElement('canvas');shadow.width=2048;shadow.height=4096;
const sh=shadow.getContext('2d');
function world(){
 const custom=mode==='custom';
 barriers.forEach(a=>a.length=0);batches=[];layers=[];
 const keys=new Map();
 sh.resetTransform();sh.fillStyle='#fff';sh.fillRect(0,0,2048,4096);
 let vertices=[],level=0,origin=[0,0,0],scale=1,zone='street';
 const black=0x272d30,oil=0x403832,brass=0xc29755,wood=0x865336,cream=0xf2ece2,white=0xfff8e9,stone=0x988c80,light=0xffd993;
 const color=h=>parseInt(h.slice(1),16);
 function batch(){
  if(!vertices.length)return;
  let minX=1e4,maxX=-1e4,minZ=1e4,maxZ=-1e4,minY=1e4,maxY=-1e4;
  for(let i=0;i<vertices.length;i+=12){
   minX=Math.min(minX,vertices[i]);maxX=Math.max(maxX,vertices[i]);
   minY=Math.min(minY,vertices[i+1]);maxY=Math.max(maxY,vertices[i+1]);
   minZ=Math.min(minZ,vertices[i+2]);maxZ=Math.max(maxZ,vertices[i+2]);
  }
  batches.push({mesh:new Float32Array(vertices),bounds:[minX,minY,minZ,maxX,maxY,maxZ],zone});vertices=[];
 }
 function vtx(pt,n,u,v,m,k){
  vertices.push(origin[0]+pt[0]*scale,origin[1]+pt[1]*scale,origin[2]+pt[2]*scale,n[0],n[1],n[2],k[0],k[1],k[2],m,u,v);
 }
 function face(a,b,c,d,n,m,k,uv=[0,0,1,1]){
  k=col(k);let [u,v,r,s]=uv;
  vtx(a,n,u,v,m,k);vtx(b,n,r,v,m,k);vtx(c,n,r,s,m,k);vtx(a,n,u,v,m,k);vtx(c,n,r,s,m,k);vtx(d,n,u,s,m,k)
 }
 function soft(x,z,w,l,alpha=.42,y=level){
  sh.save();sh.translate((x+128)*8,(z+64)*8+2048*y);sh.scale(w*8,l*8);
  const grad=sh.createRadialGradient(0,0,.12,0,0,1);
  grad.addColorStop(0,'rgba(0,0,0,'+alpha+')');grad.addColorStop(.64,'rgba(0,0,0,'+alpha*.52+')');grad.addColorStop(1,'#0000');
  sh.fillStyle=grad;sh.fillRect(-1,-1,2,2);sh.restore();
 }
 function block(x,z,w,l,margin=1.32,shade=true){
  barriers[level].push([x-w/2-margin,x+w/2+margin,z-l/2-margin,z+l/2+margin]);
  if(shade)soft(x,z,w*.82+1,l*.85+1,.54)
 }
 function layer(id,key,faceID){
  const page=decor[id][key],idx=faceID??(decor[id][key+'Face']||0),name=page+'-'+idx;
  if(!keys.has(name)){
   keys.set(name,layers.length);
   const d=pageList.get(page);layers.push({page,idx,name,gloss:d.finish==='Glossy'?1:d.group===5||d.group===6?.08:.28,grain:d.group>=5&&d.group<=7||id==='bath'?.82:.28});
  }
  return keys.get(name)+40;
 }
 function dimension(id,k){
  let [w,h]=tileSize(decor[id][k]).map(v=>v/.15);
  return k==='floor'&&decor[id].turn?[h,w]:[w,h];
 }
 function floor(id,x1,x2,z1,z2,y=H*level){
  const [u,v]=dimension(id,'floor');
  if(fullSet(decor[id],'floor')){
   const page=decor[id].floor,grid=setGrid(page,x2-x1,z2-z1,u,v);
   for(let j=0;j<grid.rows;j++)for(let i=0;i<grid.cols;i++){
    const x=x1+i*u,z=z1+j*v,r=Math.min(x+u,x2),b=Math.min(z+v,z2);
    const piece=grid.ids[j*grid.cols+i];
    face([x,y,z],[r,y,z],[r,y,b],[x,y,b],Y,layer(id,'floor',piece),[decor[id].turn?1:0,0,0],[0,0,(r-x)/u,(b-z)/v]);
   }
   return
  }
  face([x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2],Y,layer(id,'floor'),[decor[id].turn?1:0,0,0],[x1/u,z1/v,x2/u,z2/v])
 }
 function panel(id,x,z,dx,dz,h,base,n,offset=0,total=Math.hypot(dx,dz)){
  const length=Math.hypot(dx,dz);
  if(fullSet(decor[id],'wall')){
   const [u,v]=dimension(id,'wall'),grid=setGrid(decor[id].wall,total,h,u,v);
   const flip=n[2]<0||n[0]>0;
   const point=(along,up)=>[x+along*dx/length,base+up,z+along*dz/length];
   for(let j=0;j<grid.rows;j++){
    const bottom=j*v,top=Math.min(bottom+v,h);
    for(let i=Math.floor(offset/u);i<grid.cols&&i*u<offset+length-1e-7;i++){
     const l=Math.max(0,i*u-offset),r=Math.min(length,(i+1)*u-offset);
     if(r<=l)continue;
     const piece=grid.ids[j*grid.cols+i],left=(offset+l)/u-i,right=(offset+r)/u-i;
     face(point(l,top),point(r,top),point(r,bottom),point(l,bottom),n,layer(id,'wall',piece),
      [0,0,0],[flip?1-left:left,1-(top-bottom)/v,flip?1-right:right,1])
    }
   }
   return
  }
  for(const [lo,hi,k] of wallBands(id,h)){
   if(hi<=lo)continue;
   const plain=k==='paint',[u,v]=plain?[1,1]:dimension(id,k);
   const material=plain?18:layer(id,k);
   face([x,base+hi,z],[x+dx,base+hi,z+dz],[x+dx,base+lo,z+dz],[x,base+lo,z],n,material,
    plain?color(decor[id].paint):[0,0,0],[offset/u,0,(offset+length)/u,(hi-lo)/v]);
  }
 }
 interior(face,vtx,-1,kit=>{
  const {box,round,post,tube,lathe,pendant,plant,vase,books}=kit;
  function group(id,k){
   batch();zone=id;level=k;origin=[0,0,0];scale=1;
  }
  function prop(id,name,x,y,z,s=1){
   batch();zone=id;
   if(!propCache.has(id)){
    origin=[x,y,z];scale=s;kit[name]();batch();propCache.set(id,batches.pop());origin=[0,0,0];scale=1;
   }
   batches.push(propCache.get(id));
  }
  // Wall parallel to X or Z with two independently editable finishes.
  // Split the shell, its skirting and the physical collider at each door.
  function wall(axis,at,a,b,neg,pos,gaps=[],height=20){
   const alongX=axis==='x',base=level*H;
   const beam=(c,y,w,h,l,mat,type=10,shift=0)=>{
    if(alongX)box(c,base+y,at+shift,w,h,l,mat,type);
    else box(at+shift,base+y,c,l,h,w,mat,type)
   };
   function span(s,e){
    if(e-s<.01)return;
    const len=e-s,c=(s+e)/2;
    block(alongX?c:at,alongX?at:c,alongX?len:.51,alongX?.51:len,1.28,false);
    beam(c,height/2,len,height,.5,cream,18);
    for(const sign of [-1,1]){
     const id=sign<0?neg:pos;if(!id)continue;
     const k=at+sign*.275;
     if(alongX)panel(id,s,k,len,0,height,base,[0,0,sign],s-a,b-a);
     else panel(id,k,s,0,len,height,base,[sign,0,0],s-a,b-a);
     beam(c,.25,len,.5,.13,0x968370,12,sign*.34);
    }
    soft(alongX?c:at,alongX?at:c,alongX?len*.74:2.4,alongX?2.4:len*.74,.37);
   }
   let edge=a;
   for(const [l,r,kind] of gaps){
    span(edge,l);edge=r;const center=(l+r)/2,w=r-l,win=kind==='glass',trim=win?black:wood;
    const top=win?17.5:16.2;
    beam(center,(top+height)*.5,w,height-top,.54,cream,18);
    for(const side of [l,r]){
     beam(side,top*.5,.53,top,.9,trim,11);
     beam(side,top*.5,.14,top,.96,brass,16)
    }
    beam(center,top-.08,w+.51,.48,.92,trim,11);
    if(win){
     beam(center,1,w,2,.55,cream,18);
     beam(center,2.05,w,.34,1,black,13);
     beam(center,9.6,w,15.05,.08,0x608094,21);
     for(let u=l+4;u<r-.25;u+=4)beam(u,9.74,.21,15.8,.38,black,13);
     beam(center,14.31,w,.17,.39,black,13);
     block(alongX?center:at,alongX?at:center,alongX?w:.6,alongX?.6:w,1.38,false)
    }else{
     beam(center,.029,w,.046,1,0x9c907e,12);
     beam(center,top-.36,w,.08,.82,light,20);
    }
   }
   span(edge,b);
  }
  function ceiling(x1,x2,z1,z2,h=20){
   const x=(x1+x2)/2,z=(z1+z2)/2,y=H*level+h,w=x2-x1,l=z2-z1;
   box(x,y+.455,z,w,.91,l,0xf6f2e9,18);
   if(w<12||l<9)return;
   for(const s of [-1,1]){
    box(x,y-.22,z+s*(l/2-1),w,.45,2,cream,18);
    box(x,y-.455,z+s*(l/2-1.9),w,.082,.107,light,20);
    box(x+s*(w/2-1),y-.22,z,2,.45,l,cream,18);
    box(x+s*(w/2-1.85),y-.455,z,.092,.08,l,light,20);
    for(let j=z1+4;j<z2-2;j+=8){
     post(x+s*(w/2-4),y-.15,j,y,.36,black,13,10);
     post(x+s*(w/2-4),y-.175,j,y-.14,.27,white,20,10)
    }
   }
  }
  function rail(x,z,x2,z2,y,h=6){
   const n=Math.ceil(Math.hypot(x2-x,z2-z)/4);
   for(let i=0;i<=n;i++)post(mix(x,x2,i/n),y,mix(z,z2,i/n),y+h,.11,black,13,8);
   for(let a of [.8,2.4,4,h])tube([x,y+a,z],[x2,y+a,z2],a===h?.19:.075,a===h?wood:black,13,8);
   block((x+x2)/2,(z+z2)/2,Math.abs(x-x2)+.1,Math.abs(z-z2)+.1,1.23,false)
  }
  function pot(x,z,h=9,k=1){
   plant(x,level*H,z,h,k,0xdbc9aa);block(x,z,k*2.3,k*2.3,1.1)
  }
  function seat(x,y,z,r,shade,alt){
   round(x,y+1.43,z,6.05,2.7,5.95,alt?.4:1.29,shade,17,4,r);
   round(x,y+2.69,z,5.18,.69,4.67,.32,0xe1cfaa,17,3,r);
   round(x+Math.sin(r)*2.39,y+3.58,z-Math.cos(r)*2.39,6.13,4.37,1.37,alt?.32:.59,shade,17,4,r,-.16);
   for(let s of [-1,1]){
    round(x+s*Math.cos(r)*2.51,y+2.38,z+s*Math.sin(r)*2.51,1.14,2.41,5.39,.35,shade,17,3,r);
    post(x+s*Math.cos(r)*2,y,z+s*Math.sin(r)*2,y+.48,.2,brass,16,10)
   }
   if(!alt)round(x,y+3.82,z-1.22,3.54,2.13,1.03,.51,0xcd9159,17,4,r,.23);
  }
  function movable(id,x,z){
   const f=decor[id];if(f.furn==='none')return;
   if(id==='custom'){
    const [w,l]=measure(),r=f.furn==='square'?5.81:4.35;
    x=clamp(x+f.dx,-w/2+r,w/2-r);z=clamp(z+f.dz,r,l-r-2.6)
   }else{
    x+=f.dx;z+=f.dz;
    if(id==='dining')z=clamp(z,39,41);
    if(id==='balcony')z=clamp(z,54.9,56.3);
    if(id==='garage')x=clamp(x,48,56);
   }
   const c=color(f.fabric),r=f.rot*PI/180,y=H*level,alt=f.furn==='square';
   if(id==='dining'){
    const xx=(a,b)=>x+a*Math.cos(r)-b*Math.sin(r),zz=(a,b)=>z+a*Math.sin(r)+b*Math.cos(r);
    round(x,y+4.98,z,16,.5,6.4,alt?.2:2.82,alt?0x432d24:0xe2cbae,12,6,r);
    for(let k of [-1,1]){
     post(xx(4*k,0),y,zz(4*k,0),y+4.8,1.23,wood,24);
     for(let u of [-5.4,0,5.4]){
      const cx=xx(u,k*4.9),cz=zz(u,k*4.9);
      round(cx,y+2.63,cz,3.5,.65,3.44,.3,c,17,3,r);
      round(xx(u,k*6.25),y+3.89,zz(u,k*6.25),3.63,3.86,.58,.23,c,17,3,r);
      for(let a of [-1,1])for(let b of [-1,1])post(xx(u+a*1.32,k*4.9+b*1.27),y,zz(u+a*1.32,k*4.9+b*1.27),y+2.48,.104,wood,11,8);
      post(xx(u,k*1.83),y+5.24,zz(u,k*1.83),y+5.35,1.037,white,15,21)
     }
    }
    vase(x,y+5.23,z,2.6,1,c);block(x,z,18,14)
   }else if(id==='shop'||id==='custom'&&alt){
    round(x,y+2,z,10,4,4.7,.25,c,11,4,r);
    round(x,y+4.13,z,10.6,.31,5.2,.11,cream,12,3,r);
    books(x,y+4.31,z,3);block(x,z,10,5)
   }else if(id==='garage'){
    car(x,z,c,alt,r);block(x,z,13+Math.abs(Math.sin(r))*21,27)
   }else if(['shrine','bath','kitchen'].includes(id)){
    if(alt)box(x,y+1.57,z,3.8,3.13,3.8,c,11,r);
    else lathe(x,y,z,[[0,1.58],[.4,1.57],[2.5,.99],[3,1.65],[3.45,1.62],[3.45,0]],c,17,24);
    block(x,z,3.5,3.5)
   }else{
    seat(x,y,z,r,c,alt);block(x,z,6,5.85)
   }
  }
  function car(x,z,c,alt,r){
   const j=alt?1:0;
   const pt=(a,b,d)=>[x+a*Math.cos(r)-d*Math.sin(r),b,z+a*Math.sin(r)+d*Math.cos(r)];
   const shape=(a,b,d,w,h,l,cr,clr,m)=>round(...pt(a,b,d),w,h,l,cr,clr,m,5,r);
   shape(0,3.5,0,12.2,4.8,26,1.67,c,16);
   shape(0,5.05,.2,12,2.22,24.95,1.05,c,16);
   shape(0,6.9+j*.55,-1.45,10.96,5.05+j,15.77,2.11,0x1a2f40,14);
   shape(0,9.28+j,-1.84,10,.65,13,.318,c,16);
   shape(0,3.2,12.9,8,2.43,.4,.18,black,13);
   for(let i=0;i<5;i++)shape(0,2.22+.44*i,13.13,7.6,.074,.06,.029,0xb4bbbf,16);
   for(let s of [-1,1]){
    shape(4.41*s,4.95,12.65,2.68,1.21,.76,.35,white,20);
    shape(s*6.27,6.87,4.6,1.61,.87,1.3,.3,c,16);
    shape(s*5.39,7.21,-1,.31,4.12,.6,.12,c,16);
    for(let k of [-8.23,8.23]){
     const ax=(a,d,rad,col,m)=>tube(pt(s*a,2.3,k),pt(s*d,2.3,k),rad,col,m,28);
     ax(4.7,6.37,2.34,0x15191b,13);ax(6.36,6.46,1.55,0xb5b9b7,16);ax(6.45,6.49,.91,black,13);
     for(let i=0;i<7;i++)tube(pt(s*6.53,2.3,k),pt(s*6.53,2.3+Math.sin(i*TAU/7)*1.45,k+Math.cos(i*TAU/7)*1.45),.134,0xbfc0be,16,7)
    }
   }
  }
  if(custom){
   group('custom',0);const [w,l,h]=measure(),a=w/2;
   floor('custom',-a,a,0,l);ceiling(-a,a,0,l,h);
   wall('x',0,-a,a,null,'custom',[],h);wall('x',l,-a,a,'custom',null,[],h);
   wall('z',-a,0,l,null,'custom',[],h);wall('z',a,0,l,'custom',null,[],h);
   movable('custom',0,l*.37);batch();return
  }
  group('hall',0);
  floor('hall',-27,27,0,50);ceiling(-27,15.92,0,50);ceiling(15.92,27,0,10);ceiling(15.92,27,43,50);
  wall('x',50,-27,27,'hall','street',[[-22,-9,'glass'],[-6.4,6.4],[11,23,'glass']]);
  wall('x',0,-27,27,'court','hall',[[-25,-16]]);
  wall('z',-27,0,30,'kitchen','hall',[[19,28]]);
  wall('z',-27,30,50,'dining','hall',[[35,45]]);
  wall('z',27,0,32,'hall','shrine',[[1.1,9.3]]);
  wall('z',27,32,50,'hall','garage');
  // Deep open timber doorway to the portico.
  for(const s of [-1,1]){
   box(s*6.25,7.96,48.35,.31,15.92,3.21,wood,11);
   for(let i=1;i<=7;i++)box(s*6.1,7.96,46.66+i*.42,.109,15.89,.084,brass,16);
   post(s*5.92,5,47.35,8.5,.124,brass,16,10);block(s*6.25,48.35,.3,3.21,.55);
  }
  prop('hall','lounge',-2,0,.54);
  block(-2,2.6,25,4);block(-1.6,15.2,13,7.7);block(8.4,14,6.82,17.5);block(-16,16,6.5,6.9);
  block(-20,5,2.4,2.4);movable('hall',-17,29);
  group('stairs',0);
  barriers[0].push([14.76,27.3,10,43]);
  soft(20.86,26.48,7.5,24,.5);
  const rise=H/flight.n,run=33/flight.n;
  for(let i=0;i<flight.n;i++){
   const z=43-i*run,y=rise*(i+1);
   box(21,y/2-.025,z-run/2,10,y-.05,run-.05,0xa28361,11);
   face([16,y,z-run],[26,y,z-run],[26,y,z],[16,y,z],Y,layer('stairs','steps',0),[0,0,0],[0,0,1.54,1]);
   face([16,y,z],[26,y,z],[26,y-rise,z],[16,y-rise,z],Z,layer('stairs','steps',1),[0,0,0],[0,0,1.54,1]);
   box(21,y-.083,z+.042,10,.1,.1,brass,16);
   box(21,y-.16,z+.006,9.52,.074,.06,light,20);
   for(let s of [16.15,25.85]){
    post(s,y,z-.43,y+5.83,.098,black,13,9);
    post(s,y,z-1.21,y+6.32,.06,black,13,8);
    if(i===0){
     post(s,y,z-.39,y+6.15,.18,brass,16,12);
     for(let k of [1.44,3.5,5.86])tube([s,y+k,z-.43],[s,H+k+.26,10],k>5?.2:.07,k>5?wood:black,13,12)
    }
   }
  }
  for(let i=0;i<19;i++)box(26.54,20,11+i*1.72,.28,39.5,.16,i%4?wood:light,i%4?11:20);
  group('kitchen',0);
  floor('kitchen',-75,-27,0,30);ceiling(-75,-27,0,30);
  wall('x',0,-75,-27,'court','kitchen');wall('z',-75,0,30,'street','kitchen',[[8,22,'glass']]);
  wall('x',30,-75,-27,'kitchen','dining',[[-58,-44]]);
  prop('kitchen','kitchen',-51,0,.4,.97);block(-51,3,47,5.9);block(-52,15,18,10);block(-33,11,3,3);
  movable('kitchen',-66,13);
  group('dining',0);floor('dining',-75,-27,30,50);ceiling(-75,-27,30,50);
  wall('z',-75,30,50,'street','dining');wall('x',50,-75,-27,'dining','street',[[-64,-40,'glass']]);
  for(let i of [-5,0,5])pendant(-51+i,40,12.7,1.38,0x9c7641);
  movable('dining',-51,40);pot(-69,35);
  group('shrine',0);
  floor('shrine',27,75,0,32);ceiling(27,75,0,32);
  wall('x',0,27,75,'court','shrine');wall('z',75,0,32,'shrine','street',[[14,24,'glass']]);
  wall('x',32,27,75,'shrine','garage',[[35,43,'glass'],[55,70,'glass']]);
  prop('shrine','shrine',51,0,.5);block(51,5.25,33,11.5);movable('shrine',65,20);
  group('gallery',1);
  for(let rect of [[-27,16,0,50],[16,27,0,10],[16,27,43,50]])floor('gallery',...rect);
  ceiling(-27,27,0,50);
  wall('x',0,-27,27,'terrace','gallery',[[-22,-10,'glass'],[-5,6]]);
  wall('z',27,0,32,'gallery','bath',[[1.1,9.3]]);
  wall('z',27,32,50,'gallery','street');
  wall('z',-27,0,50,'bedroom','gallery',[[25,36]]);
  wall('x',50,-27,27,'gallery','street',[[-20,-8,'glass'],[-5,6],[9,22,'glass']]);
  rail(15.92,10,15.92,43,H);rail(16,43,26.98,43,H);rail(26.1,10,26.1,43,H);
  movable('gallery',-13,16);
  {
   round(-6,H+1.66,17,5,.4,5,1.96,0x9e7458,11,4);
   post(-6,H,17,H+1.66,.9,black,13);
   books(-6,H+2,17,3)
  }
  pot(-22,5);pot(-22,43);
  for(let i=0;i<8;i++){
   const a=i*2.4,x=-6+3.8*Math.cos(a),z=25+3.8*Math.sin(a),y=35+Math.cos(i)*1.85;
   post(x,y,z,41,.041,brass,16,7);round(x,y,z,1.5,1.5,1.5,.74,light,20,4);
  }
  group('bedroom',1);floor('bedroom',-75,-27,0,50);ceiling(-75,-27,0,50);
  wall('x',0,-75,-27,'street','bedroom');wall('x',50,-75,-27,'bedroom','street',[[-65,-39,'glass']]);
  wall('z',-75,0,50,'street','bedroom',[[8,23,'glass']]);
  prop('bedroom','bedroom',-51,H,.46,.976);block(-51,10,15,20);block(-51,23.5,13,4);block(-30,11,5,21);
  block(-67.5,14.5,7,7);block(-51,2.95,26,5);movable('bedroom',-65,32);
  group('bath',1);floor('bath',27,75,0,32);ceiling(27,75,0,32);
  wall('x',0,27,75,'street','bath');wall('z',75,0,32,'bath','street',[[12,26,'glass']]);wall('x',32,27,75,'bath','street',[[38,63,'glass']]);
  prop('bath','bath',53.4,H,.5,.88);block(53.4,2.21,13,3.85);block(40.5,6.2,13.54,9.4);block(62.2,5.9,.3,10);movable('bath',69,22);
  group('balcony',1);
  floor('balcony',-23,26,50,61);box(1.5,H-.57,55.55,49,1.03,11.2,white,18);
  rail(-23,50,-23,61,H);rail(-23,61,26,61,H);rail(26,61,26,50,H);
  pot(-20,54,7);pot(22,58,8);movable('balcony',15,55.4);
  for(let k=0;k<2;k++)box(1.5,41.31+k*.78,55.5,51+k,.84,13+2*k,k?black:cream,18);
  for(let i=-19;i<27;i+=6)post(i,40.72,58,40.91,.33,light,20,12);
  group('terrace',1);
  floor('terrace',-27,27,-32,0);box(0,H-.55,-16,54,1,32,cream,18);
  rail(-27,0,-27,-32,H);rail(-27,-32,27,-32,H);rail(27,-32,27,0,H);
  for(let x of [-24,24])for(let z of [-29,-4]){
   box(x,30.65,z,.66,19.3,.66,wood,11);block(x,z,.75,.75)
  }
  for(let x=-26;x<=26;x+=2.6)box(x,40.51,-16,.57,1.01,33,wood,11);
  pot(-20,-25);pot(20,-25);movable('terrace',-14,-17);
  group('court',0);
  floor('court',-90,90,-44,0);
  for(let z of [-29,-4])for(let x of [-26.3,25]){
   post(x,0,z,20,1.26,wood,11,16,.83);block(x,z,2.9,2.9);
   for(let h of [.45,2,18,19.58])lathe(x,h-.31,z,[[0,1.47],[.14,1.64],[.31,1.43],[.62,1.48]],brass,16,16)
  }
  for(let x of [-12,12])pendant(x,-14,13.8,1.63,brass);
  lathe(0,0,-20,[[0,7],[.45,7],[.58,6.63],[1.48,6.55],[1.53,7],[1.91,7],[1.94,6.1],[.34,6.1]],0xb67543,11,32);
  post(0,0,-20,1.53,6.3,0x4a9891,14,36);
  for(let i=0;i<16;i++){
   const a=TAU*i/16;post(Math.cos(a)*8,.01,-20+Math.sin(a)*8,.16,.74,i%2?0xdd9925:0xcf4124,18,10)
  }
  plant(0,1.52,-20,11,1,0x99492e);block(0,-20,14,14);movable('court',32,-23);
  for(let x=-69;x<=76;x+=24)pot(x,-38,11);
  group('garage',0);
  floor('garage',27,76,32,96);
  box(51.5,20.45,54,49,1,44,cream,18);box(51.5,21.21,54,50,.76,45,black,13);
  for(let x of [29,74])for(let z of [37,74]){
   box(x,10,z,1.52,20,1.52,stone,12);box(x,13,z+.8,.5,3,.18,light,20);block(x,z,1.63,1.63)
  }
  for(let x=30;x<75;x+=2.1)box(x,19.65,54,.19,.43,43.9,wood,11);
  for(let x of [36,47,59,70])box(x,19.32,56,.15,.12,31,light,20);
  movable('garage',52,56);
  group('shop',0);
  floor('shop',-78,-36,60,89);ceiling(-78,-36,60,89);
  wall('x',60,-78,-36,'street','shop');wall('z',-78,60,89,'street','shop');wall('z',-36,60,89,'shop','path',[[73,82]]);
  wall('x',89,-78,-36,'shop','street',[[-75,-63,'glass'],[-61,-50],[-48,-38,'glass']]);
  box(-57,20.37,89,43,3.43,2,0x0a2842,13);
  face([-76,22.01,90.1],[-38,22.01,90.1],[-38,18.83,90.1],[-76,18.83,90.1],Z,31,white);
  for(let j=0;j<6;j++){
   const x=-73+j*6.31;
   box(x,10,60.76,6,14.22,.36,black,13);
   for(let i=0;i<2;i++){
    const z=61.02,y=16.74-i*6.81;
    const page=[15,22,16,19,128,9,43,20,49,112,121,42][j+i*6];
    const obj={wall:page};decor.sample=obj;
    face([x-2.86,y,z],[x+2.86,y,z],[x+2.86,y-6.61,z],[x-2.86,y-6.61,z],Z,layer('sample','wall'),[0,0,0],[0,0,1,2]);
   }
  }
  delete decor.sample;movable('shop',-58,71);pot(-74,82,8);
  group('street',0);
  box(0,-1.36,44,409,.97,329,0x809359,30);
  box(0,-.56,147,350,1,101,0x71777b,29);
  floor('street',-14,27,50,96);
  floor('path',-36,-14,50,96);
  floor('gate',-84,84,96,102,.018);
  box(0,-1.95,0,1100,.18,1100,0x6c8456,30);
  for(let j=-12;j<=12;j++)box(j*17,-.047,128,8.5,.012,.63,0xe9e0d0,18);
  for(let z of [54,63,72,81,90])for(let x of [-33,-16]){
   pot(x,z,6.5);post(x+1,0,z,2,.22,black,13,8);post(x+1,2,z,2.78,.22,light,20,8)
  }
  for(let x of [-24,25]){
   box(x,10,58,1.62,20,1.68,0xc7ac84,12);box(x,8,58.93,.52,4,.09,light,20);block(x,58,1.9,1.9);
   pot(x+(x>0?-3:3),61,9.21);
  }
  for(let x of [-73,-34,-29,26,73]){
   const z=x===73?32:50;
   box(x,21,z+.8,1.55,42,1.59,0xfff5e8,18);
   box(x-.56,21,z+1.64,.13,39,.07,light,20)
  }
  for(let [a,b,z] of [[-76,28,51],[26,76,33]]){
   box((a+b)/2,41.9,z-25,b-a,1.21,52,cream,18);
   box((a+b)/2,42.77,z-24.8,b-a+.7,.57,52.1,black,13);
   box((a+b)/2,41.74,z+1.06,b-a,.16,.11,light,20)
  }
  for(let x=-74;x< -29;x+=1.24)box(x,20.39,51,.47,1.58,1.1,wood,11);
  // A continuous boundary, two open gates, and a planted skyline.
  for(const [l,r] of [[-89,-65],[-46,-34],[15,34],[67,89]]){
   box((l+r)/2,3,96,r-l,6,1,stone,12);
   panel('gate',l,96.53,r-l,0,6,0,Z);
   box((l+r)/2,6.22,96,r-l,.49,1.37,black,13);block((l+r)/2,96,r-l,1);
   for(let x of [l,r]){
    box(x,5,96,2.1,10,2.2,stone,12);box(x,10.18,96,2.2,.38,2.28,black,13);
    box(x,7.77,97.13,.69,1.41,.14,light,20)
   }
  }
  for(let s of [-1,1]){
   box(89*s,4,24,1.07,8,144,cream,18);block(89*s,24,1,144);
   for(let z=-46;z<109;z+=16){
    tree(s*(92+Math.cos(z)*4),z,17+Math.cos(z)*6)
   }
  }
  box(0,4,-45,180,8,1,cream,18);
  for(let x=-102;x<=109;x+=16){tree(x,-55,23+Math.cos(x)*6);tree(x,192,17+Math.sin(x)*6)}
  for(const x of [-31,13,37,65]){
   for(let j=0;j<12;j++)box(x,1+j*.64,89,.45,.49,13,j===0||j===11?black:wood,11);
   for(let z of [82.5,95.5])box(x,4.5,z,.54,8.1,.55,black,13);block(x,89,.5,13)
  }
  for(let x of [-81,82])for(let z of [52,83]){
   tree(x,z,19);block(x,z,3,3)
  }
  function tree(x,z,h){
   post(x,-.84,z,h,.69,0x725237,11,8,.36);soft(x,z,h*.38,h*.46,.45);
   for(let j=0;j<8;j++){
    const a=j*2.4,r=3+j%3,dy=(j%4)*2.25;
    const xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r;
    tube([x,h*.46,z],[xx,h+dy,zz],.24,wood,11,5,.14);
    lathe(xx,h+dy-5,zz,[[0,.5],[1.5,4],[4,5.3],[7,4.76],[10,1.65],[10.3,0]],[0x386048,0x6c833f,0x497045,0x799963][j%4],19,8)
   }
  }
  batch();
 });
 atlasDirty=true
}
