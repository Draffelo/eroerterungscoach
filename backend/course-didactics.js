// Existing editorial exercises keep their stable IDs and reward history.
import {buildDidacticContext,KB_VERSION} from './didactics.js';
import {ASSESSMENT_VERSION} from './didactic-assessment.js';
export const COURSE_ASSESSMENT='bayern-course-v1';
export const courseSkills={
 'argument-v1':['K03','K02','K01'],'evidence-v1':['K04','K12'],'starts-v1':['K10'],'words-v1':['K10'],'transitions-v1':['K09'],'structure-v1':['K08'],'judgment-v1':['K06','K07','K05'],'accuracy-v1':['K11']
};
const primary={'argument-v1':'K03','evidence-v1':'K04','starts-v1':'K10','words-v1':'K10','transitions-v1':'K09','structure-v1':'K08','judgment-v1':'K06','accuracy-v1':'K11'};
const dimensionIds={claim:'K01',reasoning:'K03',example:'K04',conclusion:'K07',judgment:'K06',source:'K12',relevance:'K01',organization:'K08',counter:'K05',rule:'K11',accuracy:'K11',precision:'K10',variation:'K10',flow:'K09',relation:'K09',reference:'K09',cohesion:'K09',argument:'K03'};
export function courseContext(docs,courseId,step,grade){
 const main=primary[courseId];if(!main||!Number.isInteger(grade)||grade<8||grade>13||!step?.criteria?.length||!step.required?.length||!step.required.every(x=>step.criteria.includes(x)))throw Error('Ungültige Kursrubrik.');
 const map=id=>dimensionIds[id]||(['recognition','function','meaning','transfer'].includes(id)?main:null);
 const criteria=step.criteria.map(id=>({id,competency_id:map(id),core:step.required.includes(id)}));
 if(criteria.some(x=>!x.competency_id))throw Error('Kurskriterium nicht zugeordnet.');
 const ids=[...new Set(criteria.map(x=>x.competency_id))];
 const counts=ids.map(id=>criteria.filter(x=>x.competency_id===id).length);
 const weights=Object.fromEntries(ids.map((id,i)=>[id,20*counts[i]]));
 if(Object.values(weights).reduce((a,b)=>a+b,0)!==100)throw Error('Kursgewichtung ungültig.');
 const tags=['training',...({'argument-v1':['begruenden'],'evidence-v1':['material','begruenden'],'starts-v1':['sprache'],'words-v1':['sprache'],'transitions-v1':['sprache'],'structure-v1':['dialektisch'],'judgment-v1':['urteil','gegenposition'],'accuracy-v1':['norm']}[courseId])];
 const task={id:courseId+':'+step.id,student_task:step.task,topic:step.title,form:'Trainingslager-Kurzaufgabe',planning:false,competency_ids:ids,task_tags:tags,materials:[{id:'M1',label:'Aufgabenmaterial',access:'inline',text:step.text}],goal:step.goal,course_id:courseId,course_stage:step.title,course_checks:step.checks,course_criteria:criteria};
 return {...buildDidacticContext(docs,{grade,competencyIds:ids,taskTags:tags,purpose:'assessment'}),task,weights,assessment_version:ASSESSMENT_VERSION};
}
export function courseFeedback(f,context){
 const score=f.qualityScore;
 if(!Number.isInteger(score)||score<0||score>100)throw Error('Die Aufgabe konnte nicht sicher bewertet werden. Bitte erneut versuchen.');
 const required=new Set(context.task.course_criteria.filter(x=>x.core).map(x=>x.competency_id));
 const ratings=f.competencyRatings;
 if(!Array.isArray(ratings)||[...required].some(id=>!ratings.some(x=>x.competency_id===id&&Number.isInteger(x.points))))throw Error('Kernanforderung nicht sicher bewertbar.');
 const achieved=f.passed===true&&score>=80&&[...required].every(id=>ratings.some(x=>x.competency_id===id&&x.status==='beobachtet'&&x.points>=75));
 return {...f,courseAssessment:COURSE_ASSESSMENT,total:score,max:100,achieved,criteria:ratings.map(x=>({id:x.competency_id,label:x.label,points:x.points,max:100,status:x.status,reason:x.reason,quote:x.quote,core:required.has(x.competency_id)})),improvement:f.improve||(!achieved?'Prüfe, ob du alle Kernanforderungen erfüllt hast.':'Gut gemacht.'),next_step:f.question||ratings.find(x=>x.next_action)?.next_action||'Nutze das Gelernte bei der nächsten Aufgabe.'};
}
export function recommendCourses(profile,progress){
 const goals=Array.isArray(profile?.trainingGoals)?profile.trainingGoals:[];
 return Object.entries(courseSkills).flatMap(([courseId,ids])=>{
  const c=progress[courseId];if(!c||c.completedExercises>=c.exerciseCount)return [];
  const matches=goals.filter(g=>ids.includes(g.id)&&Number.isInteger(g.score)&&g.score<75&&g.weakCount>=2).sort((a,b)=>a.score-b.score||b.weakCount-a.weakCount);
  if(!matches.length)return [];
  const g=matches[0];
  return [{courseId,competencyId:g.id,score:g.score,weakCount:g.weakCount,count:g.count,sharedLanguage:g.id==='K10',nextAction:g.nextAction||null}];
 }).sort((a,b)=>a.score-b.score||b.weakCount-a.weakCount||a.courseId.localeCompare(b.courseId));
}
