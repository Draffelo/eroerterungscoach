// Native adaptive planning. The old student task pipeline remains active until validated.
import {loadCompetencyProfile} from './competency-profile.js';
import {loadKnowledge,buildDidacticContext,KB_VERSION} from './didactics.js';
import {ASSESSMENT_VERSION} from './didactic-assessment.js';
import {trainingHistory} from './adaptive-history.js';
export const NATIVE_PLAN_VERSION='2.0.0';
const ids=Array.from({length:15},(_,i)=>'K'+String(i+1).padStart(2,'0'));
const labels=['Aufgabe richtig verstehen','Unterschiedliche Gründe finden','Gründe verständlich erklären','Gute Beispiele und Belege nutzen','Auf Gegenargumente eingehen','Wichtige und weniger wichtige Gründe vergleichen','Eine eigene Meinung begründen','Den Text sinnvoll aufbauen','Gedanken gut verbinden','Klar und passend schreiben','Richtig schreiben','Material und Quellen richtig nutzen','Argumente in fremden Texten verstehen','Texte verbessern und Gelerntes anwenden','Fachwissen für die eigene Meinung nutzen'];
const gradeOk=g=>Number.isInteger(g)&&g>=8&&g<=13;
const keyOk=k=>typeof k==='string'&&/^(?:[0-9]|1[0-3])-[0-2]$/.test(k);
const stages=['Erkennen','Korrigieren','Anwenden','Transfer'];
export function nativeCandidates(profile){
 if(!gradeOk(profile?.grade)||profile.knowledgeVersion!==KB_VERSION||profile.assessmentVersion!==ASSESSMENT_VERSION)throw Error('Kein kompatibles Kompetenzprofil.');
 const out=[];
 for(const c of profile.competencies||[]){
  if(!ids.includes(c.id)||!Number.isInteger(c.score)||c.score<0||c.score>=75||!Array.isArray(c.evidence))continue;
  const weak=[...new Map(c.evidence.filter(x=>keyOk(x.key)&&Number.isInteger(x.points)&&x.points>=0&&x.points<75&&x.assistance!=='help_recorded'&&x.assistance!=='revision').map(x=>[x.key,x])).values()];
  if(weak.length<2)continue;
  const count=new Set(c.evidence.filter(x=>keyOk(x.key)).map(x=>x.key)).size;
  if(count<weak.length)continue;
  const priority=Math.round(100*(.6*(1-c.score/100)+.4*weak.length/count));
  out.push({id:c.id+':rating:g'+profile.grade,ability:c.id,label:labels[ids.indexOf(c.id)],kind:'rating',score:c.score,count,priority,evidence:weak.map(x=>({key:x.key,topic:x.transferTopic||x.topic,at:x.at,quote:x.quote,diagnosis:x.reason,points:x.points,nextAction:x.nextAction||null,assistance:x.assistance,source:x.source||'native'}))});
 }
 return out.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
// Transfer is checked separately from rewards and the rolling profile.
export function nativeTransfer(profile){
 const byTask=new Map();
 for(const c of profile.competencies||[]){
  if(!ids.includes(c.id))continue;
  for(const x of c.history||[]){
   if(!keyOk(x.key)||x.assistance!=='none_recorded'||x.transferEligible!==true||x.planning||x.source!=='native'||!x.topicGroup||!Number.isInteger(x.points)||x.points<0||x.points>100||!Number.isFinite(Date.parse(x.at)))continue;
   const d=byTask.get(x.key)||{key:x.key,topic:x.transferTopic||x.topic,topicGroup:x.topicGroup,at:x.at,ratings:[]};
   d.ratings.push({id:c.id,points:x.points,quote:x.quote,reason:x.reason});byTask.set(x.key,d);
  }
 }
 return [...byTask.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.key.localeCompare(b.key));
}
function transferState(passes,fallback,diagnoses){
 let known=new Set(),anchor=null,confirmedAt=null,relapsed=false,cycle=0;
 const seen=new Set(),positive=new Set(),negative=new Set(),observations=[];
 const events=[...passes.map(h=>({at:h.passedAt,pass:h.exercise})),...diagnoses.map(d=>({at:d.at,diagnosis:d}))].sort((a,b)=>a.at.localeCompare(b.at)||Number(!!b.pass)-Number(!!a.pass));
 for(const event of events){
  if(event.pass){
   // Further successful practice must not erase already demonstrated transfer.
   // A new practice cycle starts only after repeated weakness or before the first proof.
   if(!anchor||negative.size>=2||relapsed){
    anchor=event.at;cycle++;confirmedAt=null;relapsed=false;positive.clear();negative.clear();
    known=new Set([...(event.pass.baseline?.keys||[]),...(event.pass.evidence||[]).map(x=>x.key)]);
   }
   continue;
  }
  const d=event.diagnosis;
  if(!anchor||d.at<=anchor||known.has(d.key)||seen.has(d.key))continue;
  const r=d.ratings.find(x=>x.id===fallback.ability);if(!r)continue;seen.add(d.key);
  const outcome=r.points>=75?'clear':'weak';
  observations.push({key:d.key,topic:d.topic,topicGroup:d.topicGroup,at:d.at,outcome,points:r.points,quote:r.quote,reason:r.reason,cycle});
  if(outcome==='clear'){
   negative.clear();positive.add(d.topicGroup);
   if(positive.size>=2){confirmedAt=d.at;relapsed=false}
  }else{
   positive.clear();negative.add(d.topicGroup);
   if(negative.size>=2){if(confirmedAt)relapsed=true;confirmedAt=null}
  }
 }
 return {observations,confirmedAt,relapsed,repeat:negative.size>=2,progress:confirmedAt?2:Math.min(positive.size,2),weakTopics:negative.size,cycle};
}
export function nativeGoalStates(history,diagnoses){
 const groups=new Map();
 for(const h of history){const g=groups.get(h.exercise.candidateId)||[];g.push(h);groups.set(h.exercise.candidateId,g)}
 return [...groups].map(([id,items])=>{
  items=items.slice().sort((a,b)=>a.day.localeCompare(b.day));
  const attempted=items.filter(h=>h.status!=='unattempted'),last=attempted.at(-1),latest=items.at(-1),pass=attempted.filter(h=>h.passedAt).at(-1);
  const t=transferState(attempted.filter(h=>h.passedAt),latest.exercise,diagnoses),level=Math.max(0,stages.indexOf((last||latest).exercise.stage));
  let next=level,status='practicing';
  if(t.confirmedAt)status='confirmed';
  else if(t.repeat||t.relapsed){status='repeat';next=Math.max(0,level-1)}
  else if(last?.status==='passed'){if(level===3)status='awaiting';else next=level+1}
  else if(last?.status==='attempted'){
   const failures=attempted.slice(-2);
   if(failures.length===2&&failures.every(h=>h.status==='attempted'&&h.exercise.stage===last.exercise.stage)){next=Math.max(0,level-1);status='repeat'}
  }
  return {id,ability:latest.exercise.ability,label:latest.exercise.label,goal:latest.exercise.goal,status,nextStage:stages[next],lastStage:stages[level],lastDay:latest.day,lastAttemptDay:last?.day||null,passedCount:items.filter(h=>h.status==='passed').length,attemptedCount:attempted.length,confirmedAt:t.confirmedAt,observations:t.observations,passDay:pass?.day||null,transferProgress:t.progress,transferRequired:2,weakTopics:t.weakTopics,transferCycle:t.cycle,relapsed:t.relapsed,planVersion:NATIVE_PLAN_VERSION};
 });
}
export function nativePlan(profile,history=[]){
 const compatible=history.filter(h=>h.exercise?.planVersion===NATIVE_PLAN_VERSION&&h.exercise.grade===profile.grade&&h.exercise.knowledgeVersion===KB_VERSION&&h.exercise.assessmentVersion===ASSESSMENT_VERSION);
 const goals=nativeGoalStates(compatible,nativeTransfer(profile)),byId=new Map(goals.map(g=>[g.id,g]));
 const candidates=nativeCandidates(profile);
 // Continue an established training goal even if its rolling mean has risen above 75:
 // only actual transfer observations or completion of all stages may pause it.
 for(const g of goals){
  if(['confirmed','awaiting'].includes(g.status)||candidates.some(c=>c.id===g.id)||!g.lastAttemptDay)continue;
  const last=compatible.filter(h=>h.exercise.candidateId===g.id).at(-1)?.exercise;
  const c=profile.competencies.find(x=>x.id===g.ability);
  if(!last||!c||!Number.isInteger(c.score))continue;
  // Rebuild earlier evidence from the current profile, not deleted or reset tasks.
  const weak=[...new Map((c.history||[]).filter(x=>keyOk(x.key)&&Number.isInteger(x.points)&&x.points>=0&&x.points<75&&x.assistance!=='help_recorded'&&x.assistance!=='revision').map(x=>[x.key,x])).values()].slice(-5);
  if(weak.length<2)continue;
  const evidence=weak.map(x=>({key:x.key,topic:x.transferTopic||x.topic,at:x.at,quote:x.quote,diagnosis:x.reason,points:x.points,nextAction:x.nextAction||null,source:x.source||'native',assistance:x.assistance}));

  candidates.push({id:g.id,ability:g.ability,label:g.label,kind:'rating',score:c.score,count:Math.max(c.count,evidence.length),priority:50,evidence,continuing:true});
 }
 let available=candidates.filter(c=>!['confirmed','awaiting'].includes(byId.get(c.id)?.status)).map(c=>{
  const g=byId.get(c.id);return {...c,requiredStage:g?.nextStage||(c.score<25?'Erkennen':c.score<50?'Korrigieren':'Anwenden'),previousStatus:g?.status||'new'};
 });
 const ongoing=available.filter(c=>byId.get(c.id)?.lastAttemptDay).sort((a,b)=>byId.get(b.id).lastAttemptDay.localeCompare(byId.get(a.id).lastAttemptDay)||b.priority-a.priority);
 if(ongoing.length)available=available.filter(c=>c.id===ongoing[0].id);
 return {candidates:available.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id)),goals,history:compatible};
}
export function nativeFixture(docs,grade=10){
 const competencies=docs['competencies.json'].records.map(d=>{
  const points=d.id==='K03'?[48,55,61]:d.id==='K10'?[42,45,50]:[];
  const history=points.map((p,i)=>({key:i+'-2',topic:['Schulbibliothek','Schulhof','Fahrradweg'][i],at:'2026-01-0'+(i+1)+'T10:00:00Z',points:p,quote:null,reason:d.id==='K03'?'Ein wichtiger Schritt zwischen Grund und behaupteter Wirkung fehlt.':'Der konkrete Nutzen bleibt sprachlich unklar.',nextAction:d.id==='K03'?'Erkläre genau, warum die Wirkung entsteht.':'Benenne den konkreten Vorteil.',assistance:'none_recorded',source:'fixture',planning:false,topicGroup:'fixture-'+i,transferEligible:false}));
  return {id:d.id,label:d.name,count:history.length,score:history.length?Math.round(history.reduce((s,x,i)=>s+x.points*(i+1),0)/6):null,evidence:history.slice().reverse(),history};
 });
 return {grade,knowledgeVersion:KB_VERSION,assessmentVersion:ASSESSMENT_VERSION,competencies,firstDraftTasks:3,submittedTasks:3,legacyFirstKeys:[]};
}
export async function nativeSource(db,source,fixtureGrade=10,ownId=null){
 const docs=await loadKnowledge(db);
 if(source==='fixture'){if(!gradeOk(fixtureGrade))throw Error('Ungültige Klassenstufe.');return {profile:nativeFixture(docs,fixtureGrade),history:[],docs}}
 const target=ownId?{id:ownId}:await db.prepare("SELECT id FROM coach_users WHERE role='student' AND id IN (SELECT p.user_id FROM coach_writing_profiles p,json_each(p.modules) m WHERE m.value='argument') ORDER BY created_at,id LIMIT 1").first();
 if(!target)return null;
 const profile=await loadCompetencyProfile(db,target.id);
 if(profile.gradeSource==='default')throw Error('Bitte zuerst die Klassenstufe im Schülerprofil speichern.');
 const rows=(await db.prepare('SELECT * FROM coach_language_course_attempts WHERE user_id=? ORDER BY created_at,id').bind(target.id).all()).results;
 return {profile,history:trainingHistory(rows),docs};
}
const tags={K01:[],K02:['begruenden'],K03:['begruenden'],K04:['begruenden'],K05:['gegenposition'],K06:['urteil'],K07:['urteil'],K08:['dialektisch'],K09:['einstieg'],K10:['sprache'],K11:['norm'],K12:['material'],K13:['material'],K14:[],K15:['begruenden']};
export function nativeGenerationContext(docs,profile,candidate){
 if(!ids.includes(candidate.ability)||!stages.includes(candidate.requiredStage))throw Error('Ungültiges Trainingsziel.');
 return buildDidacticContext(docs,{grade:profile.grade,competencyIds:[candidate.ability],taskTags:['training',...tags[candidate.ability]],purpose:'generation'});
}
export function attachNativeMetadata(e,profile,candidate,context){
 if(e.candidateId!==candidate.id||e.stage!==candidate.requiredStage||context.grade!==profile.grade||context.kb_version!==KB_VERSION||context.targets.length!==1||context.targets[0].id!==candidate.ability)throw Error('Aufgabe passt nicht zum Kompetenzziel.');
 return {...e,grade:profile.grade,knowledgeVersion:KB_VERSION,assessmentVersion:ASSESSMENT_VERSION,planVersion:NATIVE_PLAN_VERSION,competencyId:candidate.ability,sourceIds:context.sources.map(s=>s.id),baseline:{keys:[...new Set(profile.competencies.flatMap(c=>(c.history||[]).map(x=>x.key)))],score:candidate.score,assessed:candidate.count,weak:candidate.evidence.length,recordedAt:new Date().toISOString()}};
}

