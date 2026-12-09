// Native adaptive planning. The old student task pipeline remains active until validated.
import {loadCompetencyProfile} from './competency-profile.js';
import {loadKnowledge,buildDidacticContext,KB_VERSION} from './didactics.js';
import {ASSESSMENT_VERSION} from './didactic-assessment.js';
import {adaptivePlan,trainingHistory} from './adaptive-history.js';
export const NATIVE_PLAN_VERSION='2.0.0';
const ids=Array.from({length:15},(_,i)=>'K'+String(i+1).padStart(2,'0'));
const labels=['Aufgabe richtig verstehen','Unterschiedliche Gründe finden','Gründe verständlich erklären','Gute Beispiele und Belege nutzen','Auf Gegenargumente eingehen','Wichtige und weniger wichtige Gründe vergleichen','Eine eigene Meinung begründen','Den Text sinnvoll aufbauen','Gedanken gut verbinden','Klar und passend schreiben','Richtig schreiben','Material und Quellen richtig nutzen','Argumente in fremden Texten verstehen','Texte verbessern und Gelerntes anwenden','Fachwissen für die eigene Meinung nutzen'];
const gradeOk=g=>Number.isInteger(g)&&g>=8&&g<=13;
const keyOk=k=>typeof k==='string'&&/^(?:[0-9]|1[0-3])-[0-2]$/.test(k);
const stages=['Erkennen','Korrigieren','Anwenden','Transfer'];
const band=p=>p===0?0:p<50?1:p<75?2:p<90?3:4;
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
  out.push({id:c.id+':rating:g'+profile.grade,ability:c.id,label:labels[ids.indexOf(c.id)],kind:'rating',score:c.score,count,priority,evidence:weak.map(x=>({key:x.key,topic:x.topic,at:x.at,quote:x.quote,diagnosis:x.reason,points:x.points,nextAction:x.nextAction||null,assistance:x.assistance,source:x.source||'native'}))});
 }
 return out.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
// Only known unassisted first drafts in new regular tasks can confirm transfer.
// The old progression engine consumes 0–4 compatibility levels; the native scores remain 0–100.
export function nativeTransfer(profile){
 const byTask=new Map();
 for(const c of profile.competencies||[]){
  if(!ids.includes(c.id))continue;
  for(const x of c.history||[]){
   if(!keyOk(x.key)||x.assistance!=='none_recorded'||!Number.isInteger(x.points)||x.points<0||x.points>100||!x.at||x.source==='historical')continue;
   // For language/argumentation transfer, a planning exercise alone does not count.
   if(x.planning&&['K03','K04','K05','K09','K10','K11','K13','K14','K15'].includes(c.id))continue;
   const d=byTask.get(x.key)||{key:x.key,topic:x.topic,at:x.at,planning:false,revision:false,ratings:[],patterns:null};
   d.ratings.push({id:c.id,points:band(x.points),score:x.points,quote:x.quote,reason:x.reason});byTask.set(x.key,d);
  }
 }
 return [...byTask.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.key.localeCompare(b.key));
}
export function nativePlan(profile,history=[]){
 const compatible=history.filter(h=>h.exercise?.planVersion===NATIVE_PLAN_VERSION&&h.exercise.grade===profile.grade&&h.exercise.knowledgeVersion===KB_VERSION&&h.exercise.assessmentVersion===ASSESSMENT_VERSION);
 const plan=adaptivePlan(nativeCandidates(profile),compatible,nativeTransfer(profile));
 return {...plan,candidates:plan.candidates.map(c=>({...c,requiredStage:c.previousStatus==='new'?(c.score<25?'Erkennen':c.score<50?'Korrigieren':'Anwenden'):c.requiredStage})),history:compatible};
}
export function nativeFixture(docs,grade=10){
 const competencies=docs['competencies.json'].records.map(d=>{
  const points=d.id==='K03'?[48,55,61]:d.id==='K10'?[42,45,50]:[];
  const history=points.map((p,i)=>({key:i+'-2',topic:['Schulbibliothek','Schulhof','Fahrradweg'][i],at:'2026-01-0'+(i+1)+'T10:00:00Z',points:p,quote:null,reason:d.id==='K03'?'Ein wichtiger Schritt zwischen Grund und behaupteter Wirkung fehlt.':'Der konkrete Nutzen bleibt sprachlich unklar.',nextAction:d.id==='K03'?'Erkläre genau, warum die Wirkung entsteht.':'Benenne den konkreten Vorteil.',assistance:'none_recorded',source:'fixture',planning:false}));
  return {id:d.id,label:d.name,count:history.length,score:history.length?Math.round(history.reduce((s,x,i)=>s+x.points*(i+1),0)/6):null,evidence:history.slice().reverse(),history};
 });
 return {grade,knowledgeVersion:KB_VERSION,assessmentVersion:ASSESSMENT_VERSION,competencies,firstDraftTasks:3,submittedTasks:3,legacyFirstKeys:[]};
}
export async function nativeSource(db,source,fixtureGrade=10,ownId=null){
 const docs=await loadKnowledge(db);
 if(source==='fixture'){if(!gradeOk(fixtureGrade))throw Error('Ungültige Klassenstufe.');return {profile:nativeFixture(docs,fixtureGrade),history:[],docs}}
 const target=ownId?{id:ownId}:await db.prepare("SELECT id FROM coach_users WHERE username='lotta' AND role='student'").first();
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
