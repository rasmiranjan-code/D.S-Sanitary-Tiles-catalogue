// Four user-adjustable points define a plane in image coordinates. Inverse
// mapping avoids cracks at triangle edges and keeps grout lines straight.
function transformFor(quad){
 const rows=[];
 quad.forEach(([x,y],i)=>{
  const u=+(i===1||i===2),v=+(i>1);
  rows.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]);
 });
 for(let i=0;i<8;i++){
  let pivot=i;
  for(let j=i+1;j<8;j++)if(Math.abs(rows[j][i])>Math.abs(rows[pivot][i]))pivot=j;
  [rows[i],rows[pivot]]=[rows[pivot],rows[i]];
  const k=rows[i][i];if(Math.abs(k)<1e-9)return null;
  for(let j=i;j<9;j++)rows[i][j]/=k;
  for(let j=0;j<8;j++)if(i!==j){
   const a=rows[j][i];for(let n=i;n<9;n++)rows[j][n]-=a*rows[i][n]
  }
 }
 return rows.map(row=>row[8])
}
function regular(q){
 return q.every(([x,y],i)=>{
  const [a,b]=q[(i+1)%4],[c,d]=q[(i+2)%4];
  return (a-x)*(d-y)-(b-y)*(c-x)>.0009
 })
}
const defaultPoints=()=>({wall:[[.19,.14],[.81,.14],[.81,.62],[.19,.62]],floor:[[.19,.62],[.81,.62],[.98,.97],[.02,.97]]});
const photo={image:null,points:defaultPoints(),slot:'wall',on:{wall:true,floor:false},grip:-1,
 show:true,power:.85,scale:1,original:false,stamp:0,raf:0};
