// Deterministic adaptive progression; exercise success never changes the VAS.
export const stages=['Erkennen','Korrigieren','Anwenden','Transfer'];
const order=(a,b)=>String(a.at||'').localeCompare(String(b.at||''))||String(a.key||'').localeCompare(String(b.key||''));
const parsed=r=>JSON.parse(r.feedback_json);
export function trainingHistory(rows){
 const attempts=new Map();
 for(const r of rows.filter(r=>r.course_id==='adaptive-attempt-v1').sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at))||String(a.id).localeCompare(String(b.id)))){
  const group=attempts.get(r.stage_id)||[];group.push({id:r.id,at:r.created_at,answer:r.answer,feedback:parsed(r)});attempts.set(r.stage_id,group);
 }
 return rows.filter(r=>r.course_id==='adaptive-daily-v1').map(r=>{
  const e=parsed(r),a=attempts.get(r.stage_id)||[],passed=a.find(x=>x.feedback.achieved===true);
  return {day:r.stage_id,createdAt:r.created_at,exercise:e,attempts:a,passedAt:passed?.at||null,status:passed?'passed':a.length?'attempted':'unattempted',coins:passed?10:0};
 }).sort((a,b)=>a.day.localeCompare(b.day));
}
const candidateId=e=>e.candidateId||e.ability+':rating';
// Only first, independent regular writing attempts, with a relevant diagnosis, count.
export function transferObservations(e,passedAt,diagnoses){
 if(!passedAt)return [];
 const kind=candidateId(e).split(':')[1],known=new Set((e.baseline?.keys||[]).concat((e.evidence||[]).map(x=>x.key)));
 const eligible=diagnoses.filter(d=>!d.planning&&!d.revision&&d.at>passedAt&&!known.has(d.key)&&d.ratings?.some(r=>r.id===e.ability&&Number.isInteger(r.points)));
 const unique=[...new Map(eligible.sort(order).map(d=>[d.key,d])).values()];
 return unique.flatMap(d=>{
  const r=d.ratings.find(x=>x.id===e.ability);
  if(kind!=='rating'&&!Array.isArray(d.patterns))return [];
  const pattern=kind==='rating'?null:d.patterns.find(p=>p.category===kind);
  // A low general skill rating without the specific pattern is inconclusive, not success.
  const outcome=kind==='rating'?(r.points>=3?'clear':'weak'):pattern?'weak':r.points>=3?'clear':'uncertain';
  return [{key:d.key,topic:d.topic,at:d.at,outcome,points:Number.isInteger(r.score)?r.score:r.points,quote:pattern?.quote||r.quote||null,reason:pattern?.diagnosis||r.reason}];
 });
}
export function goalStates(history,diagnoses){
 const groups=new Map();
 for(const h of history){const id=candidateId(h.exercise);if(!id)continue;const g=groups.get(id)||[];g.push(h);groups.set(id,g)}
 return [...groups].map(([id,items])=>{
  const attempted=items.filter(h=>h.status!=='unattempted'),last=attempted.at(-1),pass=attempted.filter(h=>h.passedAt).at(-1);
  const recent=transferObservations(pass?.exercise||items.at(-1).exercise,pass?.passedAt,diagnoses);
  const decisive=recent.filter(x=>x.outcome!=='uncertain');
  // Two consecutive independent positive observations; two subsequent weaknesses reopen a goal.
  let confirmedAt=null,clearRun=0,weakAfter=0;
  for(const x of decisive){
   if(x.outcome==='clear'){clearRun++;if(clearRun>=2){confirmedAt=x.at;weakAfter=0}}
   else{clearRun=0;if(confirmedAt)weakAfter++}
  }
  const confirmed=!!confirmedAt&&weakAfter<2;
  const lastTwo=decisive.slice(-2);
  const repeated=lastTwo.length===2&&lastTwo.every(x=>x.outcome==='weak')||decisive.slice(-5).filter(x=>x.outcome==='weak').length>=2;
  const latestLevel=Math.max(0,stages.indexOf(last?.exercise.stage||items.at(-1).exercise.stage));
  let nextLevel=latestLevel,status='practicing';
  if(confirmed)status='confirmed';
  else if(pass&&last?.status==='passed'){
   if(repeated||weakAfter>=2){nextLevel=Math.max(0,latestLevel-1);status='repeat'}
   else if(latestLevel===3){status='awaiting';nextLevel=3}
   else nextLevel=latestLevel+1;
  }else if(last?.status==='attempted'){
   const failures=attempted.slice(-2);
   if(failures.length===2&&failures.every(h=>h.status==='attempted'&&h.exercise.stage===last.exercise.stage))nextLevel=Math.max(0,latestLevel-1);
  }else if(!last){nextLevel=Math.max(0,stages.indexOf(items.at(-1).exercise.stage))}
  return {id,ability:items.at(-1).exercise.ability,label:items.at(-1).exercise.label,goal:items.at(-1).exercise.goal,status,nextStage:stages[nextLevel],lastStage:stages[latestLevel],lastDay:items.at(-1).day,lastAttemptDay:last?.day||null,passedCount:items.filter(h=>h.status==='passed').length,attemptedCount:attempted.length,confirmedAt:confirmed?confirmedAt:null,observations:recent,passDay:pass?.day||null};
 });
}
export function adaptivePlan(candidates,history,diagnoses){
 const goals=goalStates(history,diagnoses),byId=new Map(goals.map(g=>[g.id,g]));
 let available=candidates.filter(c=>!['confirmed','awaiting'].includes(byId.get(c.id)?.status)).map(c=>{
  const g=byId.get(c.id);
  return {...c,requiredStage:g?.nextStage||(c.score!==null&&c.score<=25?'Erkennen':'Korrigieren'),previousStatus:g?.status||'new',priority:c.priority+(c.kind==='rating'?0:5)};
 });
 const ongoing=available.filter(c=>byId.get(c.id)?.lastAttemptDay).sort((a,b)=>byId.get(b.id).lastAttemptDay.localeCompare(byId.get(a.id).lastAttemptDay)||b.priority-a.priority);
 // Continue a practiced goal rather than randomly changing it every day.
 if(ongoing.length)available=available.filter(c=>c.id===ongoing[0].id);
 return {candidates:available.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id)),goals};
}
const norm=v=>String(v||'').toLocaleLowerCase('de-DE').replace(/[\s\p{P}]+/gu,' ').trim();
export function validateProgression(e,candidates,history){
 const c=candidates.find(x=>x.id===e.candidateId);
 if(!c||e.stage!==c.requiredStage)throw Error('Übungsstufe stimmt nicht mit dem Lernplan überein.');
 if(history.some(h=>norm(h.exercise.material)===norm(e.material)||norm(h.exercise.task)===norm(e.task)&&norm(h.exercise.topic)===norm(e.topic)))throw Error('Diese Übung wurde bereits gestellt.');
 return e;
}
export function historySummary(history,goals,today,offset=0){
 return {counts:{generated:history.length,passed:history.filter(h=>h.status==='passed').length,attempted:history.filter(h=>h.status==='attempted').length,expired:history.filter(h=>h.day<today&&h.status==='unattempted').length,coins:history.reduce((s,h)=>s+h.coins,0)},goals,nextOffset:offset+30<history.length?offset+30:null,items:history.slice().reverse().slice(offset,offset+30).map(h=>({day:h.day,title:h.exercise.title,label:h.exercise.label,goal:h.exercise.goal,stage:h.exercise.stage,topic:h.exercise.topic,material:h.exercise.material,task:h.exercise.task,status:h.status==='unattempted'?(h.day===today?'open':'expired'):h.status,coins:h.coins,attempts:h.attempts.map(a=>({at:a.at,answer:a.answer,feedback:a.feedback}))}))};
}
