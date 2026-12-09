import {knowledgeRows} from './knowledge-fixture.mjs';
import {bayernRoute} from '../backend/bayern-workshop.js';
// Run from the repository root with Node.js 22+: node --test tests/paragraph.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGrade,validateExpert,paragraphRoute,comparisonExamples} from '../backend/paragraph.js';
const weights={ideas:20,logic:30,evidence:20,structure:15,style:10,accuracy:5};
const answer='Ein ruhiger Lernort kann konzentriertes Arbeiten erleichtern.';
function grade(points=[20,28,20,15,10,5]){return {criteria:Object.keys(weights).map((id,i)=>({id,points:points[i],reason:'Testbegründung',quote:'ruhiger Lernort'})),strengths:[{text:'Konkreter Gedanke',quote:'ruhiger Lernort'}],improvements:[],language_errors:[],style_suggestions:[],next_step:'',revision_task:null,revision_comparison:null}}
test('weighted total and boundary',()=>{assert.equal(validateGrade(grade(),weights,answer).total,98);assert.equal(validateGrade(grade([20,20,20,15,10,5]),weights,answer).total,90);assert.equal(validateGrade(grade([0,0,0,0,0,0]),weights,answer).total,0)});
test('reject duplicate, missing, fractional, excessive or invented evidence',()=>{for(const modify of [v=>v.criteria[1].id='ideas',v=>v.criteria.pop(),v=>v.criteria[1].points=30.5,v=>v.criteria[1].points=31,v=>v.criteria[1].quote='nicht enthalten',v=>v.language_errors=[{quote:'erfunden',correction:'anders',category:'grammar',explanation:'Test'}],v=>v.style_suggestions=[{quote:'ruhiger Lernort',alternative:'ruhiger Lernort',reason:'Test'}]]){const v=grade();modify(v);assert.throws(()=>validateGrade(v,weights,answer))}});
test('revision comparison only when previous answer exists',()=>{assert.throws(()=>validateGrade(grade(),weights,answer,true));const v=grade();v.revision_comparison={changes:['Test'],remaining:''};assert.equal(validateGrade(v,weights,answer,true).total,98);assert.throws(()=>validateGrade(v,weights,answer,false))});
test('expert can offer equivalent style, but must preserve idea',()=>{const v={mode:'alternative',text:'Test',why:['Wirkung'],preserves_student_idea:true};assert.equal(validateExpert(v).mode,'alternative');assert.throws(()=>validateExpert({...v,preserves_student_idea:false}))});
test('pilot denied for students before database access',async()=>{const r=await paragraphRoute('/pilot/catalog',{}, {role:'student'}, {},(body,status=200)=>({body,status}),null,null);assert.equal(r.status,403)});
test('current Bayern catalog does not expose reference features or internal prompts',async()=>{
 const db={prepare:()=>({bind:()=>({all:async()=>({results:knowledgeRows()})})})};
 const r=await bayernRoute('/pilot/bayern-catalog',{}, {role:'admin',id:'a'},{COACH_DB:db},(body,status=200)=>({body,status}));
 assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.kbVersion,'2.0.0');assert.ok(r.body.tasks.length);assert.ok(!JSON.stringify(r.body).includes('SECRET'));
});

test('retired pilot catalog returns its documented replacement for every old package request',async()=>{
 for(const p of [{},{packageVersion:'1.0'},{packageVersion:'1.1'},{packageVersion:'9.0'}]){
  const r=await paragraphRoute('/pilot/catalog',p,{role:'admin'},{},(body,status)=>({body,status}));
  assert.equal(r.status,410);assert.match(r.body.error,/Didaktik Bayern/);
 }
});

test('v1.2 expression points derive from five distinct dimensions',()=>{const weights={ideas:15,logic:30,evidence:15,structure:15,style:20,accuracy:5};const ids=['precision','vocabulary','syntax','connections','register'];const mk=()=>({...grade(),criteria:Object.keys(weights).map(id=>({id,points:weights[id],reason:'Test',quote:null})),style_profile:ids.map(id=>({id,points:2,reason:'Test',quote:null}))});const v=validateGrade(mk(),weights,answer,false,true);assert.equal(v.total,90);assert.equal(v.criteria.find(x=>x.id==='style').points,10);for(const mutate of [x=>x.style_profile.pop(),x=>x.style_profile[1].id='precision',x=>x.style_profile[0].points=5,x=>x.style_profile[0].quote='erfunden']){const x=mk();mutate(x);assert.throws(()=>validateGrade(x,weights,answer,false,true))}});

test('1.3 comparison anchors cannot duplicate test answers',()=>{const weights={ideas:15,logic:30,evidence:15,structure:15,style:20,accuracy:5};const style_points={precision:3,vocabulary:3,syntax:3,connections:3,register:3};const mk=i=>({task:'Anderes Thema',answer:'Vergleich '+i,explanation:'Test',criterion_points:{ideas:12,logic:22,evidence:12,structure:12,style:15,accuracy:5},style_points});const pkg={comparison_examples:{EX017:[mk(1),mk(2),mk(3)]},calibration:{cases:[{answer:'Unabhängiger Test'}]}};assert.equal(comparisonExamples(pkg,'EX017',weights).length,3);pkg.calibration.cases[0].answer='  Vergleich   1 ';assert.throws(()=>comparisonExamples(pkg,'EX017',weights));pkg.calibration.cases=[];pkg.comparison_examples.EX017[0].criterion_points.style=20;assert.throws(()=>comparisonExamples(pkg,'EX017',weights))});