function fitPhoto(){
 const holder=$('hfPhoto'),can=$('hfPicture');
 if(!photo.image)return;
 const w=holder.clientWidth-34,h=Math.max(32,holder.clientHeight-100),ratio=can.width/can.height;
 $('hfPaper').style.width=Math.min(w,h*ratio)+'px';
 $('hfPaper').style.height=Math.min(h,w/ratio)+'px';
}
async function openPhoto(file){
 if(!file)return;
 const url=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=url;await im.decode();
  const k=Math.min(1,2304/Math.max(im.naturalWidth,im.naturalHeight));
  const can=$('hfPicture');
  can.width=Math.max(1,Math.round(im.naturalWidth*k));can.height=Math.max(1,Math.round(im.naturalHeight*k));
  const g=can.getContext('2d',{willReadFrequently:true});
  g.drawImage(im,0,0,can.width,can.height);
  photo.image=g.getImageData(0,0,can.width,can.height);
  photo.points=defaultPoints();photo.on={wall:true,floor:false};photo.show=true;photo.original=false;photo.slot='wall';
  if(live&&mode==='photo'){slot='wall';refreshStudio();fitPhoto();previewPhoto()}
 }catch(err){noticePlan('Choose a supported JPG, PNG or WebP image.')}
 finally{URL.revokeObjectURL(url);$('hfFile').value=''}
}
const samples2D=new Map();
async function photoSamples(page,idx){
 const key=page+'-'+idx;
 if(!samples2D.has(key)){
  const c=await cropFace(page,idx);
  if(samples2D.size>11)samples2D.delete(samples2D.keys().next().value);
  samples2D.set(key,c.getContext('2d').getImageData(0,0,512,512).data)
 }
 return samples2D.get(key)
}
async function applyPlane(target,zone){
 const d={...decor.photo},q=photo.points[zone],inv=transformFor(q);if(!inv)return;
 const [a,b,c,e,f,g,k,l]=inv;
 const {width:w,height:h,data:dest}=target;
 const bounds=i=>[Math.floor(Math.min(...q.map(p=>p[i]))*(i?h:w)),Math.ceil(Math.max(...q.map(p=>p[i]))*(i?h:w))];
 const [x0,x1]=bounds(0),[y0,y1]=bounds(1);
 const rw=4.5/photo.scale,rh=(zone==='floor'?4.1:3.05)/photo.scale;
 const patterns=[];
 for(const [lo,hi,name] of zone==='floor'?[[0,rh/.15,'floor']]:wallBands('photo',rh/.15)){
  const paint=name==='paint',page=d[name],set=fullSet(d,name);
  const size=paint?[1,1]:tileSize(page),[tw,th]=name==='floor'&&d.turn?[size[1],size[0]]:size;
  const grid=set?setGrid(page,rw,rh,tw,th):null;
  const pixels=paint?[col(parseInt(d.paint.slice(1),16)).map(x=>255*x)]:
   set?await Promise.all(pageList.get(page).faces.map((_,i)=>photoSamples(page,i))):
    [await photoSamples(page,d[name+'Face']||0)];
  patterns.push({y0:lo*.15,y1:hi*.15,tw,th,pixels,paint,grid})
 }
 for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
  const x=i/w,y=j/h,S=k*x+l*y+1,u=(a*x+b*y+c)/S,v=(e*x+f*y+g)/S;
  if(!(u>=0&&u<1&&v>=0&&v<1))continue;
  const dy=rh*(1-v);
  let pat=patterns[0];for(const p of patterns)if(dy>=p.y0)pat=p;
  const U=u*rw/pat.tw,V=(zone==='wall'&&pat.grid?dy:pat.y1-dy)/pat.th;
  const iTile=Math.floor(U),jTile=Math.floor(V),grid=pat.grid;
  const idx=grid?grid.ids[Math.min(grid.rows-1,jTile)*grid.cols+Math.min(grid.cols-1,iTile)]:0;
  const pix=pat.pixels[idx];
  let a0=U-iTile,a1=V-jTile;
  if(zone==='wall'&&grid)a1=1-a1;
  if(zone==='floor'&&d.turn)[a0,a1]=[a1,1-a0];
  const xx=Math.min(511.999,a0*512),yy=Math.min(511.999,a1*512);
  const offset=pat.paint?0:((Math.floor(yy)*512+Math.floor(xx))*4);
  const seam=!pat.paint&&Math.min(xx,yy,512-xx,512-yy)<2?.63:1;
  const at=(j*w+i)*4;
  const lum=(dest[at]*.28+dest[at+1]*.58+dest[at+2]*.14)/255;
  for(let ch=0;ch<3;ch++){
   const lit=.55+.64*lum,shade=night?[.81,.68,.53][ch]:1;
   dest[at+ch]=mix(dest[at+ch],pix[offset+ch]*lit*seam*shade,photo.power)
  }
 }
}
function showCorners(){
 const plane=photo.points[photo.slot],cover=$('hfCorners');
 cover.hidden=!photo.show||photo.original||!photo.image;
 if(cover.hidden)return;
 $('hfPolygon').setAttribute('points',plane.map(([x,y])=>x*100+','+y*100).join(' '));
 plane.forEach(([x,y],i)=>Object.assign($('hfDot'+i).style,{left:x*100+'%',top:y*100+'%'}))
}
async function paintPhoto(){
 const stamp=++photo.stamp;if(!photo.image||!live||mode!=='photo')return;
 const frameImage=new ImageData(new Uint8ClampedArray(photo.image.data),photo.image.width,photo.image.height);
 if(!photo.original)for(const z of ['wall','floor'])if(photo.on[z])await applyPlane(frameImage,z);
 if(photo.stamp===stamp)$('hfPicture').getContext('2d').putImageData(frameImage,0,0)
}
function previewPhoto(){
 showCorners();if(photo.raf)return;
 photo.raf=requestAnimationFrame(()=>{photo.raf=0;paintPhoto().catch(()=>noticePlan('Could not preview this print.'))})
}
function wirePhoto(){
 $('hfFile').onchange=e=>openPhoto(e.target.files[0]);
 for(let i=0;i<4;i++){
  const p=$('hfDot'+i);
  p.onpointerdown=e=>{p.setPointerCapture(e.pointerId);photo.grip=i};
  p.onpointermove=e=>{
   if(photo.grip!==i)return;
   const b=$('hfPicture').getBoundingClientRect(),q=photo.points[photo.slot].slice();
   q[i]=[clamp((e.clientX-b.x)/b.width),clamp((e.clientY-b.y)/b.height)];
   if(regular(q)){photo.points[photo.slot]=q;showCorners();if(photo.image.width*photo.image.height<1600000)previewPhoto()}
  };
  p.onlostpointercapture=p.onpointerup=p.onpointercancel=()=>{photo.grip=-1;previewPhoto()}
 }
 $('hfHide').onclick=()=>{photo.show=!photo.show;refreshStudio();showCorners()};
 $('hfCompare').onclick=()=>{photo.original=!photo.original;refreshStudio();previewPhoto()};
 $('hfResetPlane').onclick=()=>{photo.points[photo.slot]=defaultPoints()[photo.slot];previewPhoto()};
 $('hfOverlay').onchange=e=>{photo.on[photo.slot]=e.target.checked;previewPhoto()};
 for(const k of ['power','scale'])$('hf'+k).oninput=e=>{photo[k]=+e.target.value;previewPhoto()};
}