// Admin-only workshop for the common assessment engine. Historic versions remain untouched.
import {loadKnowledge,KB_VERSION} from './didactics.js';
import {ASSESSMENT_VERSION,gradingContext,assessText} from './didactic-assessment.js';
const validText=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const casesInstruction={K03:'Begründe den Vorschlag einer späteren Bibliotheksausleihe nachvollziehbar.',K05:'Setze dich mit einem relevanten Gegenargument zu deinem Vorschlag auseinander.'};
function publicTask(s){
 return {id:s.task.id,grade:s.grade,form:s.task.form,task:s.task.student_task,materials:s.task.materials.map(m=>({id:m.id,label:m.label,text:m.access==='inline'?m.text:null,access:m.access})),criteria:s.targets.map(t=>({id:t.id,label:t.name,weight:s.weights[t.id],target:t.grade_target.target})),sources:s.sources.map(x=>({id:x.id,section:x.section,url:x.url})),blocked:s.external_materials_needed.length>0,version:ASSESSMENT_VERSION};
}
function publicAttempt(row){
 const {expert_hint,...feedback}=JSON.parse(row.feedback_json);
 return {id:row.id,seq:row.seq,answer:row.answer,feedback,total:feedback.total,model:row.model,assisted:!!row.assisted,createdAt:row.created_at,expertAvailable:!!expert_hint};
}
async function history(db,slot){
 const rows=await db.prepare('SELECT * FROM coach_paragraph_attempts WHERE slot_id=? ORDER BY seq').bind(slot.id).all();
 return {slotId:slot.id,task:publicTask(JSON.parse(slot.snapshot_json)),attempts:rows.results.map(publicAttempt)};
}
export async function bayernRoute(path,p,user,env,reply,chooseModel,params,modelCall){
 if(user.role!=='admin')return reply({error:'Nur für Administratoren.'},403);
 const db=env.COACH_DB;
 const routeFor=s=>chooseModel('/coach',{topic:s.task.form,task:s.task.student_task,extended:true,models:p.model?Object.fromEntries(['text','essay','test','planning'].map(k=>[k,p.model])):p.models},env);
 if(p.model!==undefined&&!['gpt-6-luna','gpt-6.1-terra','gpt-6.2-sol','gpt-6.2-astra','gpt-4.1-mini'].includes(p.model))return reply({error:'Unbekanntes Modell.'},400);
 try{
  if(['/pilot/bayern-catalog','/pilot/bayern-open','/pilot/bayern-calibrate'].includes(path)){
   const docs=await loadKnowledge(db);
   const tasks=docs['example_tasks.json'].records;
   const cases=docs['calibration_examples.json'].records;
   if(path==='/pilot/bayern-catalog'){
    return reply({version:ASSESSMENT_VERSION,kbVersion:KB_VERSION,tasks:tasks.map(t=>publicTask(gradingContext(docs,t,t.grades[0]))),calibration:cases.map(c=>({id:c.id,grade:c.grades[0],competencyIds:c.competency_ids,expectedLevel:c.target_level,expectedStatus:c.status,systemCheck:typeof c.student_text!=='string'}))});
   }
   if(path==='/pilot/bayern-calibrate'){
    const c=cases.find(x=>x.id===p.caseId);if(!c)return reply({error:'Unbekannter Referenzfall.'},400);
    if(typeof c.student_text!=='string'){
     // No submission exists. Never invent a score or pass it to the model.
     const status='nicht_beurteilbar';
     return reply({version:ASSESSMENT_VERSION,caseId:c.id,expectedLevel:c.target_level,expectedStatus:c.status,actualLevel:null,actualStatus:status,match:c.status===status&&c.target_level===null,systemCheck:true,model:null,answer:null,feedback:null});
    }
    const task=c.task_ref?tasks.find(t=>t.id===c.task_ref):{id:'cal-'+c.id,form:'Isolierte Kompetenzübung',student_task:casesInstruction[c.competency_ids[0]],grades:c.grades,competency_ids:c.competency_ids,materials:[],task_tags:[]};
    if(!task||!validText(task.student_task,6000))throw Error('Referenzauftrag fehlt.');
    const s=gradingContext(docs,task,c.grades[0],{only:c.competency_ids});
    const result=await assessText(env,s,c.student_text,null,routeFor(s),params,modelCall,{calibration:true});
    const v=result.feedback.criteria[0];
    return reply({version:ASSESSMENT_VERSION,caseId:c.id,expectedLevel:c.target_level,expectedStatus:c.status,actualLevel:v.level,actualStatus:v.status,match:c.target_level===v.level&&c.status===v.status,systemCheck:false,answer:c.student_text,referenceReason:c.reason,task:publicTask(s),...result});
   }
   const task=tasks.find(t=>t.id===p.taskId&&t.grades.includes(p.grade));
   if(!task)return reply({error:'Unbekannte Aufgabe oder unpassende Jahrgangsstufe.'},400);
   const s=gradingContext(docs,task,p.grade);
   if(s.external_materials_needed.length)return reply({error:'Externe Textgrundlage fehlt. Diese Aufgabe ist noch nicht zur Korrektur freigegeben.'},409);
   // Store only a version marker in the old package table to satisfy the foreign key.
   // The real knowledge package lives in coach_knowledge_documents.
   await db.prepare('INSERT OR IGNORE INTO coach_didactic_packages(version,payload_json) VALUES(?,?)').bind(ASSESSMENT_VERSION,JSON.stringify({kbVersion:KB_VERSION,assessmentVersion:ASSESSMENT_VERSION,storage:'coach_knowledge_documents'})).run();
   await db.prepare('INSERT OR IGNORE INTO coach_paragraph_slots(id,user_id,exercise_id,package_version,snapshot_json) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,task.id,ASSESSMENT_VERSION,JSON.stringify(s)).run();
   const slot=await db.prepare('SELECT * FROM coach_paragraph_slots WHERE user_id=? AND exercise_id=? AND package_version=?').bind(user.id,task.id,ASSESSMENT_VERSION).first();
   return reply(await history(db,slot));
  }
  if(path==='/pilot/bayern-profile'){
   const slots=await db.prepare('SELECT * FROM coach_paragraph_slots WHERE user_id=? AND package_version=? ORDER BY exercise_id').bind(user.id,ASSESSMENT_VERSION).all();
   const topics=[];
   for(const slot of slots.results){const h=await history(db,slot),attempts=h.attempts.filter(a=>!a.assisted);if(attempts.length)topics.push({task:h.task,first:attempts[0],latest:attempts.at(-1),count:attempts.length})}
   return reply({topics});
  }
  if(!validText(p.slotId,80))return reply({error:'Ungültige Testaufgabe.'},400);
  const slot=await db.prepare('SELECT * FROM coach_paragraph_slots WHERE id=? AND user_id=? AND package_version=?').bind(p.slotId,user.id,ASSESSMENT_VERSION).first();
  if(!slot)return reply({error:'Testaufgabe nicht gefunden.'},404);
  const s=JSON.parse(slot.snapshot_json);
  if(path==='/pilot/bayern-expert'){
   const a=await db.prepare('SELECT * FROM coach_paragraph_attempts WHERE id=? AND slot_id=?').bind(String(p.attemptId||''),slot.id).first();
   if(!a)return reply({error:'Einsendung nicht gefunden.'},404);
   const hint=JSON.parse(a.feedback_json).expert_hint;
   if(hint)await db.prepare('UPDATE coach_paragraph_attempts SET expert_seen_at=COALESCE(expert_seen_at,CURRENT_TIMESTAMP) WHERE id=? AND slot_id=?').bind(a.id,slot.id).run();
   return reply({hint});
  }
  if(path==='/pilot/bayern-submit'){
   if(!validText(p.answer,6000)||p.answer.trim().length<5||!validText(p.requestId,80)||!Number.isInteger(p.baseSeq)||p.baseSeq<0||p.baseSeq>=30)return reply({error:'Ungültige Einsendung oder Versuchslimit erreicht.'},400);
   const existing=await db.prepare('SELECT answer FROM coach_paragraph_attempts WHERE slot_id=? AND request_id=?').bind(slot.id,p.requestId).first();
   if(existing)return existing.answer===p.answer?reply(await history(db,slot)):reply({error:'Anfrage-ID bereits verwendet.'},409);
   const prev=await db.prepare('SELECT * FROM coach_paragraph_attempts WHERE slot_id=? ORDER BY seq DESC LIMIT 1').bind(slot.id).first();
   if((prev?.seq||0)!==p.baseSeq)return reply({error:'Neuerer Versuch vorhanden. Aufgabe erneut öffnen.'},409);
   const g=await assessText(env,s,p.answer,prev?.answer,routeFor(s),params,modelCall);
   // The legacy total column is NOT NULL; zero is a storage sentinel only
   // when feedback.total is null. All v2 readers use the nullable feedback total.
   try{
    await db.prepare('INSERT INTO coach_paragraph_attempts(id,slot_id,request_id,seq,answer,feedback_json,total,assisted,model) SELECT ?,?,?,?,?,?,?,CASE WHEN EXISTS(SELECT 1 FROM coach_paragraph_attempts WHERE slot_id=? AND expert_seen_at IS NOT NULL) THEN 1 ELSE 0 END,? WHERE EXISTS(SELECT 1 FROM coach_paragraph_slots WHERE id=? AND user_id=? AND package_version=?)').bind(crypto.randomUUID(),slot.id,p.requestId,p.baseSeq+1,p.answer,JSON.stringify(g.feedback),g.feedback.total??0,slot.id,g.model,slot.id,user.id,ASSESSMENT_VERSION).run();
   }catch(e){const old=await db.prepare('SELECT answer FROM coach_paragraph_attempts WHERE slot_id=? AND request_id=?').bind(slot.id,p.requestId).first();if(!old||old.answer!==p.answer)return reply({error:'Parallele Einsendung. Aufgabe erneut öffnen.'},409)}
   return reply(await history(db,slot));
  }
  return reply({error:'Unbekannte Aktion.'},404);
 }catch(e){return reply({error:'Didaktik Bayern: '+String(e.message).slice(0,250)},502)}
}
