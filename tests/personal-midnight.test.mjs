import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../personal-v1.7.6.5.js',import.meta.url),'utf8');

function harness(start='2026-12-03T22:59:59Z'){
 let now=Date.parse(start),tick,requests=[],pending=[],win={},doc={},visible='visible';
 class FakeDate extends Date{constructor(...a){super(...(a.length?a:[now]))}}
 const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new FakeDate());
 const el=(tag='section')=>({tag,children:[],textContent:'',dataset:{},hidden:false,classList:{add(){},remove(){}},append(x){this.children.push(x)},replaceChildren(){this.children=[]},querySelector(){return null},scrollIntoView(){},focus(){}});
 const root=el(),account={role:'student',username:'lotta'};
 const document={get visibilityState(){return visible},getElementById:()=>root,createElement:el,addEventListener:(k,fn)=>doc[k]=fn};
 const window={addEventListener:(k,fn)=>win[k]=fn,dispatchEvent:e=>win[e.type]?.()};
 const fetch=async(url,opt)=>{requests.push({url,day:day(),body:JSON.parse(opt.body)});return new Promise(resolve=>pending.push(f=>resolve({ok:true,json:async()=>f})))};
 new Function('document','window','account','token','url','fetch','Date','setInterval','crypto','Event','AbortSignal',source)(document,window,account,'test','https://test',fetch,FakeDate,fn=>{tick=fn},{randomUUID:()=> '00000000-0000-4000-8000-000000000001'},class{constructor(type){this.type=type}},{timeout:()=>({})});
 const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
 const complete=async(d=day(),achieved=false)=>{pending.shift()({day:d,exercise:{label:'Wortwahl',minutes:5,title:'Aufgabe '+d,goal:'Ziel',topic:'Thema',material:'Material',task:'Auftrag'},achieved});await settle()};
 const texts=(node=root)=>[node.textContent,...node.children.flatMap(x=>texts(x))].join(' ');
 return {requests,win,doc,complete,settle,texts,day,advance(iso){now=Date.parse(iso);tick()},visibility(v){visible=v;doc.visibilitychange()},root};
}
test('midnight clears old exercise without generating; first activity loads new day only once',async()=>{
 const h=harness();h.win['coach:account-ready']();assert.equal(h.requests.length,1);await h.complete();assert.equal(h.texts().includes('Aufgabe 2026-12-03'),true);
 h.advance('2026-12-03T23:00:00Z');assert.equal(h.requests.length,1);assert.equal(h.texts().includes('Aufgabe 2026-12-03'),false);assert.equal(h.texts().includes('Ein neuer Tag'),true);
 h.doc.pointerdown();h.doc.keydown();await h.complete();assert.equal(h.requests.length,2);assert.equal(h.texts().includes('Aufgabe 2026-12-04'),true);
});
test('return after multiple days generates only current date; no hidden-tab generation',async()=>{
 const h=harness();h.win['coach:account-ready']();await h.complete();h.visibility('hidden');h.advance('2026-12-08T12:00:00Z');h.win['coach:diagnosis-saved']();assert.equal(h.requests.length,1);h.visibility('visible');assert.equal(h.requests.length,2);assert.equal(h.requests[1].day,'2026-12-08');await h.complete();
});
test('old in-flight generation cannot restore expired content',async()=>{
 const h=harness();h.win['coach:account-ready']();h.advance('2026-12-03T23:00:01Z');await h.complete('2026-12-03');assert.equal(h.requests.length,1);assert.equal(h.texts().includes('Aufgabe 2026-12-03'),false);h.win.focus();await h.complete();assert.equal(h.requests.length,2);assert.equal(h.texts().includes('Aufgabe 2026-12-04'),true);
});
test('activity during old request queues new day after request finishes',async()=>{
 const h=harness();h.win['coach:account-ready']();h.advance('2026-12-03T23:00:01Z');h.doc.pointerdown();await h.complete('2026-12-03');assert.equal(h.requests.length,2);await h.complete();assert.equal(h.texts().includes('Aufgabe 2026-12-04'),true);
});
test('Berlin summer midnight and completed task expiration',async()=>{
 const h=harness('2026-07-03T21:59:59Z');h.win['coach:account-ready']();await h.complete('2026-07-03',true);assert.equal(h.texts().includes('10 Münzen verdient'),true);h.advance('2026-07-03T22:00:00Z');assert.equal(h.texts().includes('10 Münzen verdient'),false);assert.equal(h.requests.length,1);h.doc.keydown();await h.complete();assert.equal(h.requests[1].day,'2026-07-04');
});
