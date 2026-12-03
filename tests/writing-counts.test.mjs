import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../writing-counts-v1.7.6.7.js',import.meta.url),'utf8');
const counter=new Function(source+';return writingCounts')();

test('characters include spaces, Unicode characters and normalized line endings',()=>{
 assert.deepEqual(counter.count('Ä ö\r\n😊'),{characters:5,sentences:0});
 assert.deepEqual(counter.count(''),{characters:0,sentences:0});
});
test('complete sentences, questions, ellipses and unfinished sentences',()=>{
 assert.equal(counter.count('Das ist gut. Warum? Wirklich! Noch nicht fertig').sentences,3);
 assert.equal(counter.count('„Ist das richtig?“ Ja! ... Vielleicht.').sentences,3);
 assert.equal(counter.count('Ein Argument ohne Punkt').sentences,0);
});
test('abbreviations, decimals, dates and list numbering are not sentences',()=>{
 assert.equal(counter.count('Das hilft z. B. beim Lernen. Es kostet ca. 2.50 Euro.').sentences,2);
 assert.equal(counter.count('Am 3. Dezember beginnt das Training.').sentences,1);
 assert.equal(counter.count('1. Weniger Lärm\n2. Mehr Ruhe').sentences,0);
});
test('handwriting counts are marked approximate',()=>{
 assert.equal(counter.format({characters:42,sentences:1},true),'≈ 42 Zeichen · 1 Satz');
});
test('photo recognition is separate from grading and stale results never overwrite a replaced image',async()=>{
 const jobs=[],pending=[],calls=[];let session='t';
 const node=()=>({children:[],textContent:'',isConnected:true,append(n){this.children.push(n)},replaceChildren(){this.children=[]}});
 const target=node(),doc={visibilityState:'visible',createElement:()=>node()};
 const fetch=async(u,p)=>{calls.push({u,p});return new Promise(resolve=>pending.push(f=>resolve({ok:true,json:async()=>f})))};
 const c=new Function('document','token','url','fetch','setTimeout','clearTimeout','AbortSignal',source+';return writingCounts;')(doc,session,'https://test',fetch,fn=>{jobs.push(fn);return jobs.length},()=>{},{timeout:()=>({})});
 const settle=async()=>{for(let i=0;i<15;i++)await Promise.resolve()};
 c.setImage(target,'photo',()=> 'image1');jobs.shift()();assert.equal(calls.length,1);
 c.setImage(target,'photo',()=> 'image2');jobs.shift()();assert.equal(calls.length,2);
 pending.shift()({readable:true,transcript:'Alt.'});await settle();assert.equal(target.children[0].textContent,'Handschrift wird gezählt …');
 pending.shift()({readable:true,transcript:'Neu. Sehr gut!'});await settle();assert.equal(target.children[0].textContent,'≈ 14 Zeichen · 2 Sätze');
 assert.equal(calls[0].u,'https://test/count-handwriting');
 c.setImage(target,'photo',null,{empty:true});assert.equal(target.children[0].textContent,'0 Zeichen · 0 Sätze');
});
