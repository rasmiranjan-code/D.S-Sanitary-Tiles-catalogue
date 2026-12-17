document.body.insertAdjacentHTML('beforeend',panelHTML);
const ui=$('hf'),screen3d=$('hfWorld');
const shapes={
 house:'M3 10 12 3 21 10V21H3ZM9 21V13H15V21',
 size:'M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16M4 20L20 4',
 photo:'M3 4H21V20H3ZM3 17L10 10 16 16 19 13 21 15M16 8h.3v.3h-.3Z',
 back:'M20 12H4M11 5 4 12 11 19',arrow:'M4 12H20M13 5 20 12 13 19',up:'M6 15L12 9 18 15',down:'M6 9 12 15 18 9',
 zoom:'M16 16 21 21M6 10H14M10 6V14M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 map:'M3 5 9 3 15 5 21 3V19L15 21 9 19 3 21ZM9 3V19M15 5V21',
 pin:'M12 22C8 17 4 13 4 9a8 8 0 0 1 16 0c0 4-4 8-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 walk:'M15 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M5 13l2-4 5-2 3 4 4 1M12 7l-2 7 5 3 1 5M10 14l-2 5-4 2',
 close:'M5 5 19 19M19 5 5 19',plus:'M4 12H20M12 4V20',minus:'M4 12H20',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5 19 19M19 5 17.5 6.5M6.5 17.5 5 19',
 moon:'M20.5 15A9 9 0 0 1 9 3.5 9 9 0 1 0 20.5 15Z',
 reset:'M3 10A9 9 0 1 1 5 18M3 4V10H9',
 tune:'M4 6H20M4 12H20M4 18H20M8 4V8M16 10V14M10 16V20',
 save:'M4 14V20H20V14M12 3V15M7 10 12 15 17 10',
 expand:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
 search:'M16 16 21 21M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0'
};
const glyph=s=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+shapes[s]+'"/></svg>';
ui.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',glyph(el.dataset.icon)));
$('hfBrand').src=$('dsSeal').src;
tourLaunch.lastChild.textContent='Guided views';
// Keep the original static designer and use the customer's selected surfaces
// whenever they move from a single room to the walkable house.
const walkFromRoom=node('button','');
walkFromRoom.id='hfFromRoom';walkFromRoom.title='Walk through this design';
walkFromRoom.innerHTML=glyph('walk')+'<span>Walk </span>360°';
$('compare').after(walkFromRoom);
let returnToRoom=false;
walkFromRoom.onclick=()=>{
 if(busy)return;
 const id=['kitchen','shrine','bath','hall','garage','stairs','bedroom','street'][t],entry=displayed();
 const target=id==='stairs'?decor.hall:decor[id];
 if(id==='stairs')decor.stairs.steps=entry.steps;
 // Preserve a deliberate floor override when importing an existing design.
 if(entry.wall)choosePrint(target,'wall',entry.wall,false);
 choosePrint(target,'floor',entry.floor,false);
 close();returnToRoom=true;openStudio(id)
};
tourLaunch.insertAdjacentHTML('beforebegin','<button id="hfStart">'+glyph('walk')+'360° House Walkthrough</button><button id="hfPhotoStart">'+glyph('photo')+'My photo</button>');
let revision=0,viewer=null,labelTimer,slot='wall',tab='tiles',priorFocus,lastMoment=0,matchSmall=matchMedia('(max-width:880px)'),renderDelay=0,keys=new Set(),pad=[0,0],drag=new Map(),loadError=false;
const chosenRoom=()=>decor[room];
const set=(id,value)=>$(id).textContent=value;
const hide=(id,value)=>$(id).hidden=!!value;
const mark=(e,b)=>e.setAttribute('aria-pressed',String(!!b));
const slotLabels={floor:'Floor',wall:'Wall',border:'Border',accent:'Accent',steps:'Stairs'};
const narrow=()=>window.innerWidth<=680;
function noticePlan(message,duration=2400){
 set('hfMessage',message);hide('hfMessage',false);clearTimeout(labelTimer);labelTimer=setTimeout(()=>hide('hfMessage',true),duration)
}
function clearMotion(){
 keys.clear();walking=null;drag.clear();pad=[0,0];$('hfPad').querySelector('b').style.margin='0px';
 lastMoment=0;
}
function side(show){
 hide('hfSide',!show);hide('hfOpen',show);
 if(show){refreshStudio();$('hfBody').scrollTop=0}
 invalidate();requestAnimationFrame(fitPhoto)
}
function setLighting(){
 $('hfDay').innerHTML=glyph(night?'moon':'sun')+'<span>'+(night?'Night':'Day')+'</span>';
 mark($('hfDay'),night);if(mode==='photo')previewPhoto();else invalidate()
}
function availableSlots(){
 const style=chosenRoom().style;
 if(tab==='walls')return style==='mix'?['wall','border','accent']:style==='stripe'?['wall','accent']:style==='paint'?[]:['wall'];
 if(room==='stairs')return ['steps'];
 if(['path','garage','terrace','balcony'].includes(room))return ['floor'];
 if(room==='gate')return ['wall','floor'];
 return ['wall','floor'];
}
function visibleTiles(){
 if(slot==='floor')return DATA.filter(({data:d})=>outside.has(room)?[5,6].includes(d.group):[1,2,3,4,5,6,8].includes(d.group));
 return DATA.filter(({data:d})=>slot==='steps'?d.group===7:d.group<=2)
}
function usePrint(page,whole=false){
 const d=chosenRoom();
 // A specific band in an explicit mix remains independently editable.
 const manual=tab==='walls'&&['mix','stripe','half'].includes(d.style)&&!whole;
 let applied;
 if(manual){
  d[slot]=page;
  d[slot+'Face']=slot==='accent'&&pageList.get(page).faces.length>1?1:0;
  applied={[slot]:page}
 }else applied=choosePrint(d,slot,page,!outside.has(room));
 if(mode==='photo'){
  photo.original=false;
  if('wall' in applied)photo.on.wall=true;
  if('floor' in applied)photo.on.floor=true;
  photo.on[photo.slot]=true
 }
 refreshStudio();rebuild()
}
function listTiles(){
 const q=$('hfFilter').value.trim().toLowerCase(),bucket=$('hfTiles'),d=chosenRoom();
 const rows=visibleTiles().filter(({data:m})=>(m.code+' '+m.finish+' '+m.size+' '+m.series).toLowerCase().includes(q));
 const stamp=room+slot+q;
 if(bucket.dataset.shown!==stamp){
  bucket.dataset.shown=stamp;bucket.replaceChildren();
  rows.forEach(row=>{
   const b=node('button',''),img=new Image(),caption=node('b','');
   img.src=row.thumb;img.alt='';img.loading='lazy';b.dataset.no=row.data.page;
   caption.textContent=row.data.code;b.title=caption.textContent+' · '+row.data.finish+' · '+row.data.size;b.append(img,caption);
   if(isTileSet(row.data)||row.data.group===7){
    const badge=node('span','hfBadge');badge.textContent='Set';b.append(badge);
    b.title+=' · '+row.data.faces.length+' prints'+(row.data.pair&&!outside.has(room)?' + matching floor':'')
   }
   b.onclick=()=>usePrint(row.data.page);bucket.append(b)
  });
  if(!rows.length)bucket.textContent='No matching tiles.'
 }
 for(const b of bucket.children)mark(b,+b.dataset.no===d[slot]);
 set('hfCount',rows.length);
}
function refreshStudio(){
 const d=chosenRoom(),isPhoto=mode==='photo',custom=mode==='custom';
 const noWall=['stairs','path','garage','terrace','balcony'].includes(room);
 if(tab==='decor'&&!furnitureNames[room]||tab==='walls'&&noWall)tab='tiles';
 const labels=availableSlots();
 if(labels.length&&!labels.includes(slot))slot=labels[0];
 if(isPhoto)photo.slot=slot==='floor'?'floor':'wall';
 set('hfHeading',areas[room][0]);set('hfKind',custom?'Dimensions · ft':isPhoto?'Photo studio':'Surface studio');
 set('hfName',areas[room][0]);set('hfLevel',room==='stairs'?'18 steps':areas[room][1]?'First floor':outside.has(room)?'Outdoors':'Ground floor');
 for(let [id,m] of [['hfHouse','house'],['hfCustom','custom'],['hfOwn','photo']])mark($(id),mode===m);
 hide('hfNav',mode!=='house'||loadError);hide('hfControls',isPhoto||loadError);
 hide('hfWorld',isPhoto);hide('hfPhoto',!isPhoto);
 hide('hfMeasure',!custom||tab!=='tiles');hide('hfAlign',!isPhoto||!photo.image||tab!=='tiles');
 hide('hfPaper',!photo.image);hide('hfPickPhoto',!!photo.image);hide('hfPhotoTools',!photo.image);
 $('hfSave').disabled=isPhoto?!photo.image:loadError;
 if(isPhoto){
  set('hfPlane',photo.slot);$('hfOverlay').checked=photo.on[photo.slot];
  set('hfHide',photo.show?'Hide points':'Edit points');set('hfCompare',photo.original?'Preview':'Original');
  showCorners()
 }
 for(const b of $('hfTabs').children){
  b.hidden=b.dataset.page==='decor'&&!furnitureNames[room]||b.dataset.page==='walls'&&noWall;
  mark(b,b.dataset.page===tab);
 }
 hide('hfDecor',tab!=='decor');hide('hfWalls',tab!=='walls');
 hide('hfMaterials',tab==='decor'||!labels.length);
 if(tab==='decor'){
  set('hfPiece',furnitureNames[room]);
  const options=room==='garage'?['Sedan','SUV']:room==='custom'?['Chair','Console']:room==='dining'?['Oval','Square']:['Rounded','Square'];
  [...$('hfVariants').children].forEach((b,i)=>{if(i<2)b.textContent=options[i];mark(b,d.furn===b.dataset.variant)});
  for(let name of ['Dx','Dz','Rot','Fabric']){
   const e=$('hf'+name);e.value=d[name.toLowerCase()];e.disabled=d.furn==='none';
  }
  return
 }
 if(tab==='walls'){
  $('hfSetMode').disabled=!isTileSet(pageList.get(d.wall));
  $('hfPattern').value=d.style;$('hfPaint').value=d.paint;$('hfBand').value=d.band;$('hfThick').value=d.thick;
  hide('hfBandRow',['paint','plain','set'].includes(d.style));hide('hfThickRow',d.style!=='mix');
  hide('hfPaintRow',!['paint','half'].includes(d.style));hide('hfColors',$('hfPaintRow').hidden);
  for(const b of $('hfColors').children)mark(b,b.dataset.color===d.paint);
 }
 if(!labels.length)return;
 $('hfZones').replaceChildren();
 labels.forEach(key=>{
  const b=node('button','');b.textContent=key==='floor'&&room==='street'?'Driveway':slotLabels[key];
  mark(b,key===slot);b.onclick=()=>{
   slot=key;$('hfFilter').value='';
   if(isPhoto){photo.slot=key==='floor'?'floor':'wall';photo.on[photo.slot]=true;photo.show=true;photo.original=false;previewPhoto()}
   refreshStudio()
  };$('hfZones').append(b)
 });
 const m=pageList.get(d[slot]),row=DATA[ids.get(m.page)];
 $('hfThumb').src=row.thumb;
 set('hfCode',m.code);set('hfFinish',m.finish+' · '+m.size);
 $('hfFaces').replaceChildren();
 const all=fullSet(d,slot),canUseSet=isTileSet(m)&&['wall','floor'].includes(slot);
 const paired=!!m.pair&&d.floor===m.pair&&!outside.has(room);
 if(canUseSet){
  const full=node('button','hfAll');full.textContent='Full set';mark(full,all);
  full.onclick=()=>usePrint(m.page,true);$('hfFaces').append(full)
 }
 const info=slot==='steps'?'Step and riser applied together.':all?
   m.faces.length+' prints applied'+(paired?'  ·  '+pageList.get(m.pair).code+' floor':''):
   canUseSet?'Choose Full set to restore all prints.':
   m.companion&&fullSet(d,'wall')&&pageList.get(d.wall).pair===m.page?'Paired with '+pageList.get(d.wall).code:'';
 set('hfSetInfo',info);hide('hfSetInfo',!info);
 if(m.faces.length>1&&slot!=='steps'){
  m.faces.forEach((f,i)=>{
   const b=node('button','');b.textContent=f.name;mark(b,!all&&i===(d[slot+'Face']||0));
   b.onclick=()=>{
    if(slot==='wall'&&d.style==='set')d.style='plain';
    if(slot==='floor')d.floorSet=false;
    if(isPhoto){photo.original=false;photo.on[photo.slot]=true}
    d[slot+'Face']=i;refreshStudio();rebuild()
   };$('hfFaces').append(b)
  })
 }
 hide('hfRotateRow',slot!=='floor');$('hfTurn').checked=d.turn;
 listTiles()
}
function paintMap(){
 if(mode!=='house'||$('hfMap').classList.contains('closed'))return;
 const g=$('hfPlan').getContext('2d'),up=cam.level;
 g.clearRect(0,0,392,338);
 const scale=up?2.34:1.55;
 const ox=196,oz=up?114:80;
 function cell(id,x,z,w,h,tag){
  const l=ox+x*scale,t=oz+z*scale;
  g.fillStyle=id===room?'#a0642c':'#324e64';g.fillRect(l,t,w*scale,h*scale);g.strokeStyle='#bfcdd5';g.lineWidth=1.9;
  g.strokeRect(l,t,w*scale,h*scale);g.fillStyle='#f5f8fa';g.font='bold '+(up?16:13)+'px Studio,Arial';g.textAlign='center';
  if(tag)g.fillText(tag,l+w*scale/2,t+h*scale/2+4,w*scale-4)
 }
 if(up){
  cell('bedroom',-75,0,48,50,'Bedroom');cell('gallery',-27,0,54,50,'Lounge');
  cell('bath',27,0,48,32,'Bath');cell('terrace',-27,-32,54,32,'Terrace');cell('balcony',-23,50,49,11,'Balcony');
 }else{
  cell('hall',-27,0,54,50,'Hall');cell('shrine',27,0,48,32,'Pooja');
  cell('kitchen',-75,0,48,30,'Kitchen');cell('dining',-75,30,48,20,'Dining');cell('court',-75,-44,150,44,'Courtyard');
  cell('garage',27,32,48,61,'Parking');cell('shop',-78,60,42,29,'Shop');cell('gate',-38,93,78,12,'Gate')
 }
 cell('stairs',16,10,10,33,'');
 for(let i=0;i<9;i++){g.fillStyle='#bfcfdc';g.fillRect(ox+16*scale,oz+(11+3.6*i)*scale,10*scale,1)}
 g.save();g.translate(ox+cam.x*scale,Math.min(320,oz+cam.z*scale));g.rotate(cam.yaw);
 g.fillStyle='#f9a54c55';g.beginPath();g.moveTo(0,0);g.lineTo(-20,-36);g.lineTo(20,-36);g.fill();
 g.beginPath();g.moveTo(0,-13);g.lineTo(9,9);g.lineTo(0,6);g.lineTo(-9,9);g.closePath();g.fillStyle='#ff951e';g.fill();g.strokeStyle='white';g.lineWidth=2;g.stroke();g.restore()
}
// Guided paths drive exactly the same collision and stair logic as manual input.
function routePlan(){
 const x=cam.x,z=cam.z;
 if(inStair(x,z)){
  const down=Math.cos(cam.yaw)<0;
  return [down?'Walk down':'Climb upstairs',[[x,down?46:6]]]
 }
 if(cam.level===0&&Math.abs(x)<11&&z>=50)return ['Enter house',[[0,Math.max(51,z-10)],[0,46],[0,33]]];
 if((room==='hall'||room==='stairs')&&z>=25&&Math.abs(x)<25)return ['Walk upstairs',[[x,46],[21,46],[21,6]]];
 if(room==='gallery'&&z<10)return ['Walk downstairs',[[21,5.5],[21,46],[0,46],[0,35]]];
 if(room==='gallery'&&x<13&&z>=10)return ['Go to stairs',[[1,z],[1,5.5],[21,5.5]]];
 return null
}
function routeButton(){
 const rule=routePlan();hide('hfRoute',!walking&&!rule);
 $('hfRoute').querySelector('span').textContent=walking?'Stop walking':rule?rule[0]:'';
}
function syncLocation(){
 const id=where(cam);
 if(room!==id){
  room=id;tab='tiles';slot=id==='stairs'?'steps':outside.has(id)?'floor':'wall';$('hfFilter').value='';
  refreshStudio();$('hfBody').scrollTop=0
 }
 paintMap();routeButton()
}
function runPath(dt){
 const go=walking[0],u=go[0]-cam.x,v=go[1]-cam.z,len=Math.hypot(u,v);
 if(len<.1){walking.shift();if(!walking.length){walking=null;cam.pitch=cam.level?-.11:-.07;cam.yaw=cam.level?-1.57:cam.z>42?PI:.11}return}
 const angle=Math.atan2(u,-v),s=1-Math.exp(-8*dt);
 cam.yaw+=Math.atan2(Math.sin(angle-cam.yaw),Math.cos(angle-cam.yaw))*s;
 const incline=cam.x>=16&&(inStair(cam.x,cam.z)||Math.abs(v)>23);
 cam.pitch=mix(cam.pitch,incline?v<0?.39:-.49:cam.z>87?.057:-.065,s);
 const d=Math.min(len,(incline?8:cam.z>65?19:12)*dt),x=cam.x,z=cam.z;
 walkBy(d*u/len,d*v/len);
 if(d>.002&&Math.hypot(x-cam.x,z-cam.z)<.001){walking=null;noticePlan('Path blocked. Move into the open space to continue.')}
}
function tick(at){
 frame=0;
 if(!live||mode==='photo'||!viewer||loadError||!$('hfInspector').hidden)return;
 const dt=lastMoment?clamp((at-lastMoment)/1000,.001,.092):.016;
 lastMoment=at;
 const key=(...list)=>Number(list.some(k=>keys.has(k)));
 if(walking)runPath(dt);
 else{
  const forward=key('w','arrowup')-key('s','arrowdown')-pad[1],right=key('d')-key('a')+pad[0];
  cam.yaw+=(key('arrowright','e')-key('arrowleft','q'))*dt*1.85;
  const speed=dt*(inStair(cam.x,cam.z)?7:key('shift')?22:11.4)/Math.max(1,Math.hypot(forward,right));
  if(forward||right)walkBy(speed*(Math.sin(cam.yaw)*forward+Math.cos(cam.yaw)*right),speed*(-Math.cos(cam.yaw)*forward+Math.sin(cam.yaw)*right))
 }
 syncLocation();
 const moving=!!(walking||keys.size||drag.size||pad[0]||pad[1]);
 const w=screen3d.clientWidth,h=screen3d.clientHeight,k=Math.min(devicePixelRatio||1,Math.sqrt((moving?800000:2550000)/Math.max(1,w*h)));
 if(w&&h)viewer.render(Math.round(w*k),Math.round(h*k));
 if(walking||keys.size||pad[0]||pad[1])invalidate();else lastMoment=0;
}
function invalidate(){if(live&&mode!=='photo'&&!frame)frame=requestAnimationFrame(tick)}
function reportError(error){
 console.error(error);loadError=true;hide('hfLoading',true);hide('hfFallback',false);
 $('hfFallback').querySelector('p').textContent='This view requires WebGL 2. Try enabling hardware acceleration, or use the existing guided views.';refreshStudio();
}
function rebuild(lazy=false){
 if(mode==='photo'){previewPhoto();return}
 const serial=++revision;clearTimeout(renderDelay);
 renderDelay=setTimeout(async()=>{
  if(!live||serial!==revision)return;
  try{
   if(!viewer)viewer=createEngine(screen3d);
   world();await viewer.sync(serial);
   if(serial!==revision)return;
   hide('hfLoading',true);invalidate()
  }catch(error){if(serial===revision)reportError(error)}
 },lazy?75:0)
}
function jump(id){
 clearMotion();const prev=mode;
 mode=id==='photo'||id==='custom'?id:'house';
 room=id;resetCamera(id);loadError=false;
 tab='tiles';slot=room==='stairs'?'steps':outside.has(room)?'floor':'wall';$('hfFilter').value='';
 hide('hfFallback',true);hide('hfList',true);$('hfPlaces').setAttribute('aria-expanded','false');
 for(const b of $('hfList').querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.room===id));
 if(mode==='photo'){
  ++revision;hide('hfLoading',true);photo.slot='wall';side(true);previewPhoto()
 }else{
  if(prev!==mode||!viewer||atlasDirty){
   hide('hfLoading',false);rebuild()
  }
  if(mode==='custom')side(true);else if(prev!==mode||matchSmall.matches)side(false);
  invalidate()
 }
 refreshStudio();$('hfBody').scrollTop=0;setLighting()
}
function openStudio(id){
 if(live)return;
 priorFocus=document.activeElement;live=true;document.body.style.overflow='hidden';$('home').inert=true;
 ui.hidden=false;document.title='360° House · D.S. Sanitary';
 $('hfMap').classList.toggle('closed',matchSmall.matches);side(false);jump(id);
 $('hfBack').focus({preventScroll:true})
}
function closeStudio(){
 if(!live)return;
 live=false;clearMotion();++revision;clearTimeout(renderDelay);cancelAnimationFrame(frame);frame=0;
 if(document.fullscreenElement===ui)document.exitFullscreen().catch(()=>{});
 ui.hidden=true;$('home').inert=false;document.body.style.overflow='';document.title='D.S. Sanitary · 3D tile showroom';
 if(viewer)viewer.dispose();viewer=null;batches=[];atlasDirty=true;propCache.clear();imageCache.clear();
 if(returnToRoom){returnToRoom=false;showRoom(t);walkFromRoom.focus({preventScroll:true})}else priorFocus?.focus({preventScroll:true})
}for(const [name,ids] of [['Outdoors',['street','gate','path','garage','shop']],['Ground floor',['hall','stairs','dining','kitchen','shrine','court']],['First floor',['gallery','bedroom','bath','balcony','terrace']]]){
 const title=node('small','');title.textContent=name;$('hfList').append(title);
 for(const id of ids){
  const b=node('button','');b.dataset.room=id;b.textContent=areas[id][0];b.onclick=()=>jump(id);$('hfList').append(b)
 }
}
$('hfStart').onclick=()=>openStudio('street');$('hfPhotoStart').onclick=()=>openStudio('photo');
$('hfHouse').onclick=()=>jump('street');$('hfCustom').onclick=()=>jump('custom');$('hfOwn').onclick=()=>jump('photo');
$('hfBack').onclick=closeStudio;$('hfGuided').onclick=()=>{closeStudio();tourLaunch.click()};
$('hfPlaces').onclick=()=>{hide('hfList',!$('hfList').hidden);$('hfPlaces').setAttribute('aria-expanded',String(!$('hfList').hidden))};
$('hfMap').onclick=()=>{$('hfMap').classList.toggle('closed');paintMap()};
$('hfRoute').onclick=()=>{if(walking){walking=null;invalidate();return}const plan=routePlan();if(plan){clearMotion();walking=plan[1];invalidate()}};
$('hfOpen').onclick=()=>side(true);$('hfClosePanel').onclick=()=>side(false);
$('hfDay').onclick=()=>{night=!night;setLighting()};
$('hfReset').onclick=()=>jump(room);
function setZoom(v){zoomLevel=clamp(v,.67,3.75);invalidate()}
$('hfPlus').onclick=()=>setZoom(zoomLevel*1.25);$('hfMinus').onclick=()=>setZoom(zoomLevel/1.25);
$('hfExpand').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await ui.requestFullscreen()}
 catch{noticePlan('Full screen is unavailable in this browser.')}
};
$('hfFilter').oninput=listTiles;
for(const b of $('hfTabs').children)b.onclick=()=>{
 tab=b.dataset.page;slot=tab==='walls'?'wall':slot;
 if(mode==='photo'&&tab==='walls'){photo.on.wall=true;photo.original=false;photo.slot='wall';previewPhoto()}
 refreshStudio();$('hfBody').scrollTop=0
};
$('hfPattern').onchange=e=>{
 slot='wall';
 if(e.target.value==='set')return usePrint(chosenRoom().wall,true);
 chosenRoom().style=e.target.value;refreshStudio();rebuild()
};
$('hfTurn').onchange=e=>{chosenRoom().turn=e.target.checked;rebuild()};
for(let k of ['Band','Paint','Thick','Dx','Dz','Rot','Fabric']){
 const item=$('hf'+k);item.oninput=()=>{
  const id=k.toLowerCase();
  chosenRoom()[id]=item.type==='color'?item.value:+item.value;
  rebuild(true)
 }
}
for(const shade of ['#fff9ea','#ded1bd','#e0a17f','#a6b0a1','#7a9995','#475c77','#383e40']){
 const b=node('button','');b.dataset.color=shade;b.style.background=shade;b.setAttribute('aria-label','Paint '+shade);
 b.onclick=()=>{chosenRoom().paint=shade;refreshStudio();rebuild()};$('hfColors').append(b)
}
for(const b of $('hfVariants').children)b.onclick=()=>{chosenRoom().furn=b.dataset.variant;refreshStudio();rebuild()};
$('hfRestore').onclick=()=>{
 const d=chosenRoom(),start=defaults(room);for(let k of ['furn','fabric','dx','dz','rot'])d[k]=start[k];
 refreshStudio();rebuild()
};
for(let k of ['Width','Length','Height'])$('hf'+k).value=dims[k.toLowerCase()];
$('hfApply').onclick=()=>{
 for(let k of ['Width','Length','Height']){
  const item=$('hf'+k);if(!item.value||!item.reportValidity())return
 }
 for(let k of ['Width','Length','Height'])dims[k.toLowerCase()]=+$('hf'+k).value;
 jump('custom');rebuild();noticePlan('Room updated · '+dims.width+' × '+dims.length+' × '+dims.height+' ft')
};
$('hfInspect').onclick=()=>{
 clearMotion();
 const d=chosenRoom(),i=ids.get(d[slot]),detail=$('hfDetail');
 detail.dataset.face=String(d[slot+'Face']||0);
 detail.setAttribute('data-focus','tile');detail.setAttribute('data-scene',slot==='steps'?'5':outside.has(room)?'7':'3');
 $('hfInspector').querySelector('strong').textContent=pageList.get(d[slot]).code;
 detail.srcdoc=standalone(i);hide('hfInspector',false);$('hfInspectBack').focus()
};
$('hfInspectBack').onclick=()=>{hide('hfInspector',true);$('hfDetail').srcdoc='';$('hfInspect').focus();invalidate()};
$('hfSave').onclick=async()=>{
 const btn=$('hfSave'),isPhoto=mode==='photo';if(!isPhoto&&atlasDirty)return;
 clearMotion();btn.disabled=true;
 try{
  if(isPhoto)await paintPhoto();else viewer.render(3840,2160);
  const src=isPhoto?$('hfPicture'):screen3d;
  const out=document.createElement('canvas');out.width=src.width;out.height=src.height;
  const g=out.getContext('2d');g.drawImage(src,0,0);
  const bar=out.height*.058,sz=bar*.34;
  g.fillStyle='#052a48f5';g.fillRect(0,out.height-bar,out.width,bar);
  g.font='bold '+sz+'px Studio, Arial';g.fillStyle='#fff';g.textBaseline='middle';
  const layout=chosenRoom().style;
  const slots=room==='stairs'?['steps']:['path','garage','terrace','balcony'].includes(room)?['floor']:
   ['floor',...(layout==='paint'?[]:['wall']),...(layout==='mix'?['border','accent']:layout==='stripe'?['accent']:[])];
  const codes=slots.filter(k=>mode!=='photo'||photo.on[k==='floor'?'floor':'wall']).map(k=>slotLabels[k]+' '+tileName(chosenRoom(),k)).join('   /   ');
  g.fillText('D.S. SANITARY   ·   '+areas[room][0]+'     '+codes,sz,out.height-bar*.49,out.width-2*sz);
  sendPNG(out,'DS-Sanitary-'+room+'-'+(night?'night':'day')+'.png',noticePlan)
 }catch(e){noticePlan('Unable to save this view.')}
 finally{btn.disabled=false;invalidate()}
};
function pairDist(){
 const [one,two]=Array.from(drag.values());return Math.hypot(one[0]-two[0],one[1]-two[1])
}
screen3d.onpointerdown=e=>{
 hide('hfList',true);$('hfPlaces').setAttribute('aria-expanded','false');
 screen3d.setPointerCapture(e.pointerId);drag.set(e.pointerId,[e.clientX,e.clientY]);screen3d.focus({preventScroll:true})
};
screen3d.onpointermove=e=>{
 if(!drag.has(e.pointerId))return;
 const prev=drag.get(e.pointerId),dist=drag.size===2?pairDist():0;
 drag.set(e.pointerId,[e.clientX,e.clientY]);
 if(dist>0){setZoom(zoomLevel*pairDist()/dist);return}
 const q=3.9/Math.max(375,Math.min(screen3d.clientWidth,980))/zoomLevel;
 cam.yaw-=(e.clientX-prev[0])*q;
 cam.pitch=clamp(cam.pitch+(e.clientY-prev[1])*q,-1.44,1.44);
 invalidate()
};
screen3d.onpointerup=screen3d.onlostpointercapture=screen3d.onpointercancel=e=>{drag.delete(e.pointerId);invalidate()};
screen3d.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoomLevel*Math.exp(-e.deltaY*.0012))},{passive:false});
const joy=$('hfPad');
function steer(e){
 if(!joy.hasPointerCapture(e.pointerId))return;
 walking=null;
 const b=joy.getBoundingClientRect(),dx=(e.clientX-b.x)/b.width-.5,dz=(e.clientY-b.y)/b.height-.5;
 const r=Math.max(.31,Math.hypot(dx,dz));pad=[dx/r,dz/r];
 joy.querySelector('b').style.margin=pad[1]*32+'px 0 0 '+pad[0]*32+'px';invalidate()
}
joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);steer(e)};joy.onpointermove=steer;
joy.onpointercancel=joy.onpointerup=joy.onlostpointercapture=()=>{pad=[0,0];joy.querySelector('b').style.margin='0px';invalidate()};
window.addEventListener('keydown',e=>{
 if(!live)return;
 if(e.key==='Escape'){
  if(!$('hfInspector').hidden)$('hfInspectBack').click();
  else if(!$('hfList').hidden)$('hfPlaces').click();
  else if(walking){walking=null;invalidate()}
  else if(!$('hfSide').hidden)side(false);
  else closeStudio();
  e.preventDefault();e.stopImmediatePropagation();return
 }
 if(e.key==='/')e.stopPropagation();
 if(mode==='photo'||!$('hfInspector').hidden||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,select,textarea'))return;
 const key=e.key.toLowerCase();
 if(['w','a','s','d','shift','q','e','arrowup','arrowleft','arrowdown','arrowright'].includes(key)){
  e.preventDefault();walking=null;keys.add(key);invalidate()
 }
},true);
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',clearMotion);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMotion()});
new ResizeObserver(()=>{fitPhoto();invalidate()}).observe($('hfView'));
wirePhoto();
