#!/usr/bin/env node
// Connected entrance hall; surgical, reversible updates to the existing single-file renderer.
import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs';
import {Script} from 'node:vm';
import {fileURLToPath} from 'node:url';
const edits=[
  [
    "function interior(face,vtx,t){",
    "function interior(face,vtx,t,connected=false){\n let entryUnbaked=false;"
  ],
  [
    "if(w*h<.65||Math.min(w,h)<.119",
    "if(entryUnbaked||w*h<.65||Math.min(w,h)<.119"
  ],
  [
    "  for(let s of [-1,1]){\n   box(22.72*s,19.65,21",
    "  for(let s of [-1,1]){\n   if(connected&&s===1)continue; // open stairwell above the right flight\n   box(22.72*s,19.65,21"
  ],
  [
    "  if(t!==2&&t!==6){\n   for(let j=0;j<2;j++){",
    "  if(connected){}else if(t!==2&&t!==6){\n   for(let j=0;j<2;j++){"
  ],
  [
    " if(t!==4&&t!==7)surround();",
    " if(connected&&t===3){entryUnbaked=true;connectedEntry();entryUnbaked=false;vtx.structure();}\n if(t!==4&&t!==7)surround();"
  ],
  [
    " function lounge(){",
    " function connectedEntry(){\n  // One world: porch, open double entrance, right-hand stairs and upper landing.\n  const plaster=0xe9e1d4,trim=0x9a6540,iron=0x323536,slab=0xb6a994;\n  // Front facade and header leave a genuine 1.65m x 2.1m opening.\n  for(const side of [-1,1])box(side*14.75,10,40.32,18.5,20,.64,plaster,18);\n  box(0,17,40.32,11,6,.64,plaster,18);\n  for(const side of [-1,1]){\n   box(side*5.5,7,40,.35,14,1.0,teak,11);\n   // Open timber leaves aligned with the interior wall of the doorway.\n   box(side*5.27,6.8,37.1,.24,13.5,5.35,trim,11);\n   for(const y of [1.5,5.3,9.1,12.3])box(side*5.11,y,37.1,.11,.12,5.12,teak,24);\n   box(side*5.07,6.6,34.8,.24,.65,.17,gold,16);\n   box(side*5.62,7.05,40.83,.16,14.1,.17,walnut,11);\n  }\n  box(0,14.15,40,11.65,.35,1.0,teak,11);\n  box(0,.035,40.15,11.1,.07,.9,stone,12);\n  box(0,-.23,44,20,.44,8,slab,12);\n  for(let x=-9;x<=9;x+=3)box(x,.005,44,.025,.012,8,0x8d8271,10);\n  for(let z=41;z<=47;z+=2)box(0,.007,z,20,.014,.025,0x8d8271,10);\n  box(0,-.43,48.45,21,.42,.9,slab,12);\n  for(const s of [-1,1]){\n   box(s*9.3,9.5,43.9,.8,19,.8,plaster,18);\n   box(s*7.4,10.9,40.72,.65,1.45,.42,iron,13);\n   box(s*7.4,10.9,41,.42,1.05,.14,light,20);\n  }\n  box(0,19.35,44,20,.7,8,plaster,18);\n  // Eighteen 167mm risers and 267mm goings. Tile faces are separate materials.\n  const left=17,right=24,run=32/18,rise=20/18;\n  for(let i=0;i<18;i++){\n   const top=(i+1)*rise,front=38-i*run,back=front-run;\n   box((left+right)/2,(top-.035)/2,(front+back)/2,6.96,top-.035,run-.035,slab,18);\n   box(left-.045,top-.09,(front+back)/2,.09,.18,run,trim,11);\n   // Closed baluster railing on the exposed hall side.\n   const z=front-.22;\n   post(left+.19,top,z,top+6,.095,iron,13,10);\n   post(left+.19,top,z-.64,top+5.6,.055,iron,13,8);\n   if(i<17)tube([left+.19,top+6,z],[left+.19,top+rise+6,z-run],.19,walnut,11,12);\n   if(i%3===0)box(right-.18,top+.35,back+.25,.12,.25,.75,light,20);\n  }\n  box(20.5,19.82,4,7,.32,4,slab,18);\n  post(17.19,20,4.2,26,.095,iron,13,10);\n  tube([17.19,26,6.22],[17.19,26,2.2],.19,walnut,11,12);\n  // A genuine stairwell opening with a visually finished upper-floor landing.\n  box(24.25,26,20,.5,12,40,plaster,18);\n  box(20,26,0,8,12,.5,plaster,18);\n  box(20,26,39.8,8,12,.5,plaster,18);\n  box(20,32,20,8,.5,40,plaster,18);\n  box(15.8,26,20,.4,12,40,plaster,18);\n  box(20.5,25.2,.32,4.5,10.4,.25,teak,11);\n  box(21.85,25.1,.53,.12,.22,.15,gold,16);\n }\n function lounge(){"
  ],
  [
    "  const sx=16.43,sz=13.365;",
    "  const sx=connected?10.4:16.43,sz=13.365;"
  ],
  [
    "   if(isStep)for(let j=0;j<10;j++){\n      const y=(j+1)*stepH,z=18-2*j;",
    "   if(isStep&&p.connected&&p.theme===3){\n     const w=7,run=32/18,rise=20/18;\n     for(let j=0;j<18;j++){\n       const y=(j+1)*rise,z=38-j*run;\n       const top=item(0,[17,y,z-run],[w,0,0],[0,0,run]);top.entryStep=true;A.push(top);\n       const riser=item(1,[17,y,z],[w,0,0],[0,-rise,0]);riser.entryStep=true;A.push(riser);\n     }\n     const landing=item(0,[17,20,2],[7,0,0],[0,0,4]);landing.entryStep=true;A.push(landing);\n   }else if(isStep)for(let j=0;j<10;j++){\n      const y=(j+1)*stepH,z=18-2*j;"
  ],
  [
    "part==='steps'?isStep&&q.id<4:part==='floor'",
    "part==='steps'?isStep&&(p.connected?!!q.entryStep:q.id<4):part==='floor'"
  ],
  [
    "   if(p.theme===7){}else if(!isDeck)face([-24,20,0],[24,20,0],[24,20,40],[-24,20,40],N,9,0xf3e9dc);",
    "   if(p.theme===7){}else if(p.connected&&p.theme===3){\n    face([-24,20,0],[16,20,0],[16,20,40],[-24,20,40],N,9,0xf3e9dc);\n    face([16,20,0],[24,20,0],[24,20,2],[16,20,2],N,9,0xf3e9dc);\n   }else if(!isDeck)face([-24,20,0],[24,20,0],[24,20,40],[-24,20,40],N,9,0xf3e9dc);"
  ],
  [
    "extras=interior(face,vtx,p.theme);",
    "extras=interior(face,vtx,p.theme,!!p.connected);"
  ],
  [
    " if(p.mode===4&&p.walk&&preview&&p.theme!==7&&p.theme!==4){\n  const {yaw,pitch,z}=p.walk,sa=Math.sin(yaw),ca=Math.cos(yaw),sb=Math.sin(pitch),cb=Math.cos(pitch);",
    " if(p.mode===4&&(p.walk||p.connected&&p.entryPose)&&preview&&p.theme!==7&&p.theme!==4){\n  const {yaw,pitch,z,x=0}=p.walk||p.entryPose,sa=Math.sin(yaw),ca=Math.cos(yaw),sb=Math.sin(pitch),cb=Math.cos(pitch);"
  ],
  [
    "  const eye=[0,10,z],focal=Math.min(w*.73,h*.89),D=20;",
    "  const eye=[x,10,z],focal=Math.min(w*.73,h*.89),D=20;"
  ],
  [
    "const slots=idx=>idx===4?['floor']:idx===5?['steps','wall','floor']:['wall','floor'];",
    "let dsConnectedHall=false;\nconst slots=idx=>idx===4?['floor']:idx===5||idx===3&&dsConnectedHall?['steps','wall','floor']:['wall','floor'];"
  ],
  [
    "steps:presetPages[idx][2],",
    "steps:idx===3?63:presetPages[idx][2],"
  ],
  [
    "  const signature=t+'-'+(state.steps>0&&state.steps>=66?1:0);",
    "  const connected=t===3&&dsConnectedHall;\n  const signature=t+'-'+(state.steps>0&&state.steps>=66?1:0)+'-'+Number(connected);"
  ],
  [
    "Object.assign(holder.p,{theme:t,mode:4});roomShell=holder.build",
    "Object.assign(holder.p,{theme:t,mode:4,connected});roomShell=holder.build"
  ],
  [
    "Object.assign(m.p,{theme:t,mode:4,placement:key==='wall'?1:0,wrap:state.wrap});",
    "Object.assign(m.p,{theme:t,mode:4,connected,placement:key==='wall'?1:0,wrap:state.wrap});"
  ],
  [
    "model={theme:t,parts,count:n,buffer,wallEnd,blockStart:",
    "model={theme:t,connected,parts,count:n,buffer,wallEnd,blockStart:"
  ],
  [
    "Object.assign(holder.p,control,{theme:model.theme,mode:4});\n  if(control.walk&&model.theme!==7&&model.theme!==4)",
    "Object.assign(holder.p,control,{theme:model.theme,mode:4,connected:model.connected});\n  if(control.walk&&!model.connected&&model.theme!==7&&model.theme!==4)"
  ],
  [
    "  {room:3,name:'Living hall'},",
    "  {room:3,name:'Main door · enter house',entry:{x:0,z:44,yaw:0,pitch:0}},\n  {room:3,name:'Grand entrance hall',entry:{x:0,z:34,yaw:-.54,pitch:0}},\n  {room:3,name:'Living hall · 360°',entry:{x:0,z:27,yaw:-.22,pitch:0}},\n  {room:3,name:'Connected staircase',entry:{x:9,z:32,yaw:-1.03,pitch:.06}},"
  ],
  [
    " let walkMode=false,tourSwitch=false,tourIndex=0;",
    " let walkMode=false,tourSwitch=false,tourIndex=0,dsTourMove=0;"
  ],
  [
    "  if(p.walk)$('dsTourStep').textContent=p.walk.z===35?'Closer':'Step back';",
    "  if(p.walk)$('dsTourStep').textContent=(dsConnectedHall?p.walk.near:p.walk.z!==35)?'Step back':'Closer';"
  ],
  [
    "  $('dsTourHint').textContent=p.walk?'Drag or turn to look 360°. Switch rooms with Next.'",
    "  $('dsTourHint').textContent=p.walk?(dsConnectedHall?'Drag to look around. Next walks through the hall. Select floor, wall or stairs.':'Drag or turn to look 360°. Switch rooms with Next.')"
  ],
  [
    "  walkMode=false;p.walk=null;updateTour();\n  if(reset&&open)pose(0);",
    "  ++dsTourMove;\n  const wasConnected=dsConnectedHall;dsConnectedHall=false;\n  if(saved[3].zone==='steps')saved[3].zone='floor';\n  walkMode=false;p.walk=null;p.entryPose=null;updateTour();\n  if(reset&&open){pose(0);if(wasConnected){ready=false;refresh(true);apply();}}"
  ],
  [
    "  const stop=tourStops[index];walkMode=true;tourIndex=index;p.walk=null;\n  tourSwitch=true;\n  try{showRoom(stop.room)}finally{tourSwitch=false}\n  pose(stop.pose??0);\n  if(stop.room!==7&&stop.room!==4&&!slow)p.walk={yaw:0,pitch:0,z:35};\n  updateTour();queue();",
    "  const stop=tourStops[index],seq=++dsTourMove;\n  const previous=walkMode&&dsConnectedHall&&stop.entry&&p.walk&&ready?{...p.walk}:null;\n  dsConnectedHall=!!stop.entry;\n  if(!dsConnectedHall&&saved[3].zone==='steps')saved[3].zone='floor';\n  walkMode=true;tourIndex=index;p.walk=null;p.entryPose=stop.entry||null;\n  if(!previous){tourSwitch=true;try{showRoom(stop.room)}finally{tourSwitch=false}pose(stop.pose??0);}\n  if(stop.entry&&!slow){\n   const goal={...stop.entry,near:false};\n   if(previous){\n    p.walk=previous;const start=performance.now(),duration=720;\n    const dy=Math.atan2(Math.sin(goal.yaw-previous.yaw),Math.cos(goal.yaw-previous.yaw));\n    const frame=now=>{\n     if(seq!==dsTourMove||!walkMode||!p.walk)return;\n     const q=clamp((now-start)/duration),f=q*q*(3-2*q);\n     p.walk={x:mix(previous.x||0,goal.x,f),z:mix(previous.z,goal.z,f),yaw:previous.yaw+dy*f,pitch:mix(previous.pitch,goal.pitch,f),near:false};\n     queue();if(q<1)requestAnimationFrame(frame);else{p.walk=goal;updateTour();queue();}\n    };requestAnimationFrame(frame);\n   }else p.walk=goal;\n  }else if(stop.room!==7&&stop.room!==4&&!slow)p.walk={yaw:0,pitch:0,z:35};\n  updateTour();queue();"
  ],
  [
    " $('dsTourStep').onclick=()=>{if(p.walk){p.walk.z=p.walk.z===35?30:35;updateTour();queue()}};",
    " $('dsTourStep').onclick=()=>{if(p.walk){++dsTourMove;if(dsConnectedHall){const entry=tourStops[tourIndex].entry;p.walk.near=!p.walk.near;p.walk.z=entry.z-(p.walk.near?3:0);}else p.walk.z=p.walk.z===35?30:35;updateTour();queue()}};"
  ]
];
const target=fileURLToPath(new URL('../index.html',import.meta.url));
const original=readFileSync(target,'utf8');
if(original.includes('function connectedEntry(){')){
 // Rebuild the spatial studio on top of the verified hall and catalogue.
 await import('../tour/build.mjs');
 process.exit(0);
}
const marker='\nconst len=a=>Math.hypot(...a);\nfunction interior(face,vtx,t){';
const boundary=original.indexOf(marker);
if(boundary<0||original.indexOf(marker,boundary+marker.length)>=0)throw Error('Live renderer boundary missing or ambiguous');
const untouched=original.slice(0,boundary);
let source=original.slice(boundary);
for(const [before,after] of edits){
 const i=source.indexOf(before);
 if(i<0||source.indexOf(before,i+before.length)>=0)throw Error('Missing or ambiguous anchor: '+before.slice(0,130));
 source=source.slice(0,i)+after+source.slice(i+before.length);
}
const full=untouched+source;
const start=full.indexOf("<script>\n(()=>{'use strict';");
const end=full.lastIndexOf('</script>');
if(start<0||end<=start)throw Error('Main script boundary missing');
new Script(full.slice(start+8,end),{filename:'index.html'});
let restored=source;
for(const [before,after] of edits.slice().reverse()){
 const i=restored.indexOf(after);
 if(i<0||restored.indexOf(after,i+after.length)>=0)throw Error('Could not reverse edit: '+before.slice(0,100));
 restored=restored.slice(0,i)+before+restored.slice(i+after.length);
}
if(untouched+restored!==original)throw Error('Original catalogue verification failed');
if(process.argv.includes('--check')){console.log('All anchors, syntax and reversible preservation checks passed.');process.exit(0);}
const tmp=target+'.connected.tmp';
if(existsSync(tmp))throw Error('Temporary file exists.');
writeFileSync(tmp,full,{encoding:'utf8',flag:'wx'});renameSync(tmp,target);
console.log('Connected entry integrated into original renderer.');
