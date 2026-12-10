import {errorKind,styleKind} from './correction-normalization.js';
// v1.8.2: daily tasks use the same validated Bayern assessment as the workshop.
import {dailyCurriculum} from './daily-curriculum.js';
import {loadKnowledge,buildDidacticContext} from './didactics.js';
import {ASSESSMENT_VERSION,assessText} from './didactic-assessment.js';
// Explicit competency selections for all three existing versions of the 14-day course.
// IDs are the curriculum's actual competency IDs; no language scoring for pure plans.
const profiles={
 legacy:[
 ['01 02','01 02','02 06'],
 ['02 03','02 03','03'],
 ['01 03','01 02','01 02'],
 ['01 02','02 03','01 02'],
 ['01 02','06 08','06 08'],
 ['02 03','02 03','06 07'],
 ['01 02','06 07 08','03 04 10 11'],
 ['03','03','03 14'],
 ['03','03','03 09 10 11'],
 ['03 04 10 11','03 04 10 11','04 14'],
 ['03','01 03','03'],
 ['12','03 12','12'],
 ['10 14','03 04 10 11','03 10 11'],
 ['01 02 07 08','03 04 10 11','03 04 06 07 10 11']
 ],
 new:[
 ['01 02','01 02','03 04 10 11'],
 ['02 03','02 03','01 09 10 11'],
 ['01 03','01 02','03 04 10 11'],
 ['02 03','01 02','02 03 04 10 11'],
 ['01 02','06 07 08','03 04 09 10 11'],
 ['02 03','02 03','06 07 10 11'],
 ['01 02','06 07 08','03 04 09 10 11'],
 ['01 02','01 02','03 04 10 11'],
 ['02 03','02 04','02 03 04 10 11'],
 ['03','02 04','02 03 04 10 11'],
 ['02 03','04','03 04 10 11'],
 ['06 08','07 08','01 09 10 11'],
 ['10 14','06 07','06 07 08 10 11 14'],
 ['01 02 07 08','06 08 09','01 03 04 06 07 09 10 11']
 ]
};
profiles.quality=profiles.new.map(row=>row.slice());
profiles.quality[3][0]='02 03';profiles.quality[8][0]='02 03';profiles.quality[10][1]='04';profiles.quality[12][0]='10 14';
const versions={'legacy':'legacy','original':'new','quality-v1':'quality'};
const planSuffix='\nSchreibplan / Stoffsammlung: Stichpunkte sind zulässig; bewerte die ausdrücklich genannten Arbeitsschritte.';
const norm=s=>s.replace(/\r\n/g,'\n').trim().replace(/\s+/g,' ');
export function resolveDailyTask(p){
 const raw=typeof p.task==='string'?p.task:'';
 const task=norm(raw.endsWith(planSuffix)?raw.slice(0,-planSuffix.length):raw);
 let choices=[];
 if(typeof p.key==='string'&&/^(?:[0-9]|1[0-3])-[0-2]$/.test(p.key)&&Object.hasOwn(versions,p.guideVersion)){
  const [day,part]=p.key.split('-').map(Number);choices=[[versions[p.guideVersion],day,part]];
 }else if(p.key===undefined&&p.guideVersion===undefined){
  for(const v of ['quality','new','legacy'])for(let d=0;d<14;d++)for(let q=0;q<3;q++)choices.push([v,d,q]);
 }else throw Error('Ungültige Aufgabenversion. Bitte Seite neu laden.');
 for(const [v,d,q] of choices){
  const t=dailyCurriculum[v][d].tasks[q];
  if(norm(t.task)!==task)continue;
  const ids=profiles[v][d][q].split(' ').map(x=>'K'+x);
  const tags=['training','begruenden'];if(t.planning)tags.push('plan');if(ids.includes('K05'))tags.push('gegenposition');if(ids.includes('K06')||ids.includes('K07'))tags.push('urteil');if(ids.includes('K08'))tags.push('dialektisch');if(ids.includes('K10'))tags.push('sprache');if(ids.includes('K11'))tags.push('norm');if(ids.includes('K12'))tags.push('material');if(ids.includes('K01')&&ids.includes('K09'))tags.push('einstieg');
  // The legacy Umfrage data are fully included in the actual daily task/prior; never invent external materials.
  return {id:v+'-'+d+'-'+q,student_task:t.task,topic:p.topic,planning:t.planning,competency_ids:ids,task_tags:tags,materials:v==='legacy'&&d===11?[{id:'U1',label:'Fiktive Umfrage aus der vorherigen Teilaufgabe',access:'inline',text:dailyCurriculum.legacy[11].tasks[0].task}]:[],form:t.planning?'Stichpunkt-/Planungsübung':'Schreibübung'};
 }
 throw Error('Arbeitsauftrag stimmt nicht mit dem gespeicherten Lehrgang überein. Bitte Seite neu laden.');
}
const legacyCategories={K01:'Themenbezug',K02:'Eigenständigkeit',K03:'Logik',K04:'Beispiel / Beleg',K05:'Logik',K06:'Logik',K07:'Folgerung',K08:'Logik',K09:'Sprache',K10:'Sprache',K11:'Sprache',K12:'Beispiel / Beleg',K14:'Sprache'};
export function formatDaily(g,context,answer,route){
 if(g.readable===false)return {assessmentVersion:context.assessment_version||ASSESSMENT_VERSION,knowledgeVersion:context.kb_version,grade:context.grade,qualityScore:null,competencyRatings:[],strength:'Die Handschrift ist noch nicht sicher lesbar.',improve:'Bitte fotografiere das Blatt erneut oder schreibe deutlicher.',question:'Kannst du die schwer lesbaren Stellen deutlicher schreiben?',passed:false,standard:'Handschrift nicht ausreichend sicher lesbar.',language:{corrected:g.transcript||'',notes:[],edits:[]},scores:[],styleFeedback:[],transcript:g.transcript||'',readable:false,imageMarks:[],model:g.model,modelCategory:route.category,usage:g.usage};
 const f=g.feedback,c=f.completion;
 const competencyRatings=f.criteria.map(x=>({...x,label:context.targets.find(t=>t.id===x.competency_id)?.name||x.competency_id}));
 // Legacy consumers receive a deterministic coarse projection, never a second AI evaluation.
 const groups=new Map();
 for(const x of competencyRatings){if(x.points===null)continue;const category=legacyCategories[x.competency_id];if(!category||(context.task.planning&&category==='Sprache'))continue;const a=groups.get(category)||[];a.push(x);groups.set(category,a)}
 const scores=[...groups].map(([category,a])=>{const mean=a.reduce((n,x)=>n+x.points,0)/a.length;return {category,points:mean>=90?2:mean>=25?1:0,reason:a.map(x=>x.reason).join(' ')}});
 const edits=f.language_errors.map(x=>({original:x.quote,replacement:x.correction,context:x.quote,kind:errorKind(x.category),optional:false,reason:x.category==='grammar'?'Grammatikfehler: '+x.explanation:x.explanation}));
 const styleFeedback=f.style_suggestions.map(x=>({kind:x.category==='repetition'?'Wiederholung':'Wortwahl',correctionKind:styleKind(x.category),optional:true,original:x.quote,alternative:x.alternative,reason:x.reason}));
 for(const x of f.style_suggestions)edits.push({original:x.quote,replacement:x.alternative,context:x.quote,kind:styleKind(x.category),optional:true,reason:x.reason});
 const source=g.transcript??answer;
 // Only unambiguous objective spelling, punctuation and grammar changes are applied to the corrected string.
 let corrected=source;const positions=[];
 for(const x of edits.filter(x=>!x.optional&&['R','Z','G'].includes(x.kind))){const i=source.indexOf(x.original);if(i>=0&&source.indexOf(x.original,i+1)<0)positions.push({i,...x})}
 let boundary=source.length;for(const x of positions.sort((a,b)=>b.i-a.i)){if(x.i+x.original.length>boundary)continue;corrected=corrected.slice(0,x.i)+x.replacement+corrected.slice(x.i+x.original.length);boundary=x.i}
 return {assessmentVersion:context.assessment_version||ASSESSMENT_VERSION,knowledgeVersion:context.kb_version,grade:context.grade,qualityScore:f.total,competencyRatings,passed:c.fulfilled,standard:c.standard,strength:c.strength,improve:c.improve,question:c.fulfilled?'':c.question,language:{corrected,notes:f.language_errors.map(x=>x.quote+' → '+x.correction+': '+x.explanation),edits},scores,styleFeedback,model:g.model,modelCategory:route.category,usage:g.usage,...(g.transcript!==undefined?{transcript:g.transcript,readable:true,imageMarks:g.imageMarks.filter(m=>edits.some(x=>x.original===m.original&&x.replacement===m.replacement&&x.kind===m.kind))}:{})};
}
// Provisional task-oriented weights: language matters, but argument quality is not displaced by spelling.
export function dailyWeights(task){
 const ids=task.competency_ids,language=ids.filter(id=>id==='K10'||id==='K11'),content=ids.filter(id=>!language.includes(id));
 const split=(keys,total)=>Object.fromEntries(keys.map((id,i)=>[id,Math.floor(total/keys.length)+(i<total%keys.length?1:0)]));
 if(task.planning||!language.length||!content.length)return split(ids,100);
 const weights=Object.fromEntries(language.map(id=>[id,id==='K10'?20:10]));
 return {...split(content,100-Object.values(weights).reduce((a,b)=>a+b,0)),...weights};
}
export function buildDailyContext(docs,task,grade,{image=false}={}){
 const tags=[...task.task_tags,...(image?['handschrift']:[])];
 return {...buildDidacticContext(docs,{grade,competencyIds:task.competency_ids,taskTags:tags,purpose:'assessment'}),task,weights:dailyWeights(task),assessment_version:ASSESSMENT_VERSION};
}
export async function assessDaily(p,user,env,reply,chooseModel,params,modelCall){
 let task;try{task=resolveDailyTask(p)}catch(e){return reply({error:e.message},400)}
 const profile=user.role==='admin'?null:await env.COACH_DB.prepare('SELECT grade,difficulty FROM coach_student_profiles WHERE user_id=?').bind(user.id).first();
 const grade=profile?.grade??10;
 const docs=await loadKnowledge(env.COACH_DB);
 const context=buildDailyContext(docs,task,grade,{image:!!p.image});context.learner_grade=user.role==='admin'?grade:(user.learnerGrade??grade);
 const route=chooseModel('/coach',{...p,extended:true},env);
 // Explicit central admin choices remain authoritative; Sol is the default for new assessments.
 if(!p.models?.[route.category])route.model='gpt-6.2-sol';
 route.effort='low';route.maxTokens=p.image?12000:8500;
 const prior=typeof p.prior==='string'?p.prior.slice(0,7000):'';
 const g=await assessText(env,context,p.answer,null,route,params,modelCall,{daily:true,image:p.image||null,prior});
 return reply(formatDaily(g,context,p.answer,route));
}
