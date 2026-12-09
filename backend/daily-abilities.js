import {isNativeAssessment,legacyProjection,readProfileGrade,orderedSubmissions} from './competency-profile.js';
import {canUseLearning} from './language-course.js';
import {dailyCurriculum} from './daily-curriculum.js';
import {validatePatterns,diagnosticSchema,languageDiagnosticPrompt,buildLanguageProfile} from './language-pilot.js';
const STORE='daily-abilities-v1';
export const abilityIds=['argument','evidence','starts','words','transitions','structure','judgment','accuracy'];
const labels={argument:'Argumentation',evidence:'Beispiele und Belege',starts:'Satzanfänge und Satzbau',words:'Wortwahl und Füllwörter',transitions:'Übergänge und Textfluss',structure:'Aufbau und Gliederung',judgment:'Abwägung und Urteil',accuracy:'Sprachrichtigkeit'};
export function dailyTexts(state,firstOnly=false){
 const out=[];
 for(let day=0;day<14;day++)for(let part=0;part<3;part++){
  const key=day+'-'+part,e=state.data?.[key],attempts=e?.attempts,a=firstOnly?orderedSubmissions(e)[0]:attempts?.at(-1);
  if(typeof a?.answer!=='string'||a.answer.trim().length<5||a.answer.length>6000||a.feedback?.readable===false||!Array.isArray(a.feedback?.scores))continue;
  const curriculum=a.guideVersion==='quality-v1'?'quality':a.guideVersion==='original'?'new':a.guideVersion==='legacy'?'legacy':state.curriculumDays?.[day]==='new'?(attempts?.[0]?.guideVersion==='quality-v1'?'quality':'new'):'legacy',d=dailyCurriculum[curriculum][day],task=d.tasks[part];
  out.push({key,day,part,topic:d.topic,task:task.task,planning:task.planning,answer:a.answer,revision:!firstOnly&&orderedSubmissions(e).length>1,at:typeof a.at==='string'?a.at:'',submission:a});
 }
 return out;
}
const cacheKey=t=>isNativeAssessment(t.submission?.feedback)?t.hash+'|'+t.submission.feedback.grade+'|'+t.at:t.hash;
async function fingerprint(t){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([t.key,t.task,t.answer])));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')}
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const schema=obj({ratings:{type:'array',items:obj({id:{type:'string',enum:abilityIds},points:{type:['integer','null']},reason:{type:'string'},quote:{type:['string','null']}})},patterns:diagnosticSchema.properties.patterns});
export function validateAbilities(v,t){
 if(!v||!Array.isArray(v.ratings)||v.ratings.length!==8)throw Error('Ungültige Fähigkeitsdiagnose');
 const seen=new Set(),ratings=[];
 for(const x of v.ratings){
  if(!x||!abilityIds.includes(x.id)||seen.has(x.id)||!(x.points===null||(Number.isInteger(x.points)&&x.points>=0&&x.points<=4))||typeof x.reason!=='string'||!x.reason.trim()||x.reason.length>600||!(x.quote===null||(typeof x.quote==='string'&&x.quote.length>0&&x.quote.length<=300&&t.answer.includes(x.quote))))throw Error('Ungültiger Fähigkeitsbeleg');
  seen.add(x.id);
  if(t.planning&&['starts','words','transitions','accuracy'].includes(x.id))continue;
  if(x.points!==null)ratings.push({id:x.id,points:x.points,reason:x.reason,quote:x.quote});
 }
 return {ratings,patterns:t.planning?null:validatePatterns(v,t.answer)};
}
export function summarizeAbilities(texts,cache){
 const assessed=texts.filter(t=>cache.has(cacheKey(t)));
 const sorted=assessed.slice().sort((a,b)=>a.at.localeCompare(b.at)||a.day-b.day||a.part-b.part);
 const abilities=abilityIds.map(id=>{
  const all=sorted.flatMap(t=>(cache.get(cacheKey(t)).ratings||[]).filter(x=>x.id===id).map(x=>({...x,key:t.key,topic:t.topic,day:t.day+1,part:t.part+1,revision:t.revision,at:t.at})));
  const value=x=>Number.isInteger(x.score)?x.score:x.points*25;
  const recent=all.slice(-5),score=recent.length?Math.round(recent.reduce((n,x)=>n+value(x),0)/recent.length):null;
  const history=all.map((x,i)=>{const window=all.slice(Math.max(0,i-4),i+1);return {...x,score:value(x),average:Math.round(window.reduce((n,r)=>n+value(r),0)/window.length),countsTowardCurrent:i>=all.length-5}});
  return {id,label:labels[id],score,count:recent.length,total:all.length,evidence:recent.slice().reverse(),history};
 });
 const synthetic=assessed.filter(t=>Array.isArray(cache.get(cacheKey(t)).patterns)).map(t=>({id:t.key,exercise_id:t.key,seq:1,assisted:0,total:null,feedback_json:JSON.stringify({language_patterns:cache.get(cacheKey(t)).patterns}),snapshot_json:JSON.stringify({exercise:{topic:t.topic+' · Tag '+(t.day+1)+'/'+(t.part+1),target_grade:'Gymnasium Klasse 10'}})}));
 const patterns=buildLanguageProfile(synthetic).patterns;
 return {abilities,patterns,analyzed:assessed.length,textCount:texts.length,pending:texts.filter(t=>!cache.has(cacheKey(t))).map(t=>({key:t.key,topic:t.topic,day:t.day+1,part:t.part+1})),lastUpdate:sorted.at(-1)?.at||null};
}
// Read exactly the current saved task versions and their existing diagnostic records.
export async function loadAbilityProfile(db,userId){
 const row=await db.prepare('SELECT state_json FROM coach_progress WHERE user_id=?').bind(userId).first();
 const state=JSON.parse(row?.state_json||'{}');
 const {grade}=await readProfileGrade(db,userId);
 const texts=await Promise.all(dailyTexts(state).map(async t=>({...t,hash:await fingerprint(t)})));
 const firstTexts=await Promise.all(dailyTexts(state,true).filter(t=>!['help_recorded','revision'].includes(t.submission.assistance)&&!t.submission.rejectedRevision).map(async t=>({...t,hash:await fingerprint(t)})));
 const rows=await db.prepare('SELECT request_id,feedback_json FROM coach_language_course_attempts WHERE user_id=? AND course_id=?').bind(userId,STORE).all();
 const cache=new Map(grade===10?rows.results.map(r=>[r.request_id,JSON.parse(r.feedback_json)]):[]);
 // New assessments are already authoritative; never schedule another model call for them.
 for(const t of [...texts,...firstTexts]){
  if(isNativeAssessment(t.submission.feedback)){
   const old=cache.get(t.hash),projection=legacyProjection(t.submission,grade,t.planning);
   // Retain already collected language-pattern evidence at the same grade only; absence is unknown.
   if(t.submission.feedback.grade===grade&&Array.isArray(old?.patterns))projection.patterns=old.patterns;
   cache.set(cacheKey(t),projection);
  }else if(grade!==10)cache.set(t.hash,{ratings:[],patterns:null,source:'legacy_other_grade'});
 }
 const diagnosed=ts=>ts.filter(t=>cache.has(cacheKey(t))).map(t=>({key:t.key,topic:t.topic,at:t.at,planning:t.planning,revision:t.revision,...cache.get(cacheKey(t))}));
 const profile=summarizeAbilities(texts,cache);profile.grade=grade;profile.compatibilityProfile=true;
 const pass=await db.prepare("SELECT MIN(created_at) AS first_pass FROM coach_language_course_attempts WHERE user_id=? AND course_id='adaptive-attempt-v1' AND json_extract(feedback_json,'$.achieved')=1").bind(userId).first();
 // Backfill only potentially relevant first drafts submitted after the first successful personal exercise.
 profile.pendingTransfer=pass?.first_pass?firstTexts.filter(t=>!t.planning&&t.at>pass.first_pass&&!cache.has(cacheKey(t))&&!texts.some(x=>cacheKey(x)===cacheKey(t))).map(t=>({key:t.key,topic:t.topic,firstOnly:true})):[];
 return {profile,diagnoses:diagnosed(texts),transferDiagnoses:diagnosed(firstTexts)};
}
export async function abilityRoute(path,p,user,env,reply,chooseModel,params,modelCall){
 if(user.role!=='student'||!canUseLearning(user))return reply({error:'Lernbereich nicht freigegeben.'},403);
 const db=env.COACH_DB;
 try{
  if(path==='/pilot/student-abilities')return reply((await loadAbilityProfile(db,user.id)).profile);
  const row=await db.prepare('SELECT state_json FROM coach_progress WHERE user_id=?').bind(user.id).first();
  const texts=await Promise.all(dailyTexts(JSON.parse(row?.state_json||'{}'),p.firstOnly===true).map(async t=>({...t,hash:await fingerprint(t)})));
  if(path!=='/pilot/student-assess')return reply({error:'Unbekannte Aktion.'},404);
  const t=texts.find(x=>x.key===p.key);if(!t||p.firstOnly===true&&(['help_recorded','revision'].includes(t.submission.assistance)||t.submission.rejectedRevision))return reply({skipped:true});
  if(isNativeAssessment(t.submission.feedback))return reply({saved:true,cached:true,source:'existing_bayern_assessment'});
  const {grade}=await readProfileGrade(db,user.id);if(grade!==10)return reply({skipped:true,reason:'legacy_grade_mismatch'});
  const old=await db.prepare('SELECT id FROM coach_language_course_attempts WHERE user_id=? AND course_id=? AND request_id=?').bind(user.id,STORE,t.hash).first();if(old)return reply({saved:true,cached:true});
  const route=chooseModel('/coach',{topic:t.topic,task:t.task,models:p.models,extended:true},env);
  const system=languageDiagnosticPrompt+' Zusätzlich ratings für alle acht IDs zurückgeben: argument = gedankliche Tragfähigkeit und Begründung; evidence = Beispiel/Beleg und Aussagekraft; starts = funktionale Satzvariation; words = präzise Wortwahl und sachlicher Ausdruck; transitions = logischer Textfluss; structure = Einleitung, Gliederung oder Schluss nur wenn gefordert; judgment = Abwägung, Gewichtung oder differenziertes Urteil nur wenn gefordert; accuracy = Rechtschreibung, Grammatik, Zeichensetzung. Für nicht durch den konkreten Auftrag prüfbare Fähigkeiten points=null, NICHT 0. Bei Stoffsammlung keine Stil- oder Satzanfangsbewertung, keine sprachlichen Befunde. 0 = gefordert, aber nicht erfüllt; 1 = rudimentär; 2 = verständliche Basis; 3 = sicher auf Gymnasialniveau Klasse 10; 4 = außergewöhnlich überzeugend, nicht bloß formal vollständig. Quote wortgetreu oder null bei Auslassung. Reason kurz und konkret. Keine neue Aufgabenbewertung, keine Sterne, keine Schulnote. Beurteile ausschließlich den aktuellen Text; nicht aufgrund der Länge automatisch gute Punkte vergeben. Fehlende Belege oder unpassende Übergänge nur bewerten, wenn relevant. Bei sehr kurzem Text sprachliche Teilkompetenzen ohne ausreichenden Beleg null. Ein notwendiger Fachbegriff darf wiederholt werden. Trenne sprachliche von inhaltlichen Mängeln.';
  const g=await modelCall(env,route,params,system,{target_grade:'Gymnasium Klasse 10',topic:t.topic,task:t.task,planning:t.planning,answer:t.answer},schema,'daily_abilities');
  const f=validateAbilities(g.value,t);
  await db.prepare('INSERT OR IGNORE INTO coach_language_course_attempts(id,user_id,course_id,stage_id,request_id,answer,feedback_json,model,created_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user.id,STORE,t.key,t.hash,'',JSON.stringify(f),g.model,new Date().toISOString()).run();
  return reply({saved:true});
 }catch(e){return reply({error:'Fähigkeitsdiagnose: '+String(e.message).slice(0,200)},502)}
}
