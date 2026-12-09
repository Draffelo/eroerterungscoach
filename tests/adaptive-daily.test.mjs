import {knowledgeRows} from './knowledge-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {berlinDay,candidateProfile,fixtureProfile,validateAdaptive,adaptiveRoute} from '../backend/adaptive-daily.js';
const fixture=fixtureProfile();
const candidates=candidateProfile(fixture.diagnoses,fixture.profile.abilities);
const sample=()=>({candidateId:'words:precision',evidenceKeys:['0-2','1-2'],title:'Präzise Wirkungen benennen',goal:'Vage Wertungen durch konkrete Wirkungen ersetzen.',selectionReason:'In mehreren Aufgaben bleiben die möglichen Wirkungen unklar.',stage:'Korrigieren',topic:'Kostenlose Trinkwasserstationen',material:'Ein Wasserspender steht im Schulflur. Das ist eine tolle Sache.',task:'Ersetze die Wertung durch eine konkrete mögliche Wirkung und erkläre die Änderung.',minutes:7,criteria:[{label:'Präzision',expectation:'Die mögliche Wirkung wird konkret benannt.',core:true},{label:'Sinnwahrung',expectation:'Der ursprüngliche Kontext bleibt erhalten.',core:true},{label:'Begründung',expectation:'Die Änderung wird nachvollziehbar erläutert.',core:false}]});
test('recurring weaknesses are based on distinct tasks, not multiple revisions or excerpts',()=>{
 assert.equal(candidates.some(x=>x.id==='words:precision'&&x.evidence.length===3),true);
 assert.equal(candidates.some(x=>x.id==='argument:rating'&&x.evidence.length===2),true);
 assert.equal(candidateProfile([fixture.diagnoses[0],fixture.diagnoses[0]],fixture.profile.abilities).length,0);
});
test('unmeasured skills and isolated low rating are not treated as weakness',()=>{
 assert.equal(candidates.some(x=>x.ability==='judgment'),false);
 assert.equal(candidateProfile([fixture.diagnoses[0]],fixture.profile.abilities).length,0);
});
test('older patterns outside five assessed tasks do not trigger current training',()=>{
 const old=fixture.diagnoses[0];const second=fixture.diagnoses[1];
 const cleared=Array.from({length:5},(_,i)=>({...old,key:(i+3)+'-2',at:'2026-02-0'+(i+1),ratings:[{id:'words',points:4,reason:'Sicher',quote:null}],patterns:[]}));
 assert.equal(candidateProfile([old,second,...cleared],[{id:'words',score:100}]).length,0);
});
test('valid generated task has immutable criteria, evidence and selected competence',()=>{
 const v=validateAdaptive(sample(),candidates);assert.equal(v.criteria.length,3);assert.equal(v.criteria[0].id,'c1');assert.equal(v.ability,'words');assert.equal(v.evidence.length,2);
});
test('invented evidence, duplicate references and unknown target are rejected',()=>{
 for(const patch of [{evidenceKeys:['0-2','9-2']},{evidenceKeys:['0-2','0-2']},{candidateId:'judgment:rating'}])assert.throws(()=>validateAdaptive({...sample(),...patch},candidates));
});
test('invalid duration, criteria and copied prior answer rejected',()=>{
 for(const patch of [{minutes:20},{criteria:sample().criteria.map(c=>({...c,core:false}))},{material:fixture.diagnoses[0].patterns[0].quote}])assert.throws(()=>validateAdaptive({...sample(),...patch},candidates));
});
test('day boundaries follow Berlin time',()=>{
 assert.equal(berlinDay(new Date('2026-12-03T23:15:00Z')),'2026-12-04');assert.equal(berlinDay(new Date('2026-07-03T22:15:00Z')),'2026-07-04');
});
test('student cannot use any preview endpoint',async()=>{
 const reply=(body,status=200)=>({body,status});
 for(const path of ['/pilot/adaptive-profile','/pilot/adaptive-generate'])assert.equal((await adaptiveRoute(path,{source:'student'},{role:'student',username:'lotta'}, {},reply)).status,403);
});
test('profile read is free of model calls; daily preview stored once for authenticated admin and reused',async()=>{
 let stored=null,calls=0,insertArgs=null;
 const db={prepare:sql=>({bind:(...args)=>({all:async()=>({results:sql.includes('coach_knowledge_documents')?knowledgeRows():[]}),first:async()=>stored,run:async()=>{insertArgs=args;stored={feedback_json:args[6],model:args[7]};return {meta:{changes:1}}}})})};
 const reply=(body,status=200)=>({body,status}),admin={role:'admin',id:'admin-test'};
 const model=async(_env,_route,_params,_system,input)=>{calls++;const goal=input.candidates[0];return {value:{...sample(),candidateId:goal.id,stage:goal.requiredStage},model:'test-model'}};
 const args=[admin,{COACH_DB:db},reply,()=>({model:'test-model'}),()=>({}),model];
 const read=await adaptiveRoute('/pilot/adaptive-profile',{source:'fixture'},...args);assert.equal(read.status,200);assert.equal(calls,0);assert.equal(read.body.exercise,null);
 const gen=await adaptiveRoute('/pilot/adaptive-generate',{source:'fixture'},...args);assert.equal(gen.status,200);assert.equal(calls,1);assert.equal(insertArgs[1],'admin-test');assert.equal(insertArgs[2],'adaptive-preview-bayern-v2');
 const repeat=await adaptiveRoute('/pilot/adaptive-generate',{source:'fixture'},...args);assert.equal(repeat.status,200);assert.equal(repeat.body.cached,true);assert.equal(calls,1);assert.equal(repeat.body.exercise.title,gen.body.exercise.title);
});
