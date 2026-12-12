import {REPORT,modules,platformProfile,moduleState,targetGrade} from './writing-modules.js';
import {reportTask,reportContext} from './report-learning.js';
import {examBank,reportTopics,schoolExercise} from './report-school.js';
// School essays are independent records; no changes to regular training, coins or transfer scores.
import {loadKnowledge,buildDidacticContext,KB_VERSION} from './didactics.js';
import {ASSESSMENT_VERSION,assessText} from './didactic-assessment.js';
import {formatDaily} from './daily-assessment.js';
import {readProfileGrade} from './competency-profile.js';
import {taskFor} from './historical-diagnosis.js';
export const SCHOOL_STORE='school-essay-v1';
const MAX=18000,PLAN_MAX=10000;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const text=(v,max)=>typeof v==='string'&&v.length<=max;
const keyOk=k=>/^(?:[0-9]|1[0-3])-[0-2]$/.test(k);
const iso=()=>new Date().toISOString();
const bank=[
 ['F1','Sollten Schulen einen wöchentlichen Projekttag ohne regulären Fachunterricht einführen?'],
 ['F2','Sollten öffentliche Schwimmbäder Jugendlichen günstigeren Eintritt anbieten?'],
 ['F3','Sollten Schülerinnen und Schüler die Themen einiger Schulprojekte selbst bestimmen dürfen?'],
 ['F4','Sollten Schulen einen Teil ihrer Pausenflächen begrünen?'],
 ['F5','Sollten in Gemeinden mehr öffentliche Lern- und Arbeitsräume für Jugendliche eingerichtet werden?'],
 ['F6','Sollten Schulen einen freiwilligen Reparatur- und Tauschmarkt organisieren?'],
 ['F7','Sollten Jugendliche bei der Gestaltung öffentlicher Freizeitflächen mitentscheiden dürfen?'],
 ['F8','Sollten Schulen einen regelmäßigen Vorlese- oder Lesetag einführen?']
];
const mixed=new Set(['Schuluniformen, Retourengebühren, Schulbeginn und soziale Medien']);
export function existingTopics(state){
 const byTopic=new Map();
 // Only active submissions and current drafts, never resurrect deleted/archived writing.
 for(const [key,e] of Object.entries(state?.data||{})){
  if(!keyOk(key)||!e)continue;
  const [d,p]=key.split('-').map(Number),last=e.attempts?.at(-1);
  let task=null;try{task=taskFor(state,key,last||{guideVersion:state.curriculumDays?.[d]==='legacy'?'legacy':'quality-v1'})}catch{}
  if(!task||mixed.has(task.topic))continue;
  const group=byTopic.get(task.topic)||{id:task.topic,topic:task.topic,pieces:[],notes:''};
  const add=(answer,kind)=>{if(text(answer,6000)&&answer.trim().length)group.pieces.push({id:key+':'+kind,key,label:'Tag '+(d+1)+' · Aufgabe '+(p+1)+(kind==='draft'?' · Entwurf':kind==='revision'?' · Überarbeitung':''),task:task.student_task.split('\n')[0],kind,planning:!!task.planning,text:answer,passed:kind==='saved'&&last?.feedback?.passed===true})};
  if(last?.feedback?.readable!==false&&!last?.rejectedRevision)add(last?.answer,'saved');
  if(e.answer!==last?.answer)add(e.answer,'draft');
  if(e.revisionDraft!==e.answer&&e.revisionDraft!==last?.answer)add(e.revisionDraft,'revision');
  if(text(e.planNotes,PLAN_MAX)&&e.planNotes.trim()&&!group.notes.includes(e.planNotes))group.notes=(group.notes?group.notes+'\n\n':'')+e.planNotes;
  if(group.pieces.length||group.notes)byTopic.set(task.topic,group);
 }
 return [...byTopic.values()].map(g=>({...g,notes:g.notes.slice(0,PLAN_MAX),pieces:g.pieces.sort((a,b)=>{const [ad,ap]=a.key.split('-').map(Number),[bd,bp]=b.key.split('-').map(Number);return ad-bd||ap-bp||a.kind.localeCompare(b.kind)})}));
}
export function schoolTask(topic,grade){
 const dialectic=grade>=9;
 const task=dialectic?'Verfasse eine vollständige dialektische Erörterung zur Streitfrage. Führe in der Einleitung zum Thema hin, stelle im Hauptteil beide Seiten mit nachvollziehbar begründeten Argumenten und passenden Beispielen gegenüber, wäge die wichtigsten Gründe ab und begründe dein eigenes Urteil im Schluss. Verwende eine sinnvolle Gliederung und sachliche, verständliche Sprache. Erfinde keine Studien oder Zahlen.':'Verfasse eine vollständige lineare Erörterung zur Streitfrage. Führe zum Thema hin, entwickle eine klare Position mit mehreren nachvollziehbar begründeten Argumenten und passenden Beispielen in sinnvoller Reihenfolge und formuliere einen begründeten Schluss. Erfinde keine Studien oder Zahlen.';
 const weights=dialectic?{K01:5,K02:10,K03:20,K04:10,K05:10,K06:10,K07:10,K08:10,K09:5,K10:5,K11:5}:{K01:10,K02:15,K03:25,K04:15,K07:10,K08:10,K09:5,K10:5,K11:5};
 return {id:'school-'+(dialectic?'dialectic':'linear'),topic,student_task:task,form:dialectic?'Dialektische Erörterung':'Lineare Erörterung',planning:false,competency_ids:Object.keys(weights),task_tags:['begruenden','urteil','sprache','norm',...(dialectic?['dialektisch','gegenposition']:[])],materials:[],weights};
}
export function schoolContext(docs,record){
 const t=record.task;
 if(record.knowledgeVersion!==KB_VERSION||record.assessmentVersion!==ASSESSMENT_VERSION||!Number.isInteger(record.grade)||record.grade<8||record.grade>13)throw Error('Diese Aufgabenversion ist nicht kompatibel.');
 const expected=schoolTask(t.topic,record.grade);
 if(JSON.stringify(expected)!==JSON.stringify(t))throw Error('Ungültiger gespeicherter Arbeitsauftrag.');
 return {...buildDidacticContext(docs,{grade:record.grade,competencyIds:t.competency_ids,taskTags:t.task_tags,purpose:'assessment'}),task:t,weights:t.weights,assessment_version:ASSESSMENT_VERSION};
}
export function suggestedGrade(score){return !Number.isInteger(score)||score<0||score>100?null:score>=90?1:score>=80?2:score>=65?3:score>=50?4:score>=30?5:6}
const publicRow=(r,full=false)=>{
 const v=JSON.parse(r.feedback_json);
 const {pieces,plan,feedback,gradingStartedAt,...rest}=v;
 const expired=v.status==='draft'&&!!v.deadline&&Date.now()>=Date.parse(v.deadline);
 return {...rest,id:r.request_id,expired,score:feedback?.qualityScore??null,createdAt:r.created_at,...(full?{pieces:pieces||[],plan:plan||'',answer:r.answer,feedback:feedback||null,model:r.model}: {})};
};
const imageOk=v=>typeof v==='string'&&v.length<=1900000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
async function targetFor(db,user,p,readOnly){
 if(p.userId===undefined||p.userId===user.id)return user.id;
 if(!readOnly||user.role!=='admin'||!text(p.userId,100))return null;
 const r=await db.prepare("SELECT id FROM coach_users WHERE id=? AND role='student'").bind(p.userId).first();return r?.id||null;
}
export async function schoolRoute(path,p,user,env,reply,chooseModel,params,modelCall){
 if(!['student','admin'].includes(user.role))return reply({error:'Kein Zugriff.'},403);
 const db=env.COACH_DB,action=path.slice('/pilot/school-'.length),readOnly=['list','open','image'].includes(action);
 const target=await targetFor(db,user,p,readOnly);
 if(!target)return reply({error:'Kein Zugriff auf diese Schulaufgabe.'},403);
 const report=user.module===REPORT;
 const storeId=report?'report-school-1.0.0':SCHOOL_STORE;
 const profile=report?await platformProfile(db,target===user.id?user:{id:target,role:'student'}):null;
 if(report&&(!profile.modules.includes(REPORT)||!Number.isInteger(profile.grade)))return reply({error:'Berichtsprofil prüfen.'},403);
 const gradeFor=()=>report?{grade:targetGrade(REPORT,profile.grade),gradeSource:'profile'}:readProfileGrade(db,target);
 const imgRead=report?"SELECT image_data FROM coach_module_images WHERE module='bericht_by_gym' AND user_id=? AND image_id=?":'SELECT image_data FROM coach_images WHERE user_id=? AND image_id=?';
 const imgDelete=report?"DELETE FROM coach_module_images WHERE module='bericht_by_gym' AND user_id=? AND image_id=?":'DELETE FROM coach_images WHERE user_id=? AND image_id=?';
 const imgInsert=report?"INSERT INTO coach_module_images(module,user_id,image_id,image_data) SELECT 'bericht_by_gym',?,?,?":'INSERT INTO coach_images(user_id,image_id,image_data) SELECT ?,?,?';
 const rows=()=>db.prepare('SELECT * FROM coach_language_course_attempts WHERE user_id=? AND course_id=? ORDER BY created_at DESC,id DESC').bind(target,storeId).all();
 const get=()=>db.prepare('SELECT * FROM coach_language_course_attempts WHERE user_id=? AND course_id=? AND request_id=?').bind(target,storeId,p.id).first();
 const state=async()=>JSON.parse((await moduleState(db,target,user.module||'argument'))?.state_json||'{}');
 const groups=s=>report?reportTopics(db,s):existingTopics(s);
 let lease=null;
 const replace=async(r,v,answer=r.answer,model=r.model)=>db.prepare('UPDATE coach_language_course_attempts SET feedback_json=?,answer=?,model=? WHERE id=? AND user_id=? AND course_id=? AND feedback_json=?').bind(JSON.stringify(v),answer,model,r.id,target,storeId,r.feedback_json).run();
 try{
  if(action==='list'){
   const [history,g,s]=await Promise.all([rows(),gradeFor(),state()]);
   // The Pages and Worker deployments may precede the additive D1 migration.
   const installed=await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('coach_external_essays','coach_external_results','coach_external_files')").first();
   return reply({externalEssays:installed?.n===3,grade:g.grade,gradeSource:g.gradeSource,freeTopics:report?examBank.map(t=>({id:t.id,topic:t.topic})):bank.map(([id,topic])=>({id,topic})),existing:target===user.id?(await groups(s)).map(({id,topic,pieces,notes})=>({id,topic,count:pieces.length,hasPlan:!!notes||pieces.some(x=>x.planning)})):[],items:history.results.map(r=>publicRow(r)),readOnly:target!==user.id});
  }
  if(!uuid(p.id))return reply({error:'Ungültige Schulaufgaben-ID.'},400);
  let r=await get();
  if(action==='start'){
   if(r)return reply({record:publicRow(r,true)});
   if(!['free','workshop'].includes(p.mode)||!['text','photo'].includes(p.input)||![0,45,60,90,120].includes(p.minutes)||!text(p.topicId,400))return reply({error:'Ungültige Aufgabenwahl.'},400);
   const {grade,gradeSource}=await gradeFor();
   if(user.role==='student'&&gradeSource==='default')return reply({error:'Bitte zuerst die Klassenstufe im Schülerprofil festlegen lassen.'},409);
   const group=p.mode==='workshop'?(await groups(await state())).find(g=>g.id===p.topicId):null;
   if(p.mode==='workshop'&&!group)return reply({error:'Keine eigenen Vorarbeiten zu diesem Thema.'},404);
   if(report&&p.minutes>60)return reply({error:'Bitte höchstens 60 Minuten wählen.'},400);
   const reportItem=report?schoolExercise(group,p.topicId):null;
   const topic=report?reportItem?.topic:p.mode==='free'?bank.find(([id])=>id===p.topicId)?.[1]:group?.topic;
   if(!topic)return reply({error:'Thema nicht verfügbar.'},404);
   const minutes=p.mode==='free'&&p.input==='text'?p.minutes:0;
   const v={version:'school-v1',mode:p.mode,input:p.input,grade,knowledgeVersion:report?modules[REPORT].knowledge:KB_VERSION,assessmentVersion:report?modules[REPORT].assessment:ASSESSMENT_VERSION,task:report?{...reportTask(reportItem),form:'Ereignisbericht'}:schoolTask(topic,grade),minutes,deadline:minutes?new Date(Date.now()+minutes*60000).toISOString():null,status:'draft',rev:0,pieces:group?.pieces||[],plan:group?.notes||'',feedback:null};
   await db.prepare('INSERT OR IGNORE INTO coach_language_course_attempts(id,user_id,course_id,stage_id,request_id,answer,feedback_json,model,created_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),target,storeId,p.mode,p.id,'',JSON.stringify(v),'',iso()).run();
   r=await get();if(!r)throw Error('Aufgabe konnte nicht angelegt werden.');
   return reply({record:publicRow(r,true)});
  }
  if(!r)return reply({error:'Schulaufgabe nicht gefunden.'},404);
  let v=JSON.parse(r.feedback_json);
  if(action==='open')return reply({record:publicRow(r,true),readOnly:target!==user.id});
  if(action==='image'){
   if(!v.imageId)return reply({image:null});
   const im=await db.prepare(imgRead).bind(target,v.imageId).first();return reply({image:im?.image_data||null});
  }
  if(action==='save'){
   if(v.status!=='draft'||v.input!=='text'||v.deadline&&Date.now()>=Date.parse(v.deadline))return reply({error:'Die Schreibzeit ist beendet oder die Aufgabe bereits eingereicht.'},409);
   if(p.rev!==v.rev||!text(p.answer,MAX)||!text(p.plan,PLAN_MAX))return reply({error:'Lernstand geändert oder Eingabe zu lang. Bitte neu öffnen.'},409);
   const updated={...v,plan:p.plan,rev:v.rev+1};
   if(!(await replace(r,updated,p.answer)).meta.changes)return reply({error:'Der Entwurf wurde inzwischen geändert. Bitte neu öffnen.'},409);
   return reply({rev:updated.rev,savedAt:iso()});
  }
  if(action!=='submit')return reply({error:'Unbekannte Aktion.'},404);
  if(v.status==='complete')return reply({record:publicRow(r,true),cached:true});
  if(v.status==='grading'&&Date.now()-Date.parse(v.gradingStartedAt)<180000)return reply({error:'Diese Einsendung wird bereits korrigiert. Öffne sie später erneut.'},409);
  if(p.rev!==v.rev)return reply({error:'Entwurf geändert. Bitte neu öffnen.'},409);
  if(v.status==='draft'&&v.input==='text'&&r.answer.trim().length<5)return reply({error:'Bitte schreibe zuerst deinen Text.'},400);
  if(v.status==='draft'&&v.input==='photo'&&!imageOk(p.image))return reply({error:'Bitte ein lesbares JPEG-Schreibblatt auswählen.'},400);
  const old=r,photo=v.input==='photo',imageId=photo?(v.status==='draft'?'school-'+p.id+'-'+crypto.randomUUID():v.imageId):null;
  if(photo&&v.status==='draft'){
   // Save the original photo before grading. A failed correction can be retried from that photo.
   const im=await db.prepare(imgInsert+' WHERE EXISTS (SELECT 1 FROM coach_language_course_attempts WHERE id=? AND user_id=? AND feedback_json=?) ON CONFLICT DO UPDATE SET image_data=excluded.image_data').bind(target,imageId,p.image,r.id,target,r.feedback_json).run();
   if(!im.meta.changes)return reply({error:'Einsendung geändert. Bitte neu öffnen.'},409);
  }
  v={...v,status:'grading',rev:v.rev+1,imageId,gradingStartedAt:iso(),submittedAt:v.submittedAt||iso()};
  if(!(await replace(old,v)).meta.changes){if(photo&&JSON.parse(old.feedback_json).status==='draft')await db.prepare(imgDelete).bind(target,imageId).run();return reply({error:'Einsendung bereits geändert. Bitte neu öffnen.'},409)}
  r=await get();if(!r||JSON.parse(r.feedback_json).gradingStartedAt!==v.gradingStartedAt)throw Error('Einsendung inzwischen geändert.');lease=r;
  const image=photo?(await db.prepare(imgRead).bind(target,imageId).first())?.image_data:null;
  if(photo&&!imageOk(image))throw Error('Gespeichertes Foto fehlt.');
  const context=report?await reportContext(db,v.task,v.grade,'schulaufgabe'):schoolContext(await loadKnowledge(db),v);
  const route=chooseModel('/coach',{topic:v.task.topic,task:v.task.student_task,models:p.models,extended:true,...(photo?{mode:'photo',image}: {})},env);
  if(!p.models?.[route.category])route.model='gpt-6.2-sol';route.effort='low';route.maxTokens=14000;
  // Plan, reused parts and old scores are NOT sent to the grader. Only the submitted final essay is assessed.
  const g=await assessText(env,context,photo?'':r.answer,null,route,params,modelCall,{daily:true,school:true,image});
  if(g.readable===false){
   const next={...v,status:'draft',rev:v.rev+1,gradingStartedAt:null,submittedAt:null,imageId:null};
   if(!(await replace(r,next)).meta.changes)throw Error('Einsendung inzwischen geändert.');lease=null;await db.prepare(imgDelete).bind(target,imageId).run();return reply({error:'Das Foto ist nicht sicher lesbar. Bitte ein neues Foto hochladen.'},422);
  }
  const answer=g.transcript??r.answer;
  const feedback=formatDaily(g,context,answer,route);
  if(!Number.isInteger(feedback.qualityScore))throw Error('Gesamtleistung nicht sicher bewertbar.');
  const next={...v,status:'complete',rev:v.rev+1,gradingStartedAt:null,completedAt:iso(),feedback:{...feedback,orientationGrade:report?null:suggestedGrade(feedback.qualityScore),gradeScale:'app-orientation-v1',mode:v.mode,imageId}};
  if(!(await replace(r,next,answer,g.model)).meta.changes)throw Error('Einsendung wurde inzwischen geändert oder gelöscht.');
  lease=null;const saved=await get();return reply({record:publicRow(saved,true)});
 }catch(e){
  if(lease)try{const v=JSON.parse(lease.feedback_json);await replace(lease,{...v,status:'ready',rev:v.rev+1,gradingStartedAt:null})}catch{}
  return reply({error:'Schulaufgabe: '+String(e.message).slice(0,220)},502);
 }
}
