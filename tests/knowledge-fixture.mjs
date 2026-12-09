import {createHash} from 'node:crypto';

// Small synthetic package in the storage format of the current knowledge reader.
export function knowledgeRows(){
 const names='assessment_principles calibration_examples competencies competency_levels curriculum_bavaria didactic_rules example_tasks feedback.example feedback.schema sources task_profiles teaching_methods typical_errors writing_standards'.split(' ');
 const content={
  competencies:['K05','K08','K10'].map(id=>({id,name:id,grade_targets:[{grade:10,target:'Testziel',evidence_ids:[]}],quality_checks:[],evidence_ids:[]})),
  example_tasks:[{id:'T09',form:'Absatz',student_task:'Formuliere genauer.',grades:[10],competency_ids:['K05','K08'],task_tags:[],materials:[],evidence_ids:[],expected_features:['SECRET']}]
 };
 return names.map(name=>{
  const payload_json=JSON.stringify({version:'2.0.0',records:content[name]||[]});
  return {document_name:name+'.json',payload_json,sha256:createHash('sha256').update(payload_json).digest('hex')};
 });
}