export function nativeAssessmentContext(docs,e,{image=false}={}){
 if(e?.planVersion!==NATIVE_PLAN_VERSION||e.knowledgeVersion!==KB_VERSION||e.assessmentVersion!==ASSESSMENT_VERSION||!gradeOk(e.grade)||!ids.includes(e.competencyId)||e.ability!==e.competencyId||!stages.includes(e.stage)||!Array.isArray(e.criteria)||e.criteria.length<3||e.criteria.length>5||!e.criteria.some(x=>x.core===true))throw Error('Gespeicherte Aufgabenrubrik ist nicht kompatibel.');
 const id=e.competencyId,taskTags=['training',...tags[id],...(image?['handschrift']:[])];
 const task={id:'adaptive-'+id,student_task:e.task,topic:e.topic,form:'Individuelle Kurzaufgabe',planning:false,competency_ids:[id],task_tags:taskTags,materials:[{id:'M1',label:e.topic,access:'inline',text:e.material}],adaptive_stage:e.stage,adaptive_criteria:e.criteria.map(({id,label,expectation,core})=>({id,label,expectation,core})),goal:e.goal};
 return {...buildDidacticContext(docs,{grade:e.grade,competencyIds:[id],taskTags,purpose:'assessment'}),task,weights:{[id]:100},assessment_version:ASSESSMENT_VERSION};
}
export function nativeAdaptiveFeedback(f,e){
 const r=f.competencyRatings?.find(x=>x.competency_id===e.competencyId);
 const score=f.qualityScore;
 if(!r||!Number.isInteger(score)||score<0||score>100||r.points!==score||!['beobachtet','nicht_gezeigt'].includes(r.status))throw Error('Die Zielkompetenz konnte nicht sicher bewertet werden. Bitte erneut versuchen.');
 const achieved=f.passed===true&&score>=80;
 return {...f,total:score,max:100,achieved,criteria:[{id:r.competency_id,label:e.label,points:score,max:100,reason:r.reason,quote:r.quote,core:true}],strength:f.strength,improvement:f.improve||(!achieved?'Prüfe noch einmal, ob alle Anforderungen erfüllt sind.':'Gut gemacht.'),next_step:r.next_action||f.question||f.improve||'Wende das Gelernte bei der nächsten Aufgabe an.',planVersion:NATIVE_PLAN_VERSION};
}
