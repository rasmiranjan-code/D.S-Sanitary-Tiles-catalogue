// The catalogue, not a parsed product name, identifies set members. A matching
// floor can be shared by several variants of the same decorative print.
function linkedSurfaces(state,zone,page,allowPair=true){
 const next={[zone]:page},item=pageList.get(page);
 if(allowPair&&zone==='wall'&&item.pair&&pageList.get(item.pair)?.companion){
  next.floor=item.pair;
 }else if(allowPair&&zone==='floor'&&item.companion){
  const wall=pageList.get(state.wall);
  const partner=wall?.pair===page?wall:pageList.get(item.partner);
  if(partner?.pair===page)next.wall=partner.page;
 }
 return next
}
function applyRoomSet(state,zone,page,theme,remember){
 const next=linkedSurfaces(state,zone,page,theme!==4&&theme!==7);
 if(Object.keys(next).length===1)return false;
 if(Object.keys(next).some(k=>state[k]!==next[k])){
  remember();Object.assign(state,next)
 }
 return true
}
function isTileSet(item){
 return !!item&&item.faces.length>1&&(item.group===0||item.group===6||item.page===34)
}
function fullSet(state,key){
 return (key==='wall'?state.style==='set':key==='floor'&&state.floorSet)&&isTileSet(pageList.get(state[key]))
}
function choosePrint(state,key,page,allowPair=true){
 const next=linkedSurfaces(state,key,page,allowPair);
 for(const [part,num] of Object.entries(next)){
  const item=pageList.get(num);
  state[part]=num;state[part+'Face']=0;
  if(part==='wall'){
   state.style=isTileSet(item)?'set':'plain';
   if(state.style==='set'){state.accent=num;state.accentFace=1}
  }
  if(part==='floor')state.floorSet=isTileSet(item);
 }
 return next
}
// Count full courses from the bottom. Keep the decorative courses at the
// manufacturer's feature height on tall walls and fit them to short surfaces.
function setFace(page,col,row,rows=10,cols=16){
 if(page===34)return (col&1)+2*(row&1);
 if(page>=57&&page<=60)return (col+row)&1;
 const short=rows<7;
 const middle=short?Math.max(1,Math.floor((rows-1)/2)):3;
 const high=Math.min(rows-1,middle+1);
 if(page===123){
  const inset=Math.min(4,Math.floor((cols-1)/3));
  return col===inset||col===cols-inset-1?1+(row&1):0
 }
 if(page===122)return row===high?1:row===middle?2:0;
 if(page===107)return row===middle||row===high?1:0;
 if(page===120||page===121){
  if(row===Math.min(rows-1,short?rows-1:8))return 1;
  if(page===120&&row===(short?middle:5)&&col%3===0)return 2;
  return row<Math.min(middle,2)?page===120?3:2:0
 }
 if(page===116||page===117){
  if(row<middle)return 3;
  if(row===middle)return (col&1)?0:2;
  if(row===Math.min(rows-1,middle+(short?1:2)))return (col&1)?1:0;
  return 0
 }
 if(page===7)return row<middle?3:row===middle?2:row===high?1:0;
 const start=page===106&&!short?4:middle;
 if(row<start)return 2;
 if(row>=start+2||row===rows-1)return 0;
 return page===2?(col+row)&1:1
}
// A clipped cell cannot change the phase of the pattern at a doorway.
// The same table supplies the 3D mesh and the photo perspective projection.
function setGrid(page,width,height,tw,th){
 const cols=Math.max(1,Math.ceil(width/tw-1e-7)),rows=Math.max(1,Math.ceil(height/th-1e-7));
 const ids=new Uint8Array(cols*rows);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)ids[j*cols+i]=setFace(page,i,j,rows,cols);
 return {cols,rows,ids}
}
