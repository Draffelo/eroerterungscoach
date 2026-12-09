import test from 'node:test';
import assert from 'node:assert/strict';
import {berlinDay,studentAdaptiveRoute} from '../backend/adaptive-daily.js';

test('image submission validates handwriting, uses configured input mode and saves image atomically only with attempt',async()=>{
 const day=berlinDay(),e={title:'Präzise schreiben',goal:'Ziel',label:'Wortwahl',topic:'Bibliothek',material:'Material',task:'Auftrag',minutes:5,criteria:[{id:'c1',label:'Präzision',core:true,max:4,expectation:'Genau'},{id:'c2',label:'Sinn',core:true,max:4,expectation:'Passend'},{id:'c3',label:'Ausdruck',core:false,max:4,expectation:'Klar'}]};
 const image='data:image/jpeg;base64,YWJj',user={role:'student',moduleAccess:true,username:'authorized-student',id:'u'},reply=(body,status=200)=>({body,status});
 let attempts=[],images=[],calls=0,readable=false,routeMode;
 const db={prepare:sql=>({bind:(...args)=>({sql,args,first:async()=>({feedback_json:JSON.stringify(e),model:'test'}),all:async()=>({results:attempts}),run:async()=>{throw Error('Image requires batch')}})}),batch:async([a,b])=>{attempts.push({request_id:a.args[4],answer:a.args[5],feedback_json:a.args[6]});images.push(b.args);assert.equal(b.args[3],a.args[0]);assert.equal(b.args[0],user.id)}};
 const model=async(_env,_route,_params,_system,input,schema,_name,actualImage)=>{calls++;assert.equal(actualImage,image);assert.equal(schema.required.includes('transcript'),true);return {model:'test',value:{transcript:'Ein konkreter Vorteil.',readable,criteria:e.criteria.map(k=>({id:k.id,points:4,reason:'Erfüllt.',quote:null})),strength:'Gut.',improvement:'Weiter üben.',next_step:'Weiter.'}}};
 const args=[user,{COACH_DB:db},reply,(_p,p)=>{routeMode=p.mode;return {}},()=>({}),model];
 const payload={day,mode:'photo',answer:'',requestId:'00000000-0000-4000-8000-000000000001',image};
 assert.equal((await studentAdaptiveRoute('/pilot/adaptive-student-submit',{...payload,image:'bad'},...args)).status,400);assert.equal(calls,0);
 assert.equal((await studentAdaptiveRoute('/pilot/adaptive-student-submit',payload,...args)).status,422);assert.equal(attempts.length,0);assert.equal(images.length,0);
 readable=true;
 const r=await studentAdaptiveRoute('/pilot/adaptive-student-submit',payload,...args);assert.equal(r.status,200);assert.equal(routeMode,'photo');assert.equal(r.body.achieved,true);assert.equal(r.body.coins,10);assert.equal(r.body.latest.answer,'Ein konkreter Vorteil.');assert.equal(images.length,1);assert.equal(images[0][1],r.body.latest.feedback.imageId);assert.equal(images[0][2],image);
 const repeat=await studentAdaptiveRoute('/pilot/adaptive-student-submit',payload,...args);assert.equal(repeat.body.coins,10);assert.equal(calls,2);assert.equal(images.length,1);
});
