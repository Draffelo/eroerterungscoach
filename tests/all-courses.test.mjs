import test from 'node:test';
import assert from 'node:assert/strict';
import {courses,courseProgress,courseRoute,validateCourseGrade} from '../backend/language-course.js';

test('eight courses contain five levels and twenty distinct exercises with valid rubrics',()=>{
 const ids=new Set(),texts=new Set();
 assert.equal(Object.keys(courses).length,8);
 for(const [id,c] of Object.entries(courses)){
  assert.equal(c.stages.length,5);const p=courseProgress([],id);
  assert.equal(p.exerciseCount,20);assert.equal(p.stages.filter(s=>s.unlocked).length,1);
  for(const s of c.stages){
   assert.equal(s.exercises.length,4);
   for(const e of s.exercises){
    assert.equal(ids.has(e.id),false);ids.add(e.id);
    assert.equal(texts.has(e.text+'|'+e.task),false);texts.add(e.text+'|'+e.task);
    assert.equal(new Set(e.criteria).size,5);
    assert.equal(e.required.length>0&&e.required.every(k=>e.criteria.includes(k)),true);
    assert.equal([e.title,e.goal,e.task,e.text,e.checks].every(v=>typeof v==='string'&&v.trim().length>0),true);
    const g=validateCourseGrade({criteria:e.criteria.map(id=>({id,points:4,reason:'Test',quote:null})),strength:'Test',improvement:'Test',example:'Test',why_example:'Test',next_step:'Test'},e,'Test');
    assert.equal(g.achieved,true);assert.equal(g.criteria.every(c=>typeof c.label==='string'),true);
   }
  }
 }
 assert.equal(ids.size,160);
});
test('all eight courses require four distinct passes before the next level',()=>{
 for(const id of Object.keys(courses)){
  const rows=courses[id].stages[0].exercises.map(e=>({stage_id:e.id,feedback_json:'{"achieved":true}'}));
  assert.equal(courseProgress([...rows.slice(0,3),rows[0]],id).stages[1].unlocked,false);
  const p=courseProgress(rows,id);assert.equal(p.stages[1].unlocked,true);assert.equal(p.stages[2].unlocked,false);
 }
});
test('aggregate course progress uses authenticated account and separates courses',async()=>{
 const reply=(body,status=200)=>({body,status});
 const rows=[{course_id:'starts-v1',stage_id:'S1',feedback_json:'{"achieved":true}'},{course_id:'argument-v1',stage_id:'A1-1',feedback_json:'{"achieved":true}'},{course_id:'daily-abilities-v1',stage_id:'S1',feedback_json:'{"achieved":true}'}];
 let bound;const db={prepare:()=>({bind:id=>{bound=id;return {all:async()=>({results:rows})}}})};
 const r=await courseRoute('/pilot/courses-progress',{}, {role:'student',moduleAccess:true,username:'authorized-student',id:'own'}, {COACH_DB:db},reply);
 assert.equal(bound,'own');assert.equal(r.status,200);assert.equal(Object.keys(r.body.courses).length,8);
 assert.equal(r.body.courses['starts-v1'].completedExercises,1);assert.equal(r.body.courses['argument-v1'].completedExercises,1);assert.equal(r.body.courses['words-v1'].completedExercises,0);
 assert.equal((await courseRoute('/pilot/courses-progress',{}, {role:'student',username:'other'}, {},reply)).status,403);
});
