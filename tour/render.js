// GPU resources are allocated on first entry and released when the tour closes.
// One texture array batches all selected catalogue faces, including the stair risers.
const imageCache=new Map();
async function getPrint(page){
 if(!imageCache.has(page)){
  const img=new Image();img.src=pageList.get(page).source;
  imageCache.set(page,img.decode().then(()=>img));
  if(imageCache.size>30)imageCache.delete(imageCache.keys().next().value);
 }
 return imageCache.get(page)
}
async function cropFace(page,face=0,size=512){
 const d=pageList.get(page),img=await getPrint(d.partner||page),f=d.faces[face]||d.faces[0];
 const [x,y,r,b]=f.rect,c=document.createElement('canvas');c.width=c.height=size;
 const g=c.getContext('2d');g.imageSmoothingQuality='high';
 g.translate(size/2,size/2);g.rotate(((f.turn||0)+(page===123?3:0))*PI/2);
 g.drawImage(img,x+1,y+1,r-x-2,b-y-2,-size/2,-size/2,size,size);
 return c;
}
const vs360=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 norm;
layout(location=2) in vec3 base;
layout(location=3) in vec3 tag;
uniform mat3 view;
uniform vec3 eye;
uniform vec2 scale;
uniform float mirror, ground;
out vec3 P,N,C,ray;
out vec2 uv;
flat out int kind;
void main(){
 kind=int(tag.x+.5);uv=tag.yz;C=base;N=norm;P=point;
 if(kind==0){
  ray=transpose(view)*vec3(point.xy/scale,1.);
  gl_Position=vec4(point.xy,.99999,1.);return;
 }
 ray=vec3(0.);
 vec3 q=point;
 if(mirror>0.)q.y=2.*ground-q.y;
 vec3 v=view*(q-eye);
 gl_Position=vec4(v.xy*scale,v.z*1.00056-.201,v.z);
}`;
const fs360=`#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec3 P,N,C,ray;
in vec2 uv;
flat in int kind;
uniform vec3 eye;
uniform float mirror, ground,night,custom;
uniform vec2 screen;
uniform sampler2DArray tiles;
uniform sampler2D shade,reflection,signboard;
uniform vec2 properties[96];
out vec4 frag;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
vec3 sky(vec3 r){
 float f=smoothstep(-.08,.65,r.y);
 vec3 day=mix(vec3(1.,.958,.876),vec3(.31,.63,.89),f);
 vec2 p=r.xz/max(.05,r.y+.21)*2.6;
 float cloud=noise(p)*.56+noise(2.5*p)*.28+noise(7.*p)*.16;
 day=mix(day,vec3(.99),smoothstep(.49,.81,cloud)*.59);
 vec3 dusk=mix(vec3(.36,.36,.46),vec3(.026,.065,.166),f);
 return mix(day,dusk,night);
}
void main(){
 if(kind==0){frag=vec4(sky(normalize(ray)),1.);return;}
 if(mirror>0.&&(P.y<=ground+.064||P.y>ground+30.))discard;
 vec3 n=normalize(N),V=normalize(eye-P);
 if(dot(n,V)<0.)n=-n;
 float dist=length(eye-P),ndv=max(dot(n,V),0.),y=P.y;
 float hi=step(20.97,y);
 float fy=y-hi*21.;
 if(custom>.5){hi=0.;fy=y;}
 bool exterior=custom<.5&&(P.z>50.28||P.z<-.28||abs(P.x)>75.3||(P.x>27.&&P.z>32.2))&&
 !(P.x< -36.&&P.x> -78.&&P.z>60.&&P.z<89.);
 float outside=exterior?1.:0.;
 vec3 tint=C;
 vec2 v=(abs(n.y)>.64?P.xz:vec2(abs(n.z)>.65?P.x:P.z,y));
 float ao=texture(shade,vec2((P.x+128.)/256.,(P.z+64.+hi*256.)/512.)).r;
 float detail=noise(v*21.)-.5;
 float shine=.03;
 float gloss=.0;
 float stepMark=1.;
 if(kind>=40){
  int layer=kind-40;
  vec2 st=C.x>.5?vec2(uv.y,-uv.x):uv;
  tint=texture(tiles,vec3(st,float(layer))).rgb;
  vec2 props=properties[layer];gloss=props.x;
  float rough=props.y;
  vec2 p=abs(fract(st)-.5);
  vec2 edge=.5-p;
  vec2 dd=clamp(fwidth(st),.00003,.29);
  vec2 border=1.-smoothstep(vec2(.0),dd+.003,edge);
  float line=max(border.x,border.y)*min(1.,.003/max(.0001,min(dd.x,dd.y))+.11);
  vec2 node=fract(v*4.)-.5;
  float dots=(1.-smoothstep(.12,.22,length(node)))*node.x;
  tint+=rough*(detail*.09+dots*.74)*(1.-smoothstep(5.,16.,dist));
  tint=mix(tint,tint*.46+.17,line);
  tint*=.991+.018*hash(floor(st));
  shine=gloss*(1.-line)*.44;
  stepMark=1.-line;
 }else if(kind==11||kind==24){
  vec2 q=kind==11?v:v.yx;
  float fibre=noise(q*vec2(1.3,26.))-.5;
  tint*=.93+.17*noise(q*vec2(.2,3.5))+.083*fibre;shine=.115;
 }else if(kind==12)tint+=detail*.054+(noise(v*.83)-.5)*.061;
 else if(kind==13||kind==16||kind==14||kind==23){
  vec3 R=reflect(-V,n);
  float strip=smoothstep(.71,.9,sin(R.x*13.+R.z*3.));
  tint=mix(tint,sky(R)*(.28+.47*strip),kind==14?.52:kind==16?.28:.12);
  shine=kind==16?.88:.42;
 }else if(kind==17)tint*=.995+detail*.096;
 else if(kind==19)tint*=.83+.36*noise(v*1.91);
 else if(kind==29||kind==30)tint*=.92+.17*detail+.069*noise(v*1.85);
 else if(kind==31){frag=vec4(texture(signboard,uv).rgb,1.);return;}
 else if(kind==21){
  vec3 R=reflect(-V,n);
  vec3 view=mix(vec3(.75,.83,.77),vec3(.86,.937,1.),smoothstep(-.32,.63,R.y));
  view*=.91+.12*smoothstep(.32,.62,noise(R.xz*12.));
  bool innerView=!exterior && eye.z<50. && eye.z>0. && abs(eye.x)<75.;
  if(!innerView)view*=vec3(.33,.46,.58);
  vec3 glow=!innerView?vec3(.98,.72,.4):vec3(.075,.13,.21);
  frag=vec4(mix(view,glow,night),1.);return;
 }
 if(kind==20){frag=vec4(mix(C,vec3(1.,.802,.494),night)*1.19,1.);return;}
 vec3 sun=normalize(vec3(-.57,.88,.49));
 float diffuse=max(dot(n,sun),0.);
 vec2 lightcell=mod(P.xz+vec2(5.,5.),10.)-5.;
 float pool=exp(-dot(lightcell,lightcell)*.056);
 float cove=(1.-smoothstep(.0,2.6,abs(fy-19.1)))*(.6+pool*.37);
 float contact=smoothstep(0.,2.45,fy);
 float occlusion=mix(.78,1.,max(abs(n.y),contact));
 occlusion*=mix(ao,1.,smoothstep(.2,3.4,fy));
 float bounce=.80+.15*n.y+.136*diffuse+.093*pool;
 vec3 day=vec3(1.,.985,.96)*mix(bounce,.73+.35*diffuse+.12*n.y,outside)+vec3(.086,.068,.05)*cove;
 vec3 lamps=(vec3(.41,.32,.24)+vec3(.57,.421,.23)*(.49*pool+.26*n.y+cove+.12*diffuse));
 if(exterior)lamps=mix(vec3(.159,.194,.29),vec3(.71,.53,.32),pool*.54+cove*.46);
 vec3 color=tint*mix(day,lamps,night)*occlusion;
 vec3 R=reflect(-V,n);
 float fres=.12+.88*pow(1.-ndv,3.);
 float glint=pow(max(dot(R,sun),0.),45.);
 color+=shine*(glint*.42+fres*.23)*mix(vec3(1.),vec3(1.,.83,.55),night);
 if(kind>=40&&abs(n.y)>.95&&abs(y-ground)<.05&&mirror<.5&&gloss>.16){
  vec3 env=texture(reflection,gl_FragCoord.xy/screen).rgb;
  color=mix(color,env,(.076+fres*.4)*gloss*stepMark);
 }
 if(kind>=40&&abs(n.y)<.5){
  color+=vec3(1.,.945,.845)*gloss*pow(max(0.,sin(R.x*10.+R.y*7.+.72)),36.)*.076;
 }
 color=mix(color,mix(vec3(.84,.889,.94),vec3(.11,.13,.23),night),smoothstep(100.,320.,dist)*.42);
 frag=vec4(color,1.);
}`;
function createEngine(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('Enable hardware acceleration or use Guided views.');
 let program=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vs360],[gl.FRAGMENT_SHADER,fs360]]){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);gl.deleteShader(s)
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const un=name=>gl.getUniformLocation(program,name);
 const flat=gl.TEXTURE_2D,array=gl.TEXTURE_2D_ARRAY;
 const activate=i=>gl.activeTexture(gl.TEXTURE0+i);
 const tex=(n,name,t=flat)=>{
  activate(n);let o=gl.createTexture();gl.bindTexture(t,o);
  gl.texParameteri(t,gl.TEXTURE_WRAP_S,t===array?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(t,gl.TEXTURE_WRAP_T,t===array?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,t===array?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.uniform1i(un(name),n);
  return o
 };
 const mat=tex(0,'tiles',array),occ=tex(1,'shade'),reflect=tex(2,'reflection'),sign=tex(3,'signboard');
 const label=document.createElement('canvas');label.width=1024;label.height=96;
 const pen=label.getContext('2d');pen.fillStyle='#082749';pen.fillRect(0,0,1024,96);
 pen.fillStyle='#fff';pen.font='bold 61px Studio, Arial';pen.textAlign='center';pen.fillText('D.S. SANITARY    /    TILES',512,70);
 gl.texImage2D(flat,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,label);
 const fbo=gl.createFramebuffer(),depth=gl.createRenderbuffer();
 let tw=0,th=0,available=false,loaded='',cache=new Map();
 function resizeMirror(w,h){
  if(w===tw&&h===th)return;tw=w;th=h;activate(2);gl.bindTexture(flat,reflect);
  gl.texImage2D(flat,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,flat,reflect,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 }
 function mesh(obj){
  if(!cache.has(obj)){
   let buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   gl.bufferData(gl.ARRAY_BUFFER,obj.mesh,gl.STATIC_DRAW);cache.set(obj,buf)
  }
 }
 const sky={mesh:new Float32Array([-1,-1,0,0,0,0,0,0,0,0,0,0,3,-1,0,0,0,0,0,0,0,0,0,0,-1,3,0,0,0,0,0,0,0,0,0,0])};
 mesh(sky);
 const swatches=new Map();
 async function sync(rev){
  const ls=layers.slice(),stamp=ls.map(q=>q.name).join(',');
  let sources=[];
  if(stamp!==loaded){
   for(const q of ls){
    if(rev!==revision)return;
    if(!swatches.has(q.name)){
     if(swatches.size>43)swatches.delete(swatches.keys().next().value);
     swatches.set(q.name,await cropFace(q.page,q.idx));
    }
    sources.push(swatches.get(q.name))
   }
  }
  if(rev!==revision)return;
  if(stamp!==loaded){
   activate(0);gl.bindTexture(array,mat);
   gl.texImage3D(array,0,gl.RGBA8,512,512,ls.length,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   sources.forEach((c,i)=>gl.texSubImage3D(array,0,0,0,i,512,512,1,gl.RGBA,gl.UNSIGNED_BYTE,c));
   gl.generateMipmap(array);loaded=stamp;
  }
  gl.uniform2fv(un('properties[0]'),ls.flatMap(l=>[l.gloss,l.grain]));
  activate(1);gl.bindTexture(flat,occ);gl.texImage2D(flat,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,shadow);
  for(const [obj,b] of cache)if(obj!==sky&&!batches.includes(obj)){gl.deleteBuffer(b);cache.delete(obj)}
  for(let obj of batches)mesh(obj);
  available=true;atlasDirty=false;
 }
 gl.enable(gl.DEPTH_TEST);
 for(let i=0;i<4;i++)gl.enableVertexAttribArray(i);
 function draw(obj){
  gl.bindBuffer(gl.ARRAY_BUFFER,cache.get(obj));
  for(let i=0;i<4;i++)gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12);
  gl.drawArrays(gl.TRIANGLES,0,obj.mesh.length/12)
 }
 function render(w,h){
  if(!available||atlasDirty)return;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const x=cam.x,y=cam.y+eyeLevel,z=cam.z;
  const {yaw,pitch}=cam,a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
  const f=zoomLevel*Math.max(.54,Math.min(1.18,h/w*.74)),fw=f*2,fh=f*w/h*2;
  const ground=cam.level*H;
  gl.uniformMatrix3fv(un('view'),false,[a,-b*d,b*c,0,c,d,b,a*d,-a*c]);
  gl.uniform3f(un('eye'),x,y,z);
  gl.uniform2f(un('scale'),fw,fh);gl.uniform2f(un('screen'),w,h);
  gl.uniform1f(un('ground'),ground);gl.uniform1f(un('night'),+night);gl.uniform1f(un('custom'),+(mode==='custom'));
  resizeMirror(Math.ceil(w*.36),Math.ceil(h*.36));
  const visible=batches.filter(obj=>{
   const [l,down,back,r,up,front]=obj.bounds;
   if(cam.level===0&&up>H&&down>=H&&z<49&&z>0&&Math.abs(x)<75&&x< -27)return false;
   const dx=(l+r)/2-x,dz=(front+back)/2-z,R=(r-l+front-back)/2;
   const forward=b*dx-a*dz,side=Math.abs(a*dx+b*dz);
   if(Math.abs(pitch)<.8&&(forward+R<0||side>forward/fw+R*1.84+14))return false;
   return true
  });
  for(const mirror of [1,0]){
   activate(2);gl.bindTexture(flat,mirror?sign:reflect);
   gl.bindFramebuffer(gl.FRAMEBUFFER,mirror?fbo:null);gl.viewport(0,0,mirror?tw:w,mirror?th:h);
   gl.uniform1f(un('mirror'),mirror);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   draw(sky);for(const obj of visible)draw(obj)
  }
 }
 function dispose(){
  for(const b of cache.values())gl.deleteBuffer(b);
  for(const t of [mat,occ,sign,reflect])gl.deleteTexture(t);
  gl.deleteRenderbuffer(depth);gl.deleteFramebuffer(fbo);gl.deleteProgram(program);cache.clear()
 }
 return {sync,render,dispose}
}