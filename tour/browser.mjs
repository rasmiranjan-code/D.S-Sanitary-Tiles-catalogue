// End-to-end smoke test for the actual embedded app. No server or npm dependencies.
// Chrome uses an isolated temporary profile and a local DevTools pipe.
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const profile=mkdtempSync(join(tmpdir(),'ds-tour-test-'));
const proc=spawn(process.env.CHROME_BIN||'google-chrome',[
 '--headless=new','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check',
 '--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader',
 '--disable-extensions','--no-sandbox','--user-data-dir='+profile,'--remote-debugging-pipe','about:blank'
],{stdio:['ignore','ignore','pipe','pipe','pipe']});
let id=0,remainder='',sessionId;
const pending=new Map(),errors=[];
proc.stderr.setEncoding('utf8');
proc.stderr.on('data',s=>{if(/webgl|shader|CONSOLE|fatal/i.test(s))console.log(s.slice(0,240))});
proc.stdio[4].setEncoding('utf8');
proc.stdio[4].on('data',data=>{
 remainder+=data;
 let next;
 while((next=remainder.indexOf('\0'))>=0){
  const r=JSON.parse(remainder.slice(0,next));remainder=remainder.slice(next+1);
  if(r.method==='Runtime.exceptionThrown'){
   const q=r.params.exceptionDetails;errors.push(q.exception?.description?.slice(0,300)||q.text);
   console.error('Browser exception',errors.at(-1))
  }
  if(r.method==='Runtime.consoleAPICalled'&&r.params.type==='error'){
   const m=r.params.args[0];errors.push(String(m.description||m.value).slice(0,320));console.error(errors.at(-1))
  }
  if(!pending.has(r.id))continue;
  const {resolve,reject,timer}=pending.get(r.id);clearTimeout(timer);pending.delete(r.id);
  if(r.error)reject(new Error(r.error.message));else resolve(r.result)
 }
});
function call(method,params={}){
 const seq=++id;
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Timeout '+method)),90000);
  pending.set(seq,{resolve,reject,timer});
  proc.stdio[3].write(JSON.stringify({id:seq,method,params,sessionId})+'\0')
 })
}
async function evaluate(expression){
 const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function wait(expr){
 const deadline=Date.now()+47000;
 while(Date.now()<deadline){
  if(errors.length)throw Error(errors[0]);
  if(await evaluate('!!('+expr+')'))return;
  await sleep(200)
 }
 throw Error('Not ready: '+expr)
}
try{
 const {targetId}=await call('Target.createTarget',{url:'about:blank'});
 ({sessionId}=await call('Target.attachToTarget',{targetId,flatten:true}));
 await call('Runtime.enable');await call('Page.enable');
 async function resize(width,height,mobile=false){
  await call('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1})
 }
 await resize(1280,800);
 await call('Page.navigate',{url:new URL('../index.html',import.meta.url).href});
 await wait("document.readyState==='complete' && document.getElementById('hfStart')");
 await evaluate(`window.el=id=>document.getElementById('hf'+id);window.tap=id=>el(id).click();window.setValue=(id,value,event='change')=>{el(id).value=value;el(id).dispatchEvent(new Event(event))};tap('Start');true`);
 await wait("el('Loading').hidden && el('World').width>400");
 assert.equal(await evaluate("el('Fallback').hidden && el('World').getContext('webgl2').getError()===0"),true);
 // Check actual rendered pixels, not just shader compilation.
 const check=await evaluate(`new Promise(resolve=>{
  const c=el('World'), gl=c.getContext('webgl2');tap('Plus');
  requestAnimationFrame(()=>{
   const v=new Uint8Array(4),colors=new Set();
   for(let j=1;j<6;j++)for(let k=1;k<6;k++){
    gl.readPixels(j*c.width/6,k*c.height/6,1,1,gl.RGBA,gl.UNSIGNED_BYTE,v);colors.add(v.toString())
   }
   resolve(colors.size)
  })
 })`);
 assert.ok(check>5,'3D view must contain distinct colours: '+check);
 console.log('WebGL 2 rendered a detailed exterior');
 await evaluate(`window.beforeWalk=el('Plan').toDataURL();el('World').focus();true`);
 await call('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyW',key:'w',windowsVirtualKeyCode:87});
 await wait("el('Plan').toDataURL()!==beforeWalk");
 await call('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyW',key:'w',windowsVirtualKeyCode:87});
 await evaluate(`tap('Places');el('List').querySelector('[data-room=hall]').click();tap('Open');true`);
 await wait("el('Name').textContent==='Entrance hall' && el('Tiles').children.length>18");
 await evaluate(`window.pickTile=page=>el('Tiles').querySelector('[data-no="'+page+'"]').click();
  pickTile(116);true`);
 await wait("el('SetInfo').textContent.includes('4 prints') && el('Faces').children.length===5");
 await evaluate("el('Faces').lastElementChild.click();true");
 assert.ok(await evaluate("el('Faces').lastElementChild.getAttribute('aria-pressed')==='true'"));
 await evaluate("el('Faces').firstElementChild.click();pickTile(113);true");
 await wait("el('SetInfo').textContent.includes('12826 F')");
 await evaluate("el('Zones').lastElementChild.click();true");
 assert.equal(await evaluate("el('Code').textContent"),'12826 F');
 await evaluate("el('Tiles').firstElementChild.click();tap('Day');true");
 await wait("el('Day').textContent==='Night' && el('Tiles').querySelector('[aria-pressed=true]')");
 await evaluate("tap('Inspect');true");
 await wait("!el('Inspector').hidden && el('Detail').contentDocument?.getElementById('loader')?.hidden");
 await evaluate("tap('InspectBack');el('Tabs').children[1].click();setValue('Pattern','mix');true");
 await wait("el('Zones').children.length===3");
 await evaluate("el('Tabs').lastElementChild.click();el('Variants').children[1].click();setValue('Fabric','#649241','input');true");
 await sleep(700);
 await evaluate("tap('ClosePanel');tap('Custom');setValue('Width',14);setValue('Length',17);setValue('Height',10);tap('Apply');true");
 await wait("el('Loading').hidden && el('Heading').textContent==='My room'");
 console.log('Design panel, finishes, lighting, furniture and custom room checked');
 await resize(390,844,true);
 await evaluate("tap('Own');true");
 await evaluate(`new Promise(resolve=>{
  let c=document.createElement('canvas');c.width=420;c.height=330;
  const ctx=c.getContext('2d');ctx.fillStyle='#a2b3c4';ctx.fillRect(0,0,420,330);
  c.toBlob(b=>{let d=new DataTransfer();d.items.add(new File([b],'room.png',{type:'image/png'}));el('File').files=d.files;
   el('File').dispatchEvent(new Event('change'));resolve(true)})
 })`);
 await wait("!el('Paper').hidden && el('Picture').getContext('2d').getImageData(200,130,1,1).data[0]!==162");
 await evaluate("pickTile(3);true");
 await wait("el('SetInfo').textContent.includes('11622 F') && el('Picture').getContext('2d').getImageData(200,260,1,1).data[0]!==162");
 await evaluate("el('Zones').children[1].click();true");
 assert.equal(await evaluate("el('Code').textContent"),'11622 F');
 await wait("el('Plane').textContent==='floor' && el('Overlay').checked");
 assert.ok(await evaluate("el('Save').getBoundingClientRect().right<=innerWidth+1 && el('Side').clientWidth<=innerWidth"));
 await evaluate("tap('House');true");await wait("el('Loading').hidden && !el('World').hidden && el('Pad').offsetWidth");
 await evaluate("tap('Back');true");
 assert.ok(await evaluate("document.querySelector('#hf').hidden && !document.querySelector('#home').inert"));
 await evaluate("document.querySelector('#scene6').click();true");
 await wait("!document.querySelector('#custom').hidden && document.querySelector('#hfFromRoom')");
 await evaluate(`window.pickLegacy=code=>Array.from(document.querySelectorAll('#samples .sample')).find(b=>b.querySelector('b').textContent===code).click();
  document.querySelector('#wallPick').click();pickLegacy('12826 HL 2');true`);
 await wait("document.getElementById('floorPick').textContent.includes('12826 F')");
 await evaluate("document.getElementById('undoSwap').click();true");
 assert.ok(await evaluate("!document.getElementById('floorPick').textContent.includes('12826 F')"));
 await evaluate("pickLegacy('11622');tap('FromRoom');true");
 await wait("el('Loading').hidden && el('Name').textContent==='Bedroom'");
 await evaluate("tap('Open');true");
 assert.ok(await evaluate("el('SetInfo').textContent.includes('11622 F')"));
 console.log('Full wall sets, matching floors, photo planes, manual faces, undo and Walk 360° transfer passed');
 await evaluate("tap('Back');true");
 assert.ok(await evaluate("document.querySelector('#hf').hidden && !document.querySelector('#custom').hidden"));
 assert.deepEqual(errors,[]);console.log('Mobile preview, photo projection, controls and Room Designer round trip passed')
}finally{
 for(const r of pending.values())clearTimeout(r.timer);
 if(proc.exitCode===null){
  const stopped=once(proc,'exit');
  sessionId=undefined;
  proc.stdio[3].write(JSON.stringify({id:++id,method:'Browser.close'})+'\0');
  const timer=setTimeout(()=>proc.kill(),3500);
  await stopped;clearTimeout(timer)
 }
 rmSync(profile,{force:true,recursive:true,maxRetries:10,retryDelay:250})
}