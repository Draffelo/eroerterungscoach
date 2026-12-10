import test from 'node:test';
import assert from 'node:assert/strict';
import {REPORT_PROMPT_FIXES,clarifyReportTask} from '../backend/report-prompt-fixes.js';

test('all reviewed corrections preserve task identity, source text and difficulty',()=>{
 assert.equal(Object.keys(REPORT_PROMPT_FIXES).length,25);
 for(const [old,prompt] of Object.entries(REPORT_PROMPT_FIXES)){
  const task={id:'c3-l1-1',event:'e03',kind:'camp',prompt:old,materials:['Original text'],ids:[6]};
  const fixed=clarifyReportTask(task);
  assert.deepEqual(fixed,{...task,prompt});
  assert.equal(task.prompt,old);
  assert.deepEqual(clarifyReportTask(fixed),fixed);
 }
});
test('advanced follow-up stays intact',()=>{
 const old='Wähle einen passenden Anfang.';
 const suffix=' Erkläre kurz an einer Textstelle, wie du entschieden hast.';
 assert.equal(clarifyReportTask({prompt:old+suffix}).prompt,REPORT_PROMPT_FIXES[old]+suffix);
});
test('unrelated tasks and source wording stay unchanged',()=>{
 const task={prompt:'Schreibe einen Bericht.',materials:['Das war irre!']};
 assert.equal(clarifyReportTask(task),task);
 assert.equal(clarifyReportTask(null),null);
});
