#!/usr/bin/env node
// Applies the walkthrough as insertions only. No npm dependencies.
import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs';
import {Script} from 'node:vm';
import {fileURLToPath} from 'node:url';
const ops=[
  [
    "before",
    "</style>\n<!--",
    "\n/* DS guided house tour: scoped additions, regular designer unchanged. */\n#dsTourLaunch{margin-left:auto;min-height:35px;padding:7px 12px;border:1px solid #dbe5ef;border-radius:9px;background:#fff;color:#08385f;font-size:12px;white-space:nowrap}\n#dsTourLaunch:hover{background:#edf3fa}#dsTourLaunch svg{color:#d9791b;width:17px;height:17px}\n#dsTourPanel{position:absolute;z-index:2;right:12px;top:58px;width:min(245px,calc(100% - 24px));background:#fffffff7;border:1px solid #dbe3ec;border-radius:12px;padding:10px;box-shadow:0 4px 24px #0b2d4d1a;color:#102f4c}\n#dsTourPanel .ds-tour-title{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:700;color:#0b345d}\n#dsTourPanel .ds-tour-title button{width:28px;height:28px;border-radius:7px;font-size:19px}\n#dsTourPanel .ds-tour-stop{font-size:16px;letter-spacing:-.025em;font-weight:700;margin:5px 0}\n#dsTourPanel .ds-tour-row{display:flex;gap:6px;margin-top:6px}\n#dsTourPanel .ds-tour-row button{flex:1;min-height:34px;border-radius:8px;background:#edf3fa;color:#103c64;padding:5px;font-size:12px}\n#dsTourPanel .ds-tour-row button.ds-tour-primary{background:#0a365e;color:#fff}\n#dsTourPanel .ds-tour-row button:hover{box-shadow:inset 0 0 0 1px #9ab4cc}\n#dsTourPanel .ds-tour-hint{font-size:11px;line-height:1.35;color:#596e82;margin-top:6px}\n#custom.ds-walk-camera #camButtons{display:none}\n@media(max-width:740px){#dsTourLaunch{font-size:11px;padding:6px 8px;min-height:30px}#dsTourPanel{right:8px;top:46px;width:min(214px,calc(100% - 16px));padding:7px}#dsTourPanel .ds-tour-stop{font-size:13px}#dsTourPanel .ds-tour-row button{min-height:29px;font-size:11px}#dsTourPanel .ds-tour-hint{font-size:10px}}\n"
  ],
  [
    "after",
    "function camera(w,h,preview=null){\n",
    " // Walk camera is opt-in and used only by the mixed room designer.\n if(p.mode===4&&p.walk&&preview&&p.theme!==7&&p.theme!==4){\n  const {yaw,pitch,z}=p.walk,sa=Math.sin(yaw),ca=Math.cos(yaw),sb=Math.sin(pitch),cb=Math.cos(pitch);\n  const right=[ca,0,-sa],up=[-sa*sb,cb,-ca*sb],back=[sa*cb,sb,ca*cb];\n  const eye=[0,10,z],focal=Math.min(w*.73,h*.89),D=20;\n  const basis=[right[0],up[0],back[0],right[1],up[1],back[1],right[2],up[2],back[2]];\n  return {w,h,focal,eye,theme:p.theme,skin:skin(),macro:false,proj:[2*focal/w,2*focal/h,0,0],basis,back,right,up,D,target:sub(eye,mul(back,D)),data:preview,items:preview.tiles,mode:4,params:[p.gloss,p.depth,p.sweep,4],showDecor:p.decor,count:p.decor?preview.count:preview.wallEnd};\n }\n"
  ],
  [
    "after",
    "function makeMixer(){\n",
    " let tourSource=null,tourModel=null;\n // Close the original open-backed room only in alternate walkthrough geometry.\n function withTourWall(model){\n  if(tourSource===model)return tourModel;\n  const at=model.wallEnd*12;\n  const wall=new Float32Array(72);\n  const corners=[[-24,0,40],[-24,20,40],[24,20,40],[24,0,40]];\n  const uv=[[0,0],[0,1],[1,1],[1,0]];\n  [0,1,2,0,2,3].forEach((k,i)=>wall.set([...corners[k],0,0,-1,...uv[k],8,48,20,0],i*12));\n  const buffer=new Float32Array(model.buffer.length+wall.length);\n  buffer.set(model.buffer.subarray(0,at));buffer.set(wall,at);buffer.set(model.buffer.subarray(at),at+wall.length);\n  const parts=model.parts.map((part,i)=>i===model.parts.length-1?{...part,count:part.count+6}:part);\n  tourSource=model;return tourModel={...model,buffer,parts,count:model.count+6,wallEnd:model.wallEnd+6};\n }\n"
  ],
  [
    "before",
    "  return holder.camera(w,h,model)\n",
    "  if(control.walk&&model.theme!==7&&model.theme!==4)return holder.camera(w,h,withTourWall(model));\n"
  ],
  [
    "after",
    "const p={yaw:.087,pitch:.205,angle:0,zoom:1,dx:0,dy:0,sweep:-.36,track:0,gloss:.82,depth:1.1,skin:0,decor:true};\n",
    " p.walk=null;\n"
  ],
  [
    "after",
    "const feature={floor:'Floor',wall:'Wall',steps:'Steps'};\n",
    "\n // The tour links independent showcase rooms, not a measured house floor plan.\n const tourStops=[\n  {room:7,pose:0,name:'Street view'},\n  {room:7,pose:1,name:'Front entrance'},\n  {room:3,name:'Living hall'},\n  {room:0,name:'Kitchen'},\n  {room:1,name:'Pooja room'},\n  {room:2,name:'Bathroom'},\n  {room:6,name:'Bedroom'},\n  {room:5,name:'Foyer & stairs'},\n  {room:4,pose:0,name:'Parking'}\n ];\n let walkMode=false,tourSwitch=false,tourIndex=0;\n const tourLaunch=node('button','');\n tourLaunch.id='dsTourLaunch';tourLaunch.type='button';\n tourLaunch.innerHTML='<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 11 12 3l9 8v10h-6v-7H9v7H3z\"/><path d=\"M5 5h3\"/></svg>360° house tour';\n $('showcase').querySelector('h2').append(tourLaunch);\n const tourPanel=node('section','');\n tourPanel.id='dsTourPanel';tourPanel.hidden=true;tourPanel.setAttribute('aria-label','Guided house tour');\n tourPanel.innerHTML='<div class=\"ds-tour-title\"><span>HOUSE WALKTHROUGH · <span id=\"dsTourCount\"></span></span><button type=\"button\" id=\"dsTourExit\" title=\"Exit walkthrough\" aria-label=\"Exit walkthrough\">×</button></div><div class=\"ds-tour-stop\" id=\"dsTourName\" aria-live=\"polite\"></div><div class=\"ds-tour-row\"><button type=\"button\" id=\"dsTourPrev\">‹ Previous</button><button type=\"button\" class=\"ds-tour-primary\" id=\"dsTourNext\">Next ›</button></div><div id=\"dsTourLook\"><div class=\"ds-tour-row\"><button type=\"button\" id=\"dsTourLeft\" aria-label=\"Turn left 45 degrees\">↶ Left</button><button type=\"button\" id=\"dsTourRight\" aria-label=\"Turn right 45 degrees\">Right ↷</button><button type=\"button\" id=\"dsTourStep\">Closer</button></div></div><div class=\"ds-tour-hint\" id=\"dsTourHint\"></div>';\n stage.append(tourPanel);\n function updateTour(){\n  tourPanel.hidden=!walkMode;\n  panel.classList.toggle('ds-walk-camera',walkMode&&!!p.walk);\n  if(!walkMode)return;\n  $('dsTourCount').textContent=(tourIndex+1)+' / '+tourStops.length;\n  $('dsTourName').textContent=tourStops[tourIndex].name;\n  $('dsTourPrev').disabled=tourIndex===0;\n  $('dsTourNext').textContent=tourIndex===tourStops.length-1?'Finish':'Next ›';\n  $('dsTourLook').hidden=!p.walk;\n  if(p.walk)$('dsTourStep').textContent=p.walk.z===35?'Closer':'Step back';\n  $('dsTourHint').textContent=p.walk?'Drag or turn to look 360°. Switch rooms with Next.':slow?'Guided views (software rendering).':'Explore the existing view; Next moves to the next stop.';\n }\n function endTour(reset=true){\n  if(!walkMode)return;\n  walkMode=false;p.walk=null;updateTour();\n  if(reset&&open)pose(0);\n }\n function goTour(index){\n  if(busy||index<0||index>=tourStops.length)return;\n  const stop=tourStops[index];walkMode=true;tourIndex=index;p.walk=null;\n  tourSwitch=true;\n  try{showRoom(stop.room)}finally{tourSwitch=false}\n  pose(stop.pose??0);\n  if(stop.room!==7&&stop.room!==4&&!slow)p.walk={yaw:0,pitch:0,z:35};\n  updateTour();queue();\n }\n tourLaunch.onclick=()=>{goTour(0);if(walkMode)$('dsTourNext').focus({preventScroll:true})};\n $('dsTourExit').onclick=()=>endTour();\n $('dsTourPrev').onclick=()=>goTour(tourIndex-1);\n $('dsTourNext').onclick=()=>{if(tourIndex===tourStops.length-1)endTour();else goTour(tourIndex+1)};\n $('dsTourLeft').onclick=()=>{if(p.walk){p.walk.yaw-=PI/4;queue()}};\n $('dsTourRight').onclick=()=>{if(p.walk){p.walk.yaw+=PI/4;queue()}};\n $('dsTourStep').onclick=()=>{if(p.walk){p.walk.z=p.walk.z===35?30:35;updateTour();queue()}};\n"
  ],
  [
    "after",
    "function move(deltaX,deltaY){\n",
    " if(p.walk){p.walk.yaw=(p.walk.yaw+deltaX*TAU)%(TAU);p.walk.pitch=clamp(p.walk.pitch-deltaY*PI,-1.15,1.15);queue();return}\n"
  ],
  [
    "before",
    " last=engine.view(a,b,p);\n",
    " if(slow&&p.walk){p.walk=null;updateTour()}\n"
  ],
  [
    "after",
    "function showRoom(next,forcedPage,placement=0){\n if(!Number.isInteger(next)||next<0||next>7)return;\n if(busy)return;\n",
    " if(walkMode&&!tourSwitch)endTour(false);\n"
  ],
  [
    "after",
    "function close(){\n",
    " endTour(false);\n"
  ],
  [
    "after",
    " if(!open||frozen||ev.target.tagName==='INPUT'||ev.target.tagName==='SELECT')return;\n const key=ev.key.toLowerCase();\n",
    " if(walkMode&&key==='escape'){endTour();ev.preventDefault();return}\n if(p.walk&&['+','=','-'].includes(key)){ev.preventDefault();return}\n"
  ]
];
const target=fileURLToPath(new URL('../index.html',import.meta.url));
const original=readFileSync(target,'utf8');
if(original.includes('/* DS guided house tour:')){console.log('Walkthrough already applied.');process.exit(0);}
let source=original;
for(const [position,anchor,addition] of ops){
 const i=source.indexOf(anchor);
 if(i<0||source.indexOf(anchor,i+anchor.length)>=0)throw Error('Source changed; patch stopped at: '+anchor);
 const at=i+(position==='after'?anchor.length:0);
 source=source.slice(0,at)+addition+source.slice(at);
}
const start=source.indexOf("<script>\n(()=>{'use strict';");
const end=source.lastIndexOf('</script>');
if(start<0||end<=start)throw Error('Main script boundary missing');
new Script(source.slice(start+8,end),{filename:'index.html'});
const restored=ops.slice().reverse().reduce((html,[position,anchor,addition])=>{
 const needle=position==='after'?anchor+addition:addition+anchor;
 if(!html.includes(needle))throw Error('Insertion verification failed');
 return html.replace(needle,anchor);
},source);
if(restored!==original)throw Error('Original content verification failed');
if(process.argv.includes('--check')){console.log('Patch and syntax checks passed; no files changed.');process.exit(0);}
const temporary=target+'.walkthrough.tmp';
if(existsSync(temporary))throw Error('Temporary file exists; no changes made.');
writeFileSync(temporary,source,{encoding:'utf8',flag:'wx'});
renameSync(temporary,target);
console.log('Walkthrough applied; existing catalogue content preserved.');
