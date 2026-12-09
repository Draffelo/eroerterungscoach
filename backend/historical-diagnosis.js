// Historical diagnosis is a separate, content-addressed cache. Never update coach_progress.
import {dailyCurriculum} from './daily-curriculum.js';
import {KB_VERSION,loadKnowledge} from './didactics.js';
import {ASSESSMENT_VERSION,assessText} from './didactic-assessment.js';
import {resolveDailyTask,buildDailyContext} from './daily-assessment.js';
export const HISTORICAL_STORE='bayern-historical-v1';
const policy='historical-first-v1';
const model='gpt-6.2-sol';
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const keyValid=k=>typeof k==='string'&&/^(?:[0-9]|1[0-3])-[0-2]$/.test(k);
const date=a=>typeof a?.at==='string'&&Number.isFinite(Date.parse(a.at))?new Date(a.at).toISOString():null;
export function orderedSubmissions(entry){
 return [...(Array.isArray(entry?.archivedAttempts)?entry.archivedAttempts:[]),...(Array.isArray(entry?.attempts)?entry.attempts:[])].filter(a=>a&&typeof a.answer==='string').map((a,i)=>({a,i,at:date(a)})).sort((a,b)=>(a.at||'').localeCompare(b.at||'')||a.i-b.i).map(x=>x.a);
}
function native(f){return typeof f?.assessmentVersion==='string'&&f.assessmentVersion.startsWith('bayern-')&&Array.isArray(f.competencyRatings)}
function variant(state,key,a){
 const day=Number(key.split('-')[0]),v=state.curriculumDays?.[day],g=a.guideVersion;
 if(g!==undefined&&!['legacy','original','quality-v1'].includes(g))return null;
 if(v!==undefined&&!['legacy','new'].includes(v))return null;
 if(v==='legacy')return g&&g!=='legacy'?null:'legacy';
 if(v==='new')return g==='legacy'?null:g==='quality-v1'?'quality':'new';
 // Legacy accounts without a curriculum marker were assigned legacy before the new course.
 return g==='quality-v1'?'quality':g==='original'?'new':'legacy';
}
// Match the actual lesson questions shown by the versioned frontend, not its short day titles.
export const lessonTopics={legacy:["Sollten Smartphones an Schulen verboten werden?","Soll der öffentliche Nahverkehr kostenlos sein?","Sollten Schuluniformen eingeführt werden?","Soll die Schule erst um neun beginnen?","Sollten soziale Medien erst ab 16 erlaubt sein?","Sollten Hausaufgaben abgeschafft werden?","Soll KI bei Hausaufgaben erlaubt sein?","Soll Fast Food an Schulen verboten werden?","Soll jedes Kind Mitglied in einem Sportverein sein?","Soll eine Fahrradhelmpflicht eingeführt werden?","Schuluniformen, Retourengebühren, Schulbeginn und soziale Medien","Smartphones in Schulpausen","Gebühren für Online-Retouren","Soll der Nahverkehr für Schüler kostenlos sein?"],new:["Sollten Smartphones an Schulen verboten werden?","Soll der öffentliche Nahverkehr kostenlos sein?","Sollten Schuluniformen eingeführt werden?","Soll die Schule erst um neun beginnen?","Sollten soziale Medien erst ab 16 erlaubt sein?","Sollten Hausaufgaben abgeschafft werden?","Soll KI bei Hausaufgaben erlaubt sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Soll der Nahverkehr für Schüler kostenlos sein?"],quality:["Sollten Smartphones an Schulen verboten werden?","Soll der öffentliche Nahverkehr kostenlos sein?","Sollten Schuluniformen eingeführt werden?","Soll die Schule erst um neun beginnen?","Sollten soziale Medien erst ab 16 erlaubt sein?","Sollten Hausaufgaben abgeschafft werden?","Soll KI bei Hausaufgaben erlaubt sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Sollten Online-Retouren grundsätzlich gebührenpflichtig sein?","Soll der Nahverkehr für Schüler kostenlos sein?"]};
export function taskFor(state,key,a){
 const v=variant(state,key,a);if(!v)return null;
 const [d,p]=key.split('-').map(Number),day=dailyCurriculum[v][d],t=day.tasks[p];
 const guideVersion=({legacy:'legacy',new:'original',quality:'quality-v1'})[v];
 return resolveDailyTask({key,guideVersion,topic:lessonTopics[v][d],task:t.task});
}
function sameTopic(a,b){
 return a.topic===b.topic;
}
export function priorFor(state,key,task,at){
 const [day,part]=key.split('-').map(Number),refs=[];
 for(const [k,e] of Object.entries(state.data||{})){
  if(!keyValid(k))continue;
  const [d,p]=k.split('-').map(Number);if(d>day||d===day&&p>=part)continue;
  const a=orderedSubmissions(e).filter(x=>date(x)&&date(x)<at&&x.feedback?.passed===true&&!x.rejectedRevision&&x.feedback?.readable!==false&&text(x.answer,6000)).at(-1);
  if(!a)continue;const prev=taskFor(state,k,a);if(prev&&sameTopic(task,prev))refs.push({key:k,d,p,task:prev.student_task.split('\n')[0],answer:a.answer});
 }
 let budget=7000;const selected=[];
 for(const v of refs.slice().sort((a,b)=>(b.p===2)-(a.p===2)||b.d-a.d||b.p-a.p)){
  const label='Tag '+(v.d+1)+' Aufgabe '+(v.p+1)+' – '+v.task+'\n';
  if(budget<label.length+100)continue;
  const answer=v.answer.slice(0,Math.min(1200,budget-label.length-4));
  selected.push({...v,text:label+answer+(answer.length<v.answer.length?' …':'')});budget-=label.length+answer.length+4;
 }
 return selected.sort((a,b)=>a.d-b.d||a.p-b.p).map(v=>v.text).join('\n\n').slice(0,7000);
}
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v))))).map(b=>b.toString(16).padStart(2,'0')).join('');
export async function historicalCandidates(state,grade){
 const candidates=[],excluded=[];
 for(const [key,e] of Object.entries(state.data||{})){
  if(!keyValid(key))continue;
  const a=orderedSubmissions(e)[0];if(!a)continue;
  if(native(a.feedback)){excluded.push({key,reason:'Bereits nach Bayern bewertet (ggf. andere Klasse)'});continue}
  if(!date(a)||a.assistance==='revision'||a.rejectedRevision||a.feedback?.readable===false||!text(a.answer,6000)||a.answer.trim().length<5||!a.feedback||typeof a.feedback.passed!=='boolean'||!Array.isArray(a.feedback.scores)||!a.feedback.scores.length){
   excluded.push({key,reason:'Keine sicher zuordenbare, lesbare Erstfassung mit früherer Korrektur'});continue;
  }
  const task=taskFor(state,key,a);if(!task){excluded.push({key,reason:'Damals gestellte Aufgabe nicht eindeutig zuordenbar'});continue}
  const prior=priorFor(state,key,task,date(a));
  const requestId=await digest([policy,KB_VERSION,ASSESSMENT_VERSION,grade,key,task.id,task.topic,task.student_task,date(a),a.answer,prior]);
  candidates.push({key,requestId,task,at:date(a),answer:a.answer,prior,mode:a.imageId||['photo','ink'].includes(a.mode)?'transcript':'text'});
 }
 return {candidates:candidates.sort((a,b)=>a.at.localeCompare(b.at)||a.key.localeCompare(b.key)),excluded};
}
const usageNumber=x=>Number.isSafeInteger(x)&&x>=0?x:0;
export function addUsage(total,u){if(!u)return;total.input+=usageNumber(u.prompt_tokens??u.input_tokens);total.output+=usageNumber(u.completion_tokens??u.output_tokens)}
async function storedRows(db,userId){
 const rows=await db.prepare('SELECT id,stage_id,request_id,feedback_json,created_at FROM coach_language_course_attempts WHERE user_id=? AND course_id=?').bind(userId,HISTORICAL_STORE).all();
 const map=new Map();for(const r of rows.results){try{map.set(r.request_id,{...r,result:JSON.parse(r.feedback_json)})}catch{}}
 return map;
}
function complete(r,grade){return r?.result?.status==='complete'&&r.result.policy===policy&&r.result.feedback?.assessmentVersion===ASSESSMENT_VERSION&&r.result.feedback?.knowledgeVersion===KB_VERSION&&r.result.feedback?.grade===grade&&Array.isArray(r.result.feedback.competencyRatings)}
export async function historicalResults(db,userId,state,grade){
 const plan=await historicalCandidates(state,grade);if(!plan.candidates.length)return {};
 const rows=await storedRows(db,userId),out={};
 for(const c of plan.candidates){const r=rows.get(c.requestId);if(complete(r,grade))out[c.key]=r.result.feedback}
 return out;
}
async function loadTarget(db,userId){
 const [row,g]=await Promise.all([db.prepare('SELECT state_json,revision,epoch FROM coach_progress WHERE user_id=?').bind(userId).first(),db.prepare('SELECT grade FROM coach_student_profiles WHERE user_id=?').bind(userId).first()]);
 const grade=g?.grade;if(!Number.isInteger(grade)||grade<8||grade>13)throw Error('Bitte zuerst die Jahrgangsstufe im Schülerprofil speichern.');
 return {row,state:JSON.parse(row?.state_json||'{}'),grade};
}
function summarize(plan,rows,grade){
 let input=0,output=0,missingUsage=0;
 const tasks=plan.candidates.map(c=>{
  const r=rows.get(c.requestId),done=complete(r,grade),running=r?.result?.status==='pending'&&Date.now()-Date.parse(r.created_at)<300000;
  if(done){input+=usageNumber(r.result.usage?.input);output+=usageNumber(r.result.usage?.output);missingUsage+=usageNumber(r.result.usage?.missing)}
  return {key:c.key,requestId:c.requestId,at:c.at,mode:c.mode,status:done?'done':running?'running':'pending'};
 });
 return {grade,model,assessmentVersion:ASSESSMENT_VERSION,tasks,excluded:plan.excluded,done:tasks.filter(t=>t.status==='done').length,pending:tasks.filter(t=>t.status==='pending').length,running:tasks.filter(t=>t.status==='running').length,usage:{input,output,missing:missingUsage}};
}
export async function historicalRoute(path,p,user,env,reply,params,modelCall){
 if(user.role!=='admin')return reply({error:'Nur Administratoren dürfen Nachdiagnosen starten.'},403);
 if(!text(p.userId,100))return reply({error:'Ungültiges Schülerkonto.'},400);
 const db=env.COACH_DB,target=await db.prepare("SELECT id FROM coach_users WHERE id=? AND role='student'").bind(p.userId).first();
 if(!target)return reply({error:'Schülerkonto nicht gefunden.'},404);
 let lease=null;
 const release=async()=>{if(lease)await db.prepare("DELETE FROM coach_language_course_attempts WHERE id=? AND user_id=? AND course_id=? AND json_extract(feedback_json,'$.status')='pending'").bind(lease,target.id,HISTORICAL_STORE).run()};
 try{
  const {row,state,grade}=await loadTarget(db,target.id),plan=await historicalCandidates(state,grade),rows=await storedRows(db,target.id);
  if(path==='/pilot/historical-status')return reply(summarize(plan,rows,grade));
  if(path!=='/pilot/historical-run')return reply({error:'Unbekannte Aktion.'},404);
  if(p.grade!==grade||!keyValid(p.key)||!row)return reply({error:'Schülerprofil oder Lernstand geändert. Bitte Liste aktualisieren.'},409);
  const c=plan.candidates.find(x=>x.key===p.key&&x.requestId===p.requestId);
  if(!c)return reply({error:'Erstfassung oder Aufgabenbezug geändert. Bitte Liste aktualisieren.'},409);
  const old=rows.get(c.requestId);if(complete(old,grade))return reply({saved:true,cached:true});
  if(old){if(old.result?.status!=='pending'||Date.now()-Date.parse(old.created_at)<300000)return reply({error:'Diese Nachdiagnose läuft bereits oder der Cache ist ungültig. Bitte später aktualisieren.'},409);await db.prepare("DELETE FROM coach_language_course_attempts WHERE id=? AND user_id=? AND course_id=? AND json_extract(feedback_json,'$.status')='pending' AND created_at=?").bind(old.id,target.id,HISTORICAL_STORE,old.created_at).run()}
  lease=crypto.randomUUID();
  const reserve=await db.prepare("INSERT OR IGNORE INTO coach_language_course_attempts(id,user_id,course_id,stage_id,request_id,answer,feedback_json,model,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM coach_progress WHERE user_id=? AND revision=? AND epoch=?)").bind(lease,target.id,HISTORICAL_STORE,c.key,c.requestId,'',JSON.stringify({status:'pending',policy}),model,new Date().toISOString(),target.id,row.revision,row.epoch).run();
  if(!reserve.meta.changes){lease=null;return reply({error:'Nachdiagnose läuft bereits oder Lernstand geändert. Bitte aktualisieren.'},409)}
  const docs=await loadKnowledge(db),context=buildDailyContext(docs,c.task,grade);
  const usage={input:0,output:0,missing:0};
  const tracked=async(...args)=>{const g=await modelCall(...args);if(!g.usage)usage.missing++;else addUsage(usage,g.usage);return g};
  const route={category:'text',model,effort:'low',maxTokens:8500};
  const g=await assessText(env,context,c.answer,null,route,params,tracked,{daily:true,historical:true,prior:c.prior});
  const feedback={assessmentVersion:ASSESSMENT_VERSION,knowledgeVersion:KB_VERSION,grade,competencyRatings:g.feedback.criteria};
  // Recheck identity after the paid request; an admin reset or changed profile must not resurrect old data.
  const current=await loadTarget(db,target.id);
  const fresh=(await historicalCandidates(current.state,current.grade)).candidates.find(x=>x.key===c.key&&x.requestId===c.requestId);
  if(!fresh||current.grade!==grade||current.row?.epoch!==row.epoch){await release();return reply({error:'Lernstand wurde während der Nachdiagnose geändert. Ergebnis nicht übernommen.'},409)}
  const saved=await db.prepare("UPDATE coach_language_course_attempts SET feedback_json=?,model=? WHERE id=? AND user_id=? AND course_id=? AND json_extract(feedback_json,'$.status')='pending' AND EXISTS (SELECT 1 FROM coach_progress WHERE user_id=? AND revision=? AND epoch=?) AND EXISTS (SELECT 1 FROM coach_student_profiles WHERE user_id=? AND grade=?)").bind(JSON.stringify({status:'complete',policy,feedback,usage,diagnosedAt:new Date().toISOString()}),g.model,lease,target.id,HISTORICAL_STORE,target.id,current.row.revision,current.row.epoch,target.id,grade).run();
  if(!saved.meta.changes){await release();return reply({error:'Lernstand geändert. Ergebnis nicht übernommen.'},409)}
  lease=null;return reply({saved:true,cached:false,usage});
 }catch(e){try{await release()}catch{}return reply({error:'Nachdiagnose: '+String(e.message).slice(0,230)},502)}
}
