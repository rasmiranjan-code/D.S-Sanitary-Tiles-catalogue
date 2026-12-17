// Run with node --test tour/movement.test.mjs. Pure geometry and walking tests
// use the exact furniture and floor plan embedded in the offline page.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const start=html.lastIndexOf('const PI=Math.PI,TAU=2*PI;',html.lastIndexOf('function interior(face'));
const end=html.lastIndexOf('// Tile surfaces share a camera');
const from=html.indexOf('DATA=[{"data":')+5,to=html.indexOf('"}]',from)+3;
const rows=JSON.parse(html.slice(from,to));
assert.equal(rows.length,84);
const pageList=new Map(rows.map(r=>[r.data.page,r.data]));
const brush={resetTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},createRadialGradient(){return {addColorStop(){}}}};
const document={createElement:()=>({getContext:()=>brush})};
const script=html.slice(start,end)+'\n'+['sets.js','plan.js','world.js','photo.js'].map(read).join('\n')+
 '\nworld();({areas,where,walkBy,resetCamera,canMove,cam:()=>cam,H,batches,layers,transformFor,regular,choosePrint,fullSet,applyRoomSet,setGrid,isTileSet,defaults,decor,world,getScene:()=>({layers,batches})})';
const ctx=runInNewContext(script,{pageList,document});
test('every destination opens in free space with valid triangle buffers',()=>{
 for(const id of Object.keys(ctx.areas)){
  if(['photo','custom'].includes(id))continue;
  ctx.resetCamera(id);const q=ctx.cam();
  assert.equal(ctx.where(q),id);
  assert.ok(ctx.canMove(q.x,q.z),id)
 }
 for(const {mesh,zone} of ctx.batches){
  assert.equal(mesh.length%36,0,zone);assert.ok(mesh.every(Number.isFinite),zone)
 }
 assert.ok(ctx.layers.length<=64)
});
function path(start,points,destination){
 ctx.resetCamera(start);
 for(const [x,z] of points){
  let prev=ctx.cam();ctx.walkBy(x-prev.x,z-prev.z);
  let now=ctx.cam();assert.ok(Math.hypot(now.x-x,now.z-z)<.02,start+' blocked before '+[x,z]+' at '+[now.x,now.z])
 }
 assert.equal(ctx.where(ctx.cam()),destination);
}
test('continuous route from street to hall, up the steps and to every first-floor space',()=>{
 path('street',[[0,33],[0,46],[21,46],[21,6],[0,6],[0,30],[-51,30]],'bedroom');
 path('stairs',[[21,5],[30,5],[30,22],[51,22]],'bath');
 path('gallery',[[1,5],[1,54]],'balcony');
 path('gallery',[[1,5],[1,-10]],'terrace');
 path('gallery',[[21,5.5],[21,46],[0,46],[0,35]],'hall');
 assert.equal(ctx.cam().y,0)
});
test('ground floor, parking, garden and shop are accessible on foot',()=>{
 path('hall',[[0,40],[-35,40]],'dining');
 path('hall',[[0,24],[-51,24]],'kitchen');
 path('hall',[[0,24],[-23,24],[-23,-14]],'court');
 path('hall',[[0,40],[14,40],[14,6],[31,6],[31,24],[51,24]],'shrine');
 path('street',[[0,113],[48,113],[48,83]],'garage');
 path('street',[[0,106],[-22,106],[-22,73]],'path');
 path('street',[[0,106],[-55,106],[-55,81]],'shop')
});
test('wall, furniture and the open stair edge stop the camera',()=>{
 ctx.resetCamera('hall');ctx.walkBy(0,-60);assert.ok(ctx.cam().z>18);
 ctx.resetCamera('gallery');ctx.walkBy(-10,0);ctx.walkBy(0,16);ctx.walkBy(13,0);assert.ok(ctx.cam().x<16);
 ctx.resetCamera('kitchen');ctx.walkBy(-100,0);assert.ok(ctx.cam().x> -75)
});
test('height follows each of the 18 treads',()=>{
 ctx.resetCamera('stairs');ctx.walkBy(0,-5);
 for(let i=1;i<=18;i++){ctx.walkBy(0,-33/18);assert.ok(Math.abs(ctx.cam().y-ctx.H*i/18)<.01)}
});
test('perspective corner mapping and crossed-corner protection',()=>{
 const points=[[.2,.17],[.81,.28],[.98,.96],[.04,.84]];
 assert.ok(ctx.regular(points));assert.ok(!ctx.regular([points[0],points[2],points[1],points[3]]));
 const [a,b,c,d,e,f,g,h]=ctx.transformFor(points);
 points.forEach(([x,y],i)=>{
  const w=g*x+h*y+1;
  assert.ok(Math.abs((a*x+b*y+c)/w-+(i===1||i===2))<1e-8);
  assert.ok(Math.abs((d*x+e*y+f)/w-+(i>1))<1e-8)
 });
});
test('all catalogue sets use every face and leave ordinary prints independent',()=>{
 const sets=rows.map(r=>r.data).filter(ctx.isTileSet);
 assert.equal(sets.length,23);
 for(const item of sets){
  const wall=item.group===0,key=wall?'wall':'floor',s=ctx.defaults('custom');
  ctx.choosePrint(s,key,item.page);
  assert.ok(ctx.fullSet(s,key),item.code);
  const grid=ctx.setGrid(item.page,48,20,3,2);
  const used=Array.from(new Set(grid.ids)).sort();
  assert.deepEqual(used,item.faces.map((_,i)=>i),item.code);
  if(wall)assert.equal(s.floor,item.pair||42);
  ctx.choosePrint(s,key,wall?15:42);
  assert.ok(!ctx.fullSet(s,key))
 }
});
test('paired selection and undo are atomic, preserve variants, and skip outdoor driveways',()=>{
 const walls=rows.map(q=>q.data).filter(m=>m.pair);
 assert.equal(walls.length,10);
 for(const wall of walls){
  const state={floor:43,wall:22},history=[];
  const save=()=>history.push({...state});
  assert.ok(ctx.applyRoomSet(state,'wall',wall.page,2,save));
  assert.deepEqual(state,{floor:wall.pair,wall:wall.page});
  ctx.applyRoomSet(state,'floor',wall.pair,2,save);
  assert.equal(state.wall,wall.page);
  assert.equal(history.length,1);
  Object.assign(state,history.pop());
  assert.deepEqual(state,{floor:43,wall:22});
  assert.equal(ctx.applyRoomSet(state,'wall',wall.page,7,save),false);
  ctx.choosePrint(state,'wall',wall.page,false);
  assert.equal(state.floor,43);
  ctx.choosePrint(state,'floor',wall.pair);
  assert.equal(state.wall,wall.page)
 }
});
test('3D surfaces contain the actual material layers for both highlights, floors, parking and steps',()=>{
 const {decor}=ctx;
 ctx.choosePrint(decor.hall,'wall',3);ctx.choosePrint(decor.garage,'floor',58);
 ctx.choosePrint(decor.gallery,'floor',34);ctx.world();
 const {layers,batches}=ctx.getScene();
 function prints(id){
  const set=new Set();
  for(const batch of batches.filter(b=>b.zone===id)){
   for(let k=9;k<batch.mesh.length;k+=12)if(batch.mesh[k]>=40)set.add(layers[batch.mesh[k]-40].name)
  }
  return set
 }
 for(const [room,page,count] of [['hall',3,3],['hall',208,1],['kitchen',116,4],['garage',58,2],['gallery',34,4],['stairs',63,2],['bath',112,3],['bath',212,1]]){
  const names=prints(room);
  for(let i=0;i<count;i++)assert.ok(names.has(page+'-'+i),room+' missing '+page+'-'+i)
 }
});
