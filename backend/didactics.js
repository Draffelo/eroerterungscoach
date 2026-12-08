// v1.8.1.2 - Read-only, server-side didactic context. No student grading changes.
export const KB_VERSION = '2.0.0';
const names = ['assessment_principles','calibration_examples','competencies','competency_levels','curriculum_bavaria','didactic_rules','example_tasks','feedback.example','feedback.schema','sources','task_profiles','teaching_methods','typical_errors','writing_standards'].map(n=>n+'.json');
const assert=(ok,msg)=>{if(!ok)throw new Error('Didactics: '+msg)};
export async function loadKnowledge(db,version=KB_VERSION){
  const {results}=await db.prepare('SELECT document_name,payload_json,sha256 FROM coach_knowledge_documents WHERE version=?').bind(version).all();
  assert(results.length===names.length,'Incomplete package');
  const docs=Object.create(null);
  for(const row of results){
    assert(names.includes(row.document_name)&&!Object.hasOwn(docs,row.document_name),'Unexpected document');
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.payload_json));
    const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    assert(hash===row.sha256,'Checksum mismatch: '+row.document_name);
    const doc=JSON.parse(row.payload_json);
    if(!row.document_name.startsWith('feedback.'))assert(doc.version===version&&Array.isArray(doc.records),'Invalid document: '+row.document_name);
    docs[row.document_name]=doc;
  }
  return docs;
}
export function buildDidacticContext(docs,{grade,competencyIds,taskTags=[],taskId=null,purpose='assessment'}){
  assert(Number.isInteger(grade)&&grade>=8&&grade<=13,'Invalid grade');
  assert(['assessment','generation','coaching','diagnosis','full'].includes(purpose),'Invalid purpose');
  assert(Array.isArray(competencyIds)&&competencyIds.length>0&&new Set(competencyIds).size===competencyIds.length,'Invalid competencies');
  assert(Array.isArray(taskTags)&&taskTags.every(t=>typeof t==='string'),'Invalid task tags');
  const records=n=>docs[n+'.json'].records;
  const overlap=ids=>ids.some(id=>competencyIds.includes(id));
  const gradeMatch=r=>r.grades.includes(grade);
  const task=taskId===null?null:records('example_tasks').find(r=>r.id===taskId);
  assert(taskId===null||task&&gradeMatch(task),'Unknown task or incompatible grade');
  if(task)assert(task.competency_ids.length===competencyIds.length&&task.competency_ids.every(id=>competencyIds.includes(id))&&task.task_tags.length===taskTags.length&&task.task_tags.every(t=>taskTags.includes(t)),'Task criteria mismatch');
  const targets=records('competencies').filter(r=>competencyIds.includes(r.id)).map(r=>{
    const grade_target=r.grade_targets.find(t=>t.grade===grade);
    assert(grade_target,'Missing grade target: '+r.id);
    return {id:r.id,name:r.name,grade_target,checks:r.quality_checks,evidence_ids:r.evidence_ids};
  });
  assert(targets.length===competencyIds.length,'Unknown competency');
  const rules=['writing_standards','didactic_rules','assessment_principles'].flatMap(n=>records(n).filter(r=>gradeMatch(r)&&overlap(r.competency_ids)&&(!r.any_task_tags.length||r.any_task_tags.some(t=>taskTags.includes(t)))));
  const levels=records('competency_levels').filter(r=>gradeMatch(r)&&overlap(r.competency_ids));
  const year_profile=records('curriculum_bavaria').filter(gradeMatch);
  const methods=['generation','coaching','full'].includes(purpose)?records('teaching_methods').filter(r=>gradeMatch(r)&&overlap(r.competency_ids)):[];
  const errors=purpose==='generation'?[]:records('typical_errors').filter(r=>gradeMatch(r)&&overlap(r.competency_ids));
  const relevant=new Set([...(task?[task]:[]),...targets,...targets.map(t=>t.grade_target),...rules,...levels,...year_profile,...methods,...errors].flatMap(r=>r.evidence_ids));
  const sources=records('sources').flatMap(s=>s.locators.filter(l=>relevant.has(l.id)).map(l=>({source_id:s.id,url:s.url,...l})));
  assert([...relevant].every(id=>sources.some(s=>s.id===id)),'Unresolved evidence reference');
  return {kb_version:KB_VERSION,grade,purpose,task,year_profile,targets,levels,methods,errors,rules,sources,external_materials_needed:task?task.materials.filter(m=>m.access==='external_required').map(m=>m.id):[]};
}
export function exampleContext(docs,taskId,grade,purpose='full'){
  const task=docs['example_tasks.json'].records.find(r=>r.id===taskId);
  assert(task,'Unknown example task');
  return buildDidacticContext(docs,{grade:grade??task.grades[0],competencyIds:task.competency_ids,taskTags:task.task_tags,taskId,purpose});
}
