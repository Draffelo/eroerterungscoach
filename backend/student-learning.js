import {canUseLearning} from './language-course.js';
import {buildLanguageProfile,validatePatterns,diagnosticSchema,languageDiagnosticPrompt} from './language-pilot.js';
const STORE='regular-language-v1';
const topics=['Smartphones in der Schule','Kostenloser Nahverkehr','Schuluniformen','Späterer Schulbeginn','Soziale Medien ab 16','Hausaufgaben','KI bei Hausaufgaben','Fast Food','Sportverein','Fahrradhelm','Argumente verbessern','Belege auswerten','Online-Retouren','Kostenloser Nahverkehr'];
export function eligibleTexts(state){
 const out=[];
 for(let day=0;day<14;day++){
  const key=day+'-2',a=state.data?.[key]?.attempts?.[0];
  if(typeof a?.answer!=='string'||a.answer.trim().length<60||a.answer.length>6000||a.feedback?.readable===false||!Array.isArray(a.feedback?.scores)||!a.feedback.scores.some(x=>x.category==='Sprache'))continue;
  const topic=day>=7&&day<=12&&state.curriculumDays?.[day]==='new'?'Online-Retouren':topics[day];
  // Legacy rubric only; its "Sprache" score is not a separate grammar or stylistic competency.
  const criteria=[];for(const [id,category] of [['logic','Logik'],['evidence','Beispiel / Beleg']]){const x=a.feedback.scores.find(x=>x.category===category);if(x&&Number.isInteger(x.points)&&x.points>=0&&x.points<=2)criteria.push({id,points:x.points,max:2,reason:typeof x.reason==='string'?x.reason:''})}
  out.push({key,day,topic,answer:a.answer,criteria});
 }
 return out;
}
async function fingerprint(t){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t.key+'\n'+t.answer));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')}
export async function studentLearningRoute(path,p,user,env,reply,chooseModel,params,modelCall){
 if(user.role!=='student'||!canUseLearning(user))return reply({error:'Dieser Lernbereich ist für dein Konto noch nicht freigegeben.'},403);
 const db=env.COACH_DB;
 try{
  const row=await db.prepare('SELECT state_json FROM coach_progress WHERE user_id=?').bind(user.id).first();
  const texts=await Promise.all(eligibleTexts(JSON.parse(row?.state_json||'{}')).map(async t=>({...t,hash:await fingerprint(t)})));
  if(path==='/pilot/student-profile'){
   const rows=await db.prepare('SELECT request_id,feedback_json FROM coach_language_course_attempts WHERE user_id=? AND course_id=?').bind(user.id,STORE).all();
   const cache=new Map(rows.results.map(r=>[r.request_id,JSON.parse(r.feedback_json)]));
   const synthetic=texts.map(t=>({id:t.key,exercise_id:t.topic,seq:t.day+1,assisted:0,total:null,feedback_json:JSON.stringify({criteria:t.criteria,...(cache.has(t.hash)?{language_patterns:cache.get(t.hash).patterns}:{})}),snapshot_json:JSON.stringify({exercise:{topic:t.topic,target_grade:'Gymnasium Klasse 10 · bisheriges Trainingsraster'}})}));
   return reply({...buildLanguageProfile(synthetic),pending:texts.filter(t=>!cache.has(t.hash)).map(t=>({key:t.key,topic:t.topic,day:t.day+1})),analyzed:texts.filter(t=>cache.has(t.hash)).length,textCount:texts.length,student:true});
  }
  if(path!=='/pilot/student-analyze')return reply({error:'Unbekannte Lernaktion.'},404);
  const t=texts.find(x=>x.key===p.key);if(!t)return reply({skipped:true});
  const cached=await db.prepare('SELECT feedback_json FROM coach_language_course_attempts WHERE user_id=? AND course_id=? AND request_id=?').bind(user.id,STORE,t.hash).first();
  if(cached)return reply({saved:true,cached:true});
  const route=chooseModel('/coach',{topic:t.topic,task:'Sprachdiagnostik eines eigenen Textes',models:p.models,extended:true},env);
  const g=await modelCall(env,route,params,languageDiagnosticPrompt+' Beurteile nur tatsächlich vorhandenen zusammenhängenden Text. Bei Stichpunkten, kurzen Teilaufgaben oder nicht prüfbarer Kompetenz keinen künstlichen Befund erzeugen.',{task:'Regulärer Schreibauftrag; Tag '+(t.day+1),topic:t.topic,target_grade:'Gymnasium Klasse 10',answer:t.answer},diagnosticSchema,'student_language_patterns');
  const patterns=validatePatterns(g.value,t.answer);
  await db.prepare('INSERT OR IGNORE INTO coach_language_course_attempts(id,user_id,course_id,stage_id,request_id,answer,feedback_json,model,created_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user.id,STORE,t.key,t.hash,'',JSON.stringify({patterns}),g.model,new Date().toISOString()).run();
  return reply({saved:true});
 }catch(e){if(/no such table.*coach_language_course_attempts/i.test(String(e.message)))return reply({error:'Datenbankmigration 0003 fehlt. Bitte den Administrator informieren.'},503);return reply({error:'Sprachprofil konnte nicht geladen oder erstellt werden: '+String(e.message).slice(0,200)},502)}
}
