// Units match the original designer. One unit = 150 mm. The camera looks
// towards -Z at yaw zero. A floor is 3.15 m high including the slab.
const H=21,eyeLevel=10.55,flight={left:16,right:26,top:10,bottom:43,n:18};
const areas={
 street:['House exterior',0,0,154,0,.075,128,48],
 gate:['Boundary & gate',0,0,113,0,-.05,9,48],
 path:['Garden pathway',0,-23,88,0,-.18,16,52],
 garage:['Car parking',0,40,85,.27,-.12,18,49],
 shop:['Commercial shop',0,-55,85,0,-.1,22,42],
 hall:['Entrance hall',0,0,46,.06,-.09,15,42],
 dining:['Dining room',0,-33,45,-1.26,-.17,22,42],
 kitchen:['Kitchen',0,-51,28,0,-.11,116,43],
 shrine:['Pooja room',0,51,29,0,-.095,121,42],
 court:['Indian courtyard',0,-20,-6,.92,-.08,9,50],
 stairs:['Staircase',0,21,48,0,.322,15,42],
 gallery:['Upper lounge',1,20,5,-1.57,-.075,22,42],
 bedroom:['Bedroom',1,-51,39,0,-.1,22,43],
 bath:['Luxury bathroom',1,51,28,0,-.09,112,212],
 balcony:['Balcony',1,-11,55,1.75,-.13,16,52],
 terrace:['Terrace',1,1,-5,-.18,-.1,9,51],
 custom:['My room',0,0,26,0,-.14,15,42],
 photo:['My photo',0,0,0,0,0,22,43]
};
const furnitureNames={hall:'Lounge chair',dining:'Dining set',gallery:'Reading chair',bedroom:'Accent chair',balcony:'Outdoor chair',terrace:'Patio chair',custom:'Furniture',court:'Garden seat',shop:'Display island',kitchen:'Kitchen stool',bath:'Spa stool',shrine:'Low seat',garage:'Car'};
const outside=new Set(['street','gate','garage','path','court','balcony','terrace']);
const dims={width:16,length:19,height:10};
const measure=()=>[dims.width*2.032,dims.length*2.032,dims.height*2.032];
const defaults=id=>({wall:areas[id][6],floor:areas[id][7],accent:20,border:16,steps:63,
 wallFace:0,accentFace:0,borderFace:0,style:'plain',band:1.2,thick:.15,paint:'#e6dac6',fabric:id==='garage'?'#37586b':id==='dining'?'#927052':'#41605a',furn:'soft',dx:0,dz:0,rot:0,turn:false});
const decor=Object.fromEntries(Object.keys(areas).map(k=>[k,defaults(k)]));
for(const cfg of Object.values(decor)){
 choosePrint(cfg,'floor',cfg.floor,false);
 choosePrint(cfg,'wall',cfg.wall,false)
}
let room='street',cam={},mode='house',night=false,zoomLevel=1,frame=0,walking=null,live=false;
const inStair=(x,z)=>x>=flight.left&&x<=flight.right&&z>=flight.top&&z<=flight.bottom;
const stairProgress=z=>clamp((flight.bottom-z)/(flight.bottom-flight.top));
function stairY(z){
 const f=stairProgress(z)*flight.n,t=f%1;
 return H*(Math.floor(f)+.52*t+.48*smooth(.02,.78,t))/flight.n;
}
function where({x,z,level}){
 if(mode==='custom'||mode==='photo')return mode;
 if(inStair(x,z)||(!level&&x>16&&x<26&&z>43&&z<49))return 'stairs';
 if(level){
  if(z<0)return 'terrace';
  if(z>50)return 'balcony';
  return x<-27?'bedroom':x>27?'bath':'gallery';
 }
 if(z<0)return 'court';
 if(z>124)return 'street';
 if(z>94)return 'gate';
 if(x<-36&&z>=60&&z<89)return 'shop';
 if(x>27&&z>32)return 'garage';
 if(z>=50)return x<-14?'path':'street';
 if(x<-27)return z<30?'kitchen':'dining';
 return x>27?'shrine':'hall';
}
function resetCamera(id){
 const [,level,x,z,yaw,pitch]=areas[id];
 cam={level,x,z,yaw,pitch,y:level*H};zoomLevel=1;
 if(id==='custom')cam.z=measure()[1]-2.5;
}
function canMove(x,z){
 if(mode==='custom'){
  const [w,l]=measure();if(Math.abs(x)>w/2-1.65||z<1.6||z>l-1.65)return false;
 }else{
  const on=inStair(x,z);
  if(on){
   if(x<17.65||x>24.85)return false;
   if(!inStair(cam.x,cam.z)&&(cam.level===1?cam.z>10:cam.z<43))return false;
   // Only enter or leave the stair run at the two landings.
   return true;
  }
  if(inStair(cam.x,cam.z)&&z>=10&&z<=43)return false;
  if(cam.level===1){
   if(x< -73||x>73||z< -29.9||z>48.45||Math.abs(x)>25.3&&z<1.68||x>25.4&&z>30.3){
    if(!(z<=59.1&&z>48.4&&x>-21.4&&x<24.6))return false;
   }
   if(z<1.6&&Math.abs(x)>25.1)return false;
  }else if(x< -88||x>88||z< -42||z>181)return false;
 }
 const level=mode==='custom'?0:cam.level;
 return !barriers[level].some(b=>x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]);
}
function walkBy(dx,dz){
 const n=Math.ceil(Math.hypot(dx,dz)/.38);
 for(let i=0;i<n;i++){
  if(canMove(cam.x+dx/n,cam.z))cam.x+=dx/n;
  if(canMove(cam.x,cam.z+dz/n))cam.z+=dz/n;
  if(mode==='house'&&inStair(cam.x,cam.z)){
   cam.y=stairY(cam.z);cam.level=cam.y>H/2?1:0;
  }else cam.y=cam.level*H;
 }
}
function tileSize(page){
 const d=pageList.get(page);
 // Same illustrative companion scale as Room Designer.
 if(d.companion)return [.30,.30];
 if(page===123)return [.30,.45];
 const pair=d.dim.match(/([\d.]+)\s*×\s*([\d.]+)/);
 const unit=d.dim.includes('ft')?.3048:.001;
 return pair?[+pair[1]*unit,+pair[2]*unit]:[.60,.60];
}
function tileName(d,slot){
 const item=pageList.get(d[slot]);
 return fullSet(d,slot)||slot==='steps'?item.code+' (set)':item.faces[d[slot+'Face']||0].name
}
function wallBands(id,height){
 const d=decor[id],mid=Math.min(height-.5,d.band/.15),r=d.thick/.3;
 if(d.style==='paint')return [[0,height,'paint']];
 if(d.style==='half')return [[0,mid,'wall'],[mid,height,'paint']];
 if(d.style==='plain'||d.style==='set')return [[0,height,'wall']];
 if(d.style==='stripe')return [[0,mid-1,'wall'],[mid-1,mid+1,'accent'],[mid+1,height,'wall']];
 return [[0,mid-r,'wall'],[mid-r,mid+r,'border'],[mid+r,height,'accent']];
}
