// Produce the offline showroom. The original catalogue, product viewers, designer
// and the guided tour are retained. Re-running this tool replaces only our block.
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {Script} from 'node:vm';
import {createHash} from 'node:crypto';
const file=new URL('../index.html',import.meta.url);
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const orig=readFileSync(file,'utf8');
const start='/* DS-SPATIAL-OPEN */',end='/* DS-SPATIAL-CLOSE */';
let source=orig;
while(source.includes(start)){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 if(b<0)throw new Error('Incomplete studio block');
 source=source.slice(0,a)+source.slice(b+end.length);
}
const input=source;
function insert(marker,code){
 const at=source.lastIndexOf(marker);
 if(at<source.lastIndexOf('const SCENES='))throw Error('Renderer anchor missing '+marker);
 source=source.slice(0,at)+start+'\n'+code+'\n'+end+source.slice(at);
}
// Use the original geometry primitives & furniture with a second, connected plan.
insert('if(connected&&t===3){entryUnbaked=true;',`if(typeof connected==='function'){
 entryUnbaked=true;
 connected({box,round,post,tube,plant,lathe,pendant,vase,books,kitchen,shrine,bath,bedroom,lounge});
 return [];
}`);
// Share the selection and layout rules across the original Room Designer,
// the live walkthrough, measured rooms and local photo preview.
insert('const initial=(idx)=>({',read('sets.js'));
insert('if(product.fresh){',`if(room&&isTileSet(product))return setFace(page,i,j,page===123?7:10,page===123?24:16);`);
insert('if(page!==s[zone]){checkpoint();s[zone]=page}',`if(!applyRoomSet(s,zone,page,t,checkpoint))`);
insert('if(chosen()[z]!==forcedPage||',`if(!applyRoomSet(chosen(),z,forcedPage,t,checkpoint))`);
const files=['plan','world','render','photo','studio'];
const template=JSON.stringify('<style>'+read('studio.css')+'</style>'+read('panel.html')).replaceAll('<','\\u003c');
const js=files.map(k=>'\n// tour/'+k+'.js\n'+read(k+'.js')).join('\n');
insert('return {showRoom,resume,close,isOpen:()=>open,scope:()=>t};',
'(()=>{\nconst panelHTML='+template+';\n'+js+'\n})();\n');
if(source.split('</script>').length!==2||source.replace(/\/\* DS-SPATIAL-OPEN \*\/[\s\S]*?\/\* DS-SPATIAL-CLOSE \*\//g,'')!==input)throw Error('Could not verify catalogue preservation');
new Script(source.slice(source.indexOf("<script>\n(()=>{'use strict';")+8,source.lastIndexOf('</script>')));
console.log('Validated offline build',createHash('sha256').update(source).digest('hex'));
if(!process.argv.includes('--check')&&orig!==source){
 const tmp=new URL('../index.html.studio.tmp',import.meta.url);
 writeFileSync(tmp,source,{flag:'wx'});renameSync(tmp,file);
}
