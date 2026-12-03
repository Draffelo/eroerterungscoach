import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../personal-v1.7.6.6.js',import.meta.url),'utf8');

function harness(mode='text'){
 let now=Date.parse('2026-12-03T22:59:59Z'),tick,requests=[],pending=[],win={},doc={},visible='visible';
 class FakeDate extends Date{constructor(...a){super(...(a.length?a:[now]))}}
 const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new FakeDate());
 const el=(tag='section')=>({tag,children:[],textContent:'',dataset:{},hidden:false,style:{},classes:new Set(),attrs:{},get classList(){return {add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)}},append(x){this.children.push(x)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(){},showModal(){this.open=true},close(){this.open=false},getContext(){return {getImageData(){return {data:new Uint8Array(4)}},putImageData(){}}}});
 const root=el(),dialog=el('dialog'),body=el(),close=el('button'),account={id:'a',role:'student',username:'lotta'},store=new Map();
 const document={get visibilityState(){return visible},getElementById:id=>({personalDaily:root,personalDialog:dialog,personalBody:body,personalClose:close}[id]),createElement:el,addEventListener:(k,fn)=>doc[k]=fn};
 const window={addEventListener:(k,fn)=>win[k]=fn,dispatchEvent:e=>win[e.type]?.()};
 const fetch=async(url,opt)=>{requests.push({url,day:day(),body:JSON.parse(opt.body)});return new Promise(resolve=>pending.push(f=>resolve({ok:true,json:async()=>f})))};
 new Function('document','window','account','token','url','fetch','Date','setInterval','crypto','Event','AbortSignal','localStorage','inputMode','A4_W','A4_H','paperTemplate','requestAnimationFrame',source)(document,window,account,'test','https://test',fetch,FakeDate,fn=>{tick=fn},{randomUUID:()=> '00000000-0000-4000-8000-000000000001'},class{constructor(type){this.type=type}},{timeout:()=>({})},{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},mode,1000,1414,{toDataURL:()=>''},()=>{});
 const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
 const complete=async(d=day(),achieved=false,empty=false)=>{pending.shift()({day:d,exercise:empty?null:{label:'Wortwahl',minutes:5,title:'Aufgabe '+d,goal:'Ziel',topic:'Thema',material:'Material',task:'Auftrag'},achieved});await settle()};
 const texts=(node=root)=>[node.textContent,...node.children.flatMap(x=>texts(x))].join(' ');
 const find=(node,tag)=>node.tag===tag?node:node.children.map(x=>find(x,tag)).find(Boolean);
 return {requests,win,doc,complete,settle,texts,day,advance(iso){now=Date.parse(iso);tick()},visibility(v){visible=v;doc.visibilitychange()},root,body,dialog,close,find};
}
test('invisible until generated; click opens and stops attention',async()=>{
 const h=harness();h.win['coach:account-ready']();assert.equal(h.root.hidden,true);await h.complete();assert.equal(h.root.hidden,false);assert.equal(h.root.classes.has('personalAttention'),true);assert.equal(h.texts().includes('Auftrag'),false);
 h.root.children[0].onclick();assert.equal(h.dialog.open,true);assert.equal(h.root.classes.has('personalAttention'),false);assert.equal(h.texts(h.body).includes('Auftrag'),true);assert.equal(!!h.find(h.body,'textarea'),true);h.close.onclick();assert.equal(h.dialog.open,false);
});
test('photo opens camera and gallery instead of textarea',async()=>{const h=harness('photo');h.win['coach:account-ready']();await h.complete();h.root.children[0].onclick();assert.equal(h.texts(h.body).includes('Foto aufnehmen'),true);assert.equal(h.texts(h.body).includes('Bild auswählen'),true);assert.equal(!!h.find(h.body,'textarea'),false);assert.equal(h.find(h.body,'img').hidden,true)});
test('ink opens lined canvas with undo and eraser',async()=>{const h=harness('ink');h.win['coach:account-ready']();await h.complete();h.root.children[0].onclick();assert.equal(!!h.find(h.body,'canvas'),true);assert.equal(h.texts(h.body).includes('Radierer'),true);assert.equal(h.texts(h.body).includes('Rückgängig'),true)});
test('midnight clears card and open dialog without model request',async()=>{const h=harness();h.win['coach:account-ready']();await h.complete();h.root.children[0].onclick();h.advance('2026-12-03T23:00:00Z');assert.equal(h.root.hidden,true);assert.equal(h.dialog.open,false);assert.equal(h.requests.length,1);h.doc.pointerdown();await h.complete();assert.equal(h.requests.length,2);assert.equal(h.root.hidden,false)});
test('no diagnosis means no visible card',async()=>{const h=harness();h.win['coach:account-ready']();await h.complete(h.day(),false,true);assert.equal(h.root.hidden,true)});
test('expired in-flight response stays invisible',async()=>{const h=harness();h.win['coach:account-ready']();h.advance('2026-12-03T23:00:01Z');await h.complete('2026-12-03');assert.equal(h.root.hidden,true);assert.equal(h.requests.length,1);h.win.focus();await h.complete();assert.equal(h.root.hidden,false)});
