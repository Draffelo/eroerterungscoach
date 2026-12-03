import test from 'node:test';
import assert from 'node:assert/strict';
import {trainingHistory,transferObservations,goalStates,adaptivePlan,validateProgression,historySummary} from '../backend/adaptive-history.js';

const e={candidateId:'words:precision',ability:'words',label:'Wortwahl',goal:'Präzise formulieren',stage:'Korrigieren',title:'Genauer schreiben',topic:'Schulbus',material:'Material A',task:'Schreibe genauer.',baseline:{keys:['old']}};
const candidate={id:e.candidateId,ability:e.ability,kind:'precision',priority:80,score:50};
const h=(day,stage,status='passed')=>({day,exercise:{...e,stage},status,passedAt:status==='passed'?day+'T10:00:00Z':null,attempts:status==='unattempted'?[]:[{feedback:{achieved:status==='passed'}}],coins:status==='passed'?10:0});
const d=(key,day,points=3,weak=false,extra={})=>({key,topic:'Neues Thema',at:day+'T12:00:00Z',revision:false,planning:false,ratings:[{id:'words',points,reason:'Diagnose'}],patterns:weak?[{category:'precision',diagnosis:'Unpräzise'}]:[],...extra});
test('successful practice advances one stage, unfinished tasks do not',()=>{
 const history=[h('2026-12-01','Korrigieren'),h('2026-12-02','Anwenden','unattempted')];
 assert.equal(adaptivePlan([candidate],history,[]).candidates[0].requiredStage,'Anwenden');
 assert.equal(adaptivePlan([candidate],[...history,h('2026-12-03','Anwenden')],[]).candidates[0].requiredStage,'Transfer');
});
test('two failed days reduce difficulty; skipped days are not failures',()=>{
 const a=[h('2026-12-01','Anwenden','attempted'),h('2026-12-02','Anwenden','unattempted'),h('2026-12-03','Anwenden','attempted')];
 assert.equal(adaptivePlan([candidate],a,[]).candidates[0].requiredStage,'Korrigieren');
});
test('transfer pass waits for independent writing; no promotion of VAS',()=>{
 const a=[h('2026-12-01','Transfer')];
 const plan=adaptivePlan([candidate],a,[d('one','2026-12-02')]);
 assert.equal(plan.goals[0].status,'awaiting');assert.equal(plan.candidates.length,0);
});
test('two clear independent observations confirm transfer, regardless of old candidate score',()=>{
 const a=[h('2026-12-01','Transfer')];
 const plan=adaptivePlan([candidate],a,[d('one','2026-12-02'),d('two','2026-12-03')]);
 assert.equal(plan.goals[0].status,'confirmed');assert.equal(plan.candidates.length,0);
});
test('old tasks, plans, revisions, duplicates and unrelated ratings do not prove transfer',()=>{
 const a=[h('2026-12-01','Transfer')];
 const observations=[d('old','2026-12-02'),d('before','2026-11-30'),d('rev','2026-12-02',4,false,{revision:true}),d('plan','2026-12-02',4,false,{planning:true}),d('unrelated','2026-12-02',4,false,{ratings:[{id:'argument',points:4}]}),d('one','2026-12-02'),d('one','2026-12-02')];
 assert.equal(goalStates(a,observations)[0].observations.length,1);assert.equal(goalStates(a,observations)[0].status,'awaiting');
});
test('ambiguous absence of a language pattern is not proof; repeated weak texts reopen training',()=>{
 const a=[h('2026-12-01','Transfer')];
 assert.equal(goalStates(a,[d('one','2026-12-02',2),d('two','2026-12-03',2)])[0].status,'awaiting');
 const plan=adaptivePlan([candidate],a,[d('one','2026-12-02',2,true),d('two','2026-12-03',2,true)]);
 assert.equal(plan.goals[0].status,'repeat');assert.equal(plan.candidates[0].requiredStage,'Anwenden');
});
test('confirmed goal reopens only after recurrent weaknesses',()=>{
 const a=[h('2026-12-01','Transfer')],obs=[d('one','2026-12-02'),d('two','2026-12-03'),d('three','2026-12-04',2,true)];
 assert.equal(goalStates(a,obs)[0].status,'confirmed');
 assert.equal(goalStates(a,[...obs,d('four','2026-12-05',2,true)])[0].status,'repeat');
});
test('ongoing goal is prioritized; duplicate exercise and incorrect stage rejected',()=>{
 const a=[h('2026-12-01','Korrigieren')],other={id:'argument:rating',ability:'argument',kind:'rating',priority:100,score:30};
 const plan=adaptivePlan([other,candidate],a,[]);
 assert.equal(plan.candidates.length,1);assert.equal(plan.candidates[0].id,candidate.id);
 assert.throws(()=>validateProgression({...e,stage:'Erkennen'},plan.candidates,a));
 assert.throws(()=>validateProgression({...e,stage:'Anwenden'},plan.candidates,a));
 assert.equal(validateProgression({...e,stage:'Anwenden',material:'Neuer Text',topic:'Sport'},plan.candidates,a).stage,'Anwenden');
});
test('history joins only individual tasks, counts coins once per day, keeps expired items',()=>{
 const rows=[{id:'t1',course_id:'adaptive-daily-v1',stage_id:'2026-12-01',created_at:'2026-12-01T09:00:00Z',feedback_json:JSON.stringify(e)},{id:'t2',course_id:'adaptive-daily-v1',stage_id:'2026-12-02',created_at:'2026-12-02T09:00:00Z',feedback_json:JSON.stringify(e)},...['a','b'].map(id=>({id,course_id:'adaptive-attempt-v1',stage_id:'2026-12-01',created_at:'2026-12-01T10:00:00Z',answer:'Antwort',feedback_json:'{"achieved":true}'})),{id:'x',course_id:'starts-v1',stage_id:'2026-12-01',feedback_json:'{"achieved":true}'}];
 const a=trainingHistory(rows),summary=historySummary(a,goalStates(a,[]),'2026-12-03');
 assert.equal(a.length,2);assert.equal(summary.counts.coins,10);assert.equal(summary.counts.expired,1);assert.equal(summary.items[0].status,'expired');assert.equal(summary.items[1].attempts.length,2);
});
