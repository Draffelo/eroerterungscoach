import {historicalResults,orderedSubmissions,taskFor} from './historical-diagnosis.js';
export {orderedSubmissions};
// Read-only longitudinal profile, derived from the exact daily assessment, never from stars.
import {loadKnowledge,KB_VERSION} from './didactics.js';
import {ASSESSMENT_VERSION} from './didactic-assessment.js';
import {dailyCurriculum} from './daily-curriculum.js';
export const PROFILE_VERSION='competency-profile-v1';
const ids=Array.from({length:15},(_,i)=>'K'+String(i+1).padStart(2,'0'));
const validGrade=g=>Number.isInteger(g)&&g>=8&&g<=13;
const validKey=k=>/^(?:[0-9]|1[0-3])-[0-2]$/.test(k);
const timestamp=a=>typeof a?.at==='string'&&Number.isFinite(Date.parse(a.at))?new Date(a.at).toISOString():null;
const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
export function isNativeAssessment(f){
 return f?.assessmentVersion===ASSESSMENT_VERSION&&f.knowledgeVersion===KB_VERSION&&validGrade(f.grade)&&Array.isArray(f.competencyRatings);
}
export function nativeRatings(a,grade){
 const f=a?.feedback;
 if(!isNativeAssessment(f)||f.grade!==grade||f.readable===false||!text(a.answer,6000))return [];
 const seen=new Set(),out=[];
 for(const x of f.competencyRatings){
  const id=x?.competency_id;
  if(!ids.includes(id)||seen.has(id)||!text(x.reason,1500))continue;
  if(!Number.isInteger(x.points)||x.points<0||x.points>100)continue;
  if(x.status==='beobachtet'){
   const bands=[[1,24],[25,49],[50,74],[75,89],[90,100]];
   if(!Number.isInteger(x.level)||x.level<1||x.level>5||x.points<bands[x.level-1][0]||x.points>bands[x.level-1][1]||!text(x.quote,1000)||!a.answer.includes(x.quote))continue;
  }else if(x.status!=='nicht_gezeigt'||x.points!==0||x.level!==null||x.quote!==null)continue;
  seen.add(id);out.push({id,points:x.points,level:x.level,status:x.status,quote:x.quote,reason:x.reason,nextAction:text(x.next_action,1500)?x.next_action:null});
 }
 return out;
}
function taskMeta(state,key,a){
 const [day,part]=key.split('-').map(Number);
 const version=a.guideVersion==='quality-v1'?'quality':a.guideVersion==='original'?'new':a.guideVersion==='legacy'?'legacy':state.curriculumDays?.[day]==='new'?'new':'legacy';
 const d=dailyCurriculum[version][day];
 return {key,day:day+1,part:part+1,topic:d.topic,taskVersion:version,planning:!!d.tasks[part].planning};
}
// The six workshop days are one topic, not six independent transfer contexts.
const topicGroups={legacy:['phone','transport','uniform','start','social','homework','ai','food','sport','helmet','mixed','phone','returns','transport'],new:['phone','transport','uniform','start','social','homework','ai','returns','returns','returns','returns','returns','returns','transport']};
function transferMeta(state,key,a,meta){
 const group=(meta.taskVersion==='legacy'?topicGroups.legacy:topicGroups.new)[meta.day-1];
 let task=null;try{task=taskFor(state,key,a)}catch{}
 const revisionTask=meta.taskVersion==='legacy'?['7-2','9-2','10-0','10-1','10-2','11-2','12-0'].includes(key):key==='12-2';
 const at=timestamp(a);
 let priorHelp=false;
 for(const [k,e] of Object.entries(state.data||{})){
  if(k===key||!validKey(k))continue;
  const prev=orderedSubmissions(e)[0],prevAt=timestamp(prev);
  if(!prev||!prevAt||!at||prevAt>=at)continue;
  const pm=taskMeta(state,k,prev),pg=(pm.taskVersion==='legacy'?topicGroups.legacy:topicGroups.new)[pm.day-1];
  if(pg===group&&(prev.assistance!=='none_recorded'||e.helpUsed===true&&(!e.helpUsedAt||!Number.isFinite(Date.parse(e.helpUsedAt))||Date.parse(e.helpUsedAt)<=Date.parse(at))))priorHelp=true;
 }
 return {topicGroup:group,transferTopic:task?.topic||meta.topic,transferEligible:!!task&&!meta.planning&&!revisionTask&&!priorHelp&&a.assistance==='none_recorded'};
}
const byDate=(a,b)=>a.at.localeCompare(b.at)||a.day-b.day||a.part-b.part;
export function collectObservations(state,grade,historical={}){
 const first=[],assisted=[],revisions=[],otherGrades=new Set(),legacyFirstKeys=[],undatedFirstKeys=[],unverifiedFirstKeys=[];
 let submittedTasks=0;
 for(const [key,e] of Object.entries(state?.data||{})){
  if(!validKey(key))continue;
  const attempts=orderedSubmissions(e);
  if(!attempts.length)continue;
  submittedTasks++;
  const original=attempts[0],originalAt=timestamp(original);
  for(const a of attempts)if(isNativeAssessment(a.feedback)&&a.feedback.grade!==grade)otherGrades.add(a.feedback.grade);
  const historicalFeedback=!isNativeAssessment(original.feedback)?historical[key]:null;
  if(!isNativeAssessment(original.feedback)&&!historicalFeedback&&original.feedback?.readable!==false&&text(original.answer,6000))legacyFirstKeys.push(key);
  if(!originalAt)undatedFirstKeys.push(key);
  const isOriginal=original.assistance!=='revision'&&!original.rejectedRevision;
  if(!isOriginal)unverifiedFirstKeys.push(key);
  if(originalAt&&isOriginal){
   const ratings=nativeRatings(historicalFeedback?{...original,feedback:historicalFeedback}:original,grade);
   if(ratings.length){
    const assistance=original.assistance==='help_recorded'?'help_recorded':original.assistance==='none_recorded'?'none_recorded':'unknown';
    const meta=taskMeta(state,key,original);
    const item={...meta,...transferMeta(state,key,original,meta),at:originalAt,assistance,source:historicalFeedback?'historical':'native',ratings};
    (assistance==='help_recorded'?assisted:first).push(item);
   }
  }
  // One latest revision observation per distinct task and competency, including rejected drafts.
  const latest=new Map();
  for(const a of attempts.slice(isOriginal?1:0)){
   const at=timestamp(a);if(!at)continue;
   for(const r of nativeRatings(a,grade))latest.set(r.id,{...r,...taskMeta(state,key,a),at,assistance:'revision',rejected:a.rejectedRevision===true});
  }
  revisions.push(...latest.values());
 }
 return {first:first.sort(byDate),assisted:assisted.sort(byDate),revisions:revisions.sort(byDate),otherGrades:[...otherGrades].sort(),legacyFirstKeys,undatedFirstKeys,unverifiedFirstKeys,submittedTasks};
}
const weighted=rows=>rows.length?Math.round(rows.reduce((n,r,i)=>n+r.points*(i+1),0)/(rows.length*(rows.length+1)/2)):null;
function summarizeSeries(rows){
 const all=rows.slice().sort(byDate),recent=all.slice(-5),score=weighted(recent);
 const history=all.map((r,i)=>({...r,average:weighted(all.slice(Math.max(0,i-4),i+1)),countsTowardCurrent:i>=all.length-5}));
 const trend=all.length>=4?Math.round((all.at(-1).points+all.at(-2).points-all.at(-3).points-all.at(-4).points)/2):null;
 return {score,count:recent.length,total:all.length,evidence:recent.slice().reverse(),history,trend,coverage:!recent.length?'none':recent.length===1?'initial':recent.length<5?'developing':'five_observations'};
}
export function summarizeCompetencies(state,grade,definitions,historical={}){
 if(!validGrade(grade)||!Array.isArray(definitions)||definitions.length!==15||new Set(definitions.map(x=>x.id)).size!==15||ids.some(id=>!definitions.some(x=>x.id===id&&text(x.name,300))))throw Error('Ungültiger Kompetenzkatalog.');
 const o=collectObservations(state,grade,historical);
 const flatten=(rows,id)=>rows.flatMap(({ratings,...meta})=>ratings.filter(r=>r.id===id).map(r=>({...r,...meta})));
 const competencies=ids.map(id=>{
  const label=definitions.find(x=>x.id===id).name;
  const base=summarizeSeries(flatten(o.first,id)),help=summarizeSeries(flatten(o.assisted,id)),revision=summarizeSeries(o.revisions.filter(x=>x.id===id));
  const unknown=base.evidence.filter(x=>x.assistance==='unknown').length;
  return {id,label,...base,unknownAssistanceCount:unknown,recordedUnassistedCount:base.count-unknown,assistedFirst:help,revisions:revision};
 });
 const trainingGoals=competencies.flatMap(c=>{
  const weak=c.evidence.filter(x=>x.points<75);
  if(c.score===null||c.score>=75||weak.length<2)return [];
  return [{id:c.id,label:c.label,score:c.score,weakCount:weak.length,count:c.count,nextAction:weak.find(x=>x.nextAction)?.nextAction||null,evidence:weak}];
 }).sort((a,b)=>b.weakCount-a.weakCount||a.score-b.score||a.id.localeCompare(b.id));
 return {version:PROFILE_VERSION,knowledgeVersion:KB_VERSION,assessmentVersion:ASSESSMENT_VERSION,grade,competencies,trainingGoals,submittedTasks:o.submittedTasks,historicalTasks:[...o.first,...o.assisted].filter(r=>r.source==='historical').length,firstDraftTasks:o.first.length,assistedFirstTasks:o.assisted.length,revisionTasks:new Set(o.revisions.map(r=>r.key)).size,legacyFirstKeys:o.legacyFirstKeys,undatedFirstKeys:o.undatedFirstKeys,unverifiedFirstKeys:o.unverifiedFirstKeys,otherGrades:o.otherGrades,policy:{window:5,weights:'1..n (oldest to newest)',firstDraftOnly:true,unknownAssistanceIncluded:true,trend:'last two minus previous two',weakThreshold:75,minimumWeakTasks:2}};
}
export async function readProfileGrade(db,userId){
 const row=await db.prepare('SELECT grade FROM coach_student_profiles WHERE user_id=?').bind(userId).first();
 return validGrade(row?.grade)?{grade:row.grade,gradeSource:'profile'}:{grade:10,gradeSource:'default'};
}
export async function loadCompetencyProfile(db,userId){
 const [row,g,docs]=await Promise.all([db.prepare('SELECT state_json FROM coach_progress WHERE user_id=?').bind(userId).first(),readProfileGrade(db,userId),loadKnowledge(db)]);
 const state=JSON.parse(row?.state_json||'{}');
 const historical=await historicalResults(db,userId,state,g.grade);
 return {...summarizeCompetencies(state,g.grade,docs['competencies.json'].records,historical),gradeSource:g.gradeSource};
}
export async function competencyRoute(p,user,env,reply){
 if(!['admin','student'].includes(user.role))return reply({error:'Kein Zugriff.'},403);
 const db=env.COACH_DB;
 let target=user.id;
 if(p.userId!==undefined&&p.userId!==user.id){
  if(user.role!=='admin')return reply({error:'Kein Zugriff auf fremde Lernprofile.'},403);
  if(!text(p.userId,100))return reply({error:'Ungültiges Nutzerkonto.'},400);
  const row=await db.prepare("SELECT id FROM coach_users WHERE id=? AND role='student'").bind(p.userId).first();
  if(!row)return reply({error:'Nutzer nicht gefunden.'},404);
  target=row.id;
 }
 try{return reply(await loadCompetencyProfile(db,target))}catch(e){return reply({error:'Kompetenzprofil: '+String(e.message).slice(0,200)},502)}
}
// Temporary projection ONLY for legacy adaptive consumers; never used in the native 15-skill profile.
// Combined language competency is not evidence for a specific sentence-start or word-choice skill.
const legacyMap={argument:['K03'],evidence:['K04'],structure:['K08'],judgment:['K06','K07'],accuracy:['K11']};
export function legacyProjection(a,grade,planning){
 const native=nativeRatings(a,grade),ratings=[];
 for(const [id,keys] of Object.entries(legacyMap)){
  if(planning&&id==='accuracy')continue;
  const rows=native.filter(r=>keys.includes(r.id));if(!rows.length)continue;
  const score=Math.round(rows.reduce((n,r)=>n+r.points,0)/rows.length),points=score===0?0:score<50?1:score<75?2:score<90?3:4;
  ratings.push({id,points,score,pointsLabel:score+'/100',reason:rows.map(r=>r.reason).join(' ').slice(0,1500),quote:rows.find(r=>r.quote)?.quote||null,source:'bayern_projection'});
 }
 return {ratings,patterns:null,source:'bayern_projection'};
}
