import {loadKnowledge,KB_VERSION} from './didactics.js';
import {assessText} from './didactic-assessment.js';
import {formatDaily} from './daily-assessment.js';
import {readProfileGrade,loadCompetencyProfile} from './competency-profile.js';
import {courseContext,courseFeedback,recommendCourses,COURSE_ASSESSMENT} from './course-didactics.js';
import {additionalCurriculum} from './curriculum-argument.js';
import {additionalWriting} from './curriculum-writing.js';
import {startsVariants,wordsVariants} from './language-bank.js';
// Admin-only, independent of regular training. Editorial exercises for grade 10.
export const canUseLearning=user=>user?.role==='admin'||(user?.role==='student'&&user.moduleAccess===true);
export const COURSE='starts-v1';
const dimensions={
 recognition:'Erkennen und Benennen',function:'Sprachliche Funktion',variation:'Satzanfänge und Satzstruktur',accuracy:'Sprachrichtigkeit',meaning:'Sinnwahrung',precision:'Präzision und Sachlichkeit',flow:'Textfluss und Verknüpfung',transfer:'Eigenständiger Transfer',argument:'Argumentative Verständlichkeit',relation:'Logische Beziehungen',reference:'Eindeutige Bezüge',cohesion:'Textzusammenhang',claim:'Behauptung und Themenbezug',reasoning:'Begründung und Wirkzusammenhang',example:'Konkretisierung des Beispiels',conclusion:'Folgerung und Urteil',judgment:'Differenzierung und Gewichtung',source:'Quellenverständnis und Aussagekraft',relevance:'Relevanz und Passung',organization:'Aufbau und Gliederung',counter:'Umgang mit Gegenargumenten',rule:'Regelwissen und Anwendung'
};
const steps=[
 {id:'S1',title:'Erkennen',goal:'Monotone Einstiege und ihre Wirkung erkennen',text:'Man kann in der Schulbibliothek nach Unterrichtsschluss lernen. Man kann dort in Ruhe Hausaufgaben erledigen. Man kann dort auch Fachbücher benutzen.',task:'1. Benenne den wiederkehrenden Satzanfang. 2. Erkläre in zwei bis drei Sätzen seine Wirkung auf den Ausdruck. 3. Zeige zwei unterschiedliche Möglichkeiten, die Wiederholung zu vermeiden, z. B. einen Satz mit einer Ortsangabe beginnen und zwei Aussagen sinnvoll mit einer Konjunktion verbinden. Kurze Beispiele genügen; du musst den Absatz nicht vollständig umschreiben.',criteria:['recognition','function','variation','precision','accuracy'],required:['recognition','function','variation'],checks:'Wiederkehrenden Anfang einmal eindeutig benennen und seine Wiederholung in allen Sätzen erkennen; Wirkung erklären; zwei unterschiedliche funktionale Strategien zeigen. Ein neuer Einstieg und sinnvolle Zusammenfassung zweier Aussagen durch eine Konjunktion zählen als zwei Strategien. Kein vollständiger Absatz erforderlich.'},
 {id:'S2',title:'Variieren',goal:'Unterschiedliche Satzglieder ins Vorfeld stellen',text:'Viele Jugendliche fahren mit dem Bus zur Schule. Viele Jugendliche müssen lange auf den Bus warten. Viele Jugendliche könnten diese Wartezeit zum Lernen nutzen.',task:'Formuliere drei Sätze mit den gleichen Aussagen. Beginne zwei der drei Sätze jeweils mit einem funktional unterschiedlichen Nicht-Subjekt, zum Beispiel mit einer Zeitangabe und einem Objekt. Bloßer Austausch von Substantiv und Pronomen reicht für die höchste Stufe nicht.',criteria:['variation','function','meaning','flow','accuracy'],required:['variation','meaning'],checks:'Drei Aussagen erhalten; mindestens zwei funktional verschiedene Nicht-Subjekt-Einstiege; Verbzweitstellung und Bezüge korrekt; keine neue wertende Verstärkung.'},
 {id:'S3',title:'Umformulieren',goal:'Nebensätze und Infinitivkonstruktionen gezielt verwenden',text:'Einige Jugendliche werden zu Hause durch Geräusche abgelenkt. In der Bibliothek könnten sie ungestört arbeiten. Sie könnten dort ihre Hausaufgaben erledigen, ohne häufig unterbrochen zu werden.',task:'Formuliere die Aussagen als zwei bis drei zusammenhängende Sätze um. Verwende einen vorangestellten Adverbialsatz (z. B. wenn, weil) und eine sinnvoll eingebundene Infinitivkonstruktion mit zu oder um … zu. Beide Konstruktionen müssen erkennbar sein. Erhalte die vorsichtig formulierten Möglichkeiten.',criteria:['variation','function','meaning','flow','accuracy'],required:['variation','meaning','accuracy'],checks:'Beide verlangten Konstruktionen tatsächlich vorhanden und grammatisch richtig; logische Beziehungen und Modalität erhalten; kein bloßer Wechsel der Einleitungswörter.'},
 {id:'S4',title:'Optimieren',goal:'Einen ganzen Argumentationsabsatz sprachlich verbessern',text:'Man kann längere Öffnungszeiten der Bibliothek sinnvoll finden, weil manche Jugendliche nach der Schule keinen ruhigen Arbeitsplatz haben. Man kann dort ungestört lernen. Man kann beispielsweise nach einem langen Schultag dort bleiben, wenn man zu Hause durch jüngere Geschwister abgelenkt wird. Man kann dadurch seine Hausaufgaben konzentrierter erledigen.',task:'Überarbeite den Absatz in vier bis fünf Sätzen. Vermeide monotone Einstiege, variiere mindestens zwei grammatische Satzmuster und verknüpfe Begründung, Beispiel und Folgerung funktional. Erhalte alle zentralen Gedanken und erfinde keine zusätzlichen Tatsachen.',criteria:['variation','meaning','flow','precision','accuracy'],required:['variation','meaning','flow'],checks:'Funktionale Satzvariation auf Absatzebene; keine bloße Synonymsuche; Ausgangsgedanken erhalten; klare Bezüge und passende Übergänge; keine neuen Tatsachen.'},
 {id:'S5',title:'Transfer',goal:'Satzvariation in einem neuen eigenen Argument einsetzen',text:'Streitfrage: Sollten Schulen einen späteren Unterrichtsbeginn einführen?',task:'Schreibe ein eigenständiges Pro- oder Contraargument in vier bis fünf Sätzen. Begründe den Gedanken, veranschauliche ihn mit einem hypothetischen Beispiel und leite eine Folgerung ab. Verwende abwechslungsreiche Satzanfänge und mindestens zwei funktional verschiedene Satzstrukturen. Formuliere sachlich und erfinde keine Studien oder Zahlen.',criteria:['variation','flow','precision','argument','accuracy'],required:['variation','flow','argument'],checks:'Eigenständiger Absatz; schlüssiger Grund und passendes Beispiel; erkennbare Satzvariation und logische Verknüpfung. Keine besondere politische oder inhaltliche Position vorschreiben.'}
];
const wordGoals=['Füllwörter und sinnvolle Einschränkungen unterscheiden','Unpräzise Ausdrücke sachlich umformulieren','Präzise Verben und Substantive wählen','Einen gesamten Absatz sprachlich optimieren','Präzise Sprache frei anwenden'];
const wordCriteria=[['recognition','function','precision','meaning','accuracy'],['precision','meaning','function','flow','accuracy'],['precision','meaning','function','variation','accuracy'],['precision','meaning','flow','variation','accuracy'],['precision','flow','argument','variation','accuracy']];
const wordRequired=[['recognition','function'],['precision','meaning'],['precision','meaning'],['precision','meaning','flow'],['precision','argument']];
const words=wordsVariants.map((variants,i)=>({...steps[i],...variants[0],goal:wordGoals[i],criteria:wordCriteria[i],required:wordRequired[i],checks:'Beachte genau den konkreten Wortlaut des Auftrags. Unterscheide sinnvolle Modalität und Konnektoren von leeren Füllwörtern. Präzision statt künstlicher Synonyme.'}));
const extraCourses=Object.fromEntries(Object.entries({...additionalCurriculum,...additionalWriting}).map(([id,c])=>[id,{label:c.label,stages:c.levels.map((l,i)=>({title:l.title,goal:l.goal,exercises:l.items.map(([text,checks,task],j)=>({id:c.prefix+(i+1)+'-'+(j+1),title:l.title,goal:l.goal,text,task:task||l.task,criteria:l.criteria,required:l.required,checks}))}))}]));
export const courses={
 ...extraCourses,
 'starts-v1':{label:'Satzanfänge und Satzbau',stages:steps.map((s,i)=>({...s,exercises:[s,...startsVariants[i].map(v=>({...s,...v,checks:'Maßgeblich ist der konkrete Arbeitsauftrag dieser Variante, nicht ein anderes Ausgangsbeispiel.'}))]}))},
 'words-v1':{label:'Wortwahl und Füllwörter',stages:words.map((s,i)=>({...s,exercises:wordsVariants[i].map(v=>({...s,...v}))}))}
};
const str={type:'string'},int={type:'integer'},obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false}),arr=items=>({type:'array',items}),en=values=>({type:'string',enum:values});
const string=(v,n=1500)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
function check(v,msg){if(!v)throw Error(msg)}
export function validateCourseGrade(v,step,answer){
 check(v&&Array.isArray(v.criteria)&&v.criteria.length===5,'Kriterienanzahl');
 const seen=new Set();
 for(const x of v.criteria){check(x&&step.criteria.includes(x.id)&&!seen.has(x.id)&&Number.isInteger(x.points)&&x.points>=0&&x.points<=4&&string(x.reason)&& (x.quote===null||(string(x.quote,600)&&answer.includes(x.quote))),'Kriterium oder Textbeleg');seen.add(x.id)}
 for(const k of ['strength','improvement','example','why_example','next_step'])check(string(v[k],2000),'Rückmeldung fehlt: '+k);
 const criteria=step.criteria.map(id=>({...v.criteria.find(c=>c.id===id),label:dimensions[id],max:4}));
 const total=criteria.reduce((n,x)=>n+x.points,0);
 const achieved=total>=16&&step.required.every(id=>criteria.find(x=>x.id===id).points>=3);
 return {criteria,total,achieved,strength:v.strength,improvement:v.improvement,example:v.example,why_example:v.why_example,next_step:v.next_step};
}
export function courseProgress(rows,courseId=COURSE){
 const course=courses[courseId];if(!course)throw Error('Unbekannter Kurs');
 const stages=course.stages.map(s=>{
  const exercises=s.exercises.map(e=>{const attempts=rows.filter(r=>r.stage_id===e.id).map(r=>({id:r.id,answer:r.answer,feedback:JSON.parse(r.feedback_json),model:r.model,createdAt:r.created_at}));return {id:e.id,title:e.title,goal:e.goal,text:e.text,task:e.task,criteria:e.criteria.map(id=>({id,label:dimensions[id]})),achieved:attempts.some(a=>a.feedback.achieved===true),attemptCount:attempts.length,latest:attempts.at(-1)||null}});
  return {...exercises[0],exercises,achieved:exercises.length>0&&exercises.every(e=>e.achieved),completedExercises:exercises.filter(e=>e.achieved).length};
 });
 let unlocked=true;for(const s of stages){s.unlocked=unlocked;for(const e of s.exercises)e.unlocked=unlocked;unlocked=unlocked&&s.achieved}
 return {course:courseId,label:course.label,stages,completed:stages.filter(s=>s.achieved).length,completedExercises:stages.reduce((n,s)=>n+s.completedExercises,0),exerciseCount:stages.reduce((n,s)=>n+s.exercises.length,0)};
}
export async function courseRoute(path,p,user,env,reply,chooseModel,params,modelCall){
 if(!canUseLearning(user))return reply({error:'Dieser Lernbereich ist für dein Konto noch nicht freigegeben.'},403);
 const courseId=p.courseId||COURSE;if(!Object.hasOwn(courses,courseId))return reply({error:'Unbekannter Kurs.'},400);
 const db=env.COACH_DB;
 const history=async()=>{const r=await db.prepare('SELECT * FROM coach_language_course_attempts WHERE user_id=? AND course_id=? ORDER BY created_at,id').bind(user.id,courseId).all();return r.results};
 try{
  if(path==='/pilot/course-progress')return reply(courseProgress(await history(),courseId));
  if(path==='/pilot/courses-progress'){
   const all=(await db.prepare('SELECT * FROM coach_language_course_attempts WHERE user_id=? ORDER BY created_at,id').bind(user.id).all()).results;
   const progress=Object.fromEntries(Object.keys(courses).map(id=>[id,courseProgress(all.filter(r=>r.course_id===id),id)]));
   let profile=null,warning=null;try{profile=await loadCompetencyProfile(db,user.id)}catch{warning='Kompetenzprofil derzeit nicht verfügbar. Alle Kurse bleiben nutzbar.'}
   return reply({courses:progress,recommendations:recommendCourses(profile,progress),grade:profile?.grade??10,gradeSource:profile?.gradeSource??'default',knowledgeVersion:KB_VERSION,courseAssessment:COURSE_ASSESSMENT,profileAvailable:!!profile,warning});
  }
  if(path!=='/pilot/course-submit')return reply({error:'Unbekannte Kursaktion.'},404);
  const step=courses[courseId].stages.flatMap(s=>s.exercises).find(s=>s.id===p.stageId);
  if(!step||!string(p.answer,4000)||p.answer.trim().length<5||typeof p.requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(p.requestId))return reply({error:'Ungültige Übungseinsendung.'},400);
  const rows=await history(),old=rows.find(r=>r.request_id===p.requestId);
  if(old){if(old.stage_id!==p.stageId||old.answer!==p.answer)return reply({error:'Anfrage-ID bereits verwendet.'},409);return reply({feedback:JSON.parse(old.feedback_json),model:old.model,progress:courseProgress(rows,courseId)})}
  const stage=courseProgress(rows,courseId).stages.flatMap(s=>s.exercises).find(s=>s.id===step.id);
  if(!stage.unlocked)return reply({error:'Bestehe zunächst alle Aufgaben der vorherigen Level.'},403);
  if(stage.attemptCount>=30)return reply({error:'Maximal 30 Versuche pro Aufgabe.'},409);
  const {grade}=await readProfileGrade(db,user.id);
  const context=courseContext(await loadKnowledge(db),courseId,step,grade);
  const route=chooseModel('/coach',{topic:courses[courseId].label,task:step.task,models:p.models,extended:true},env);
  if(!p.models?.[route.category])route.model='gpt-6.2-sol';route.effort='low';route.maxTokens=8500;
  const g=await assessText(env,context,p.answer,null,route,params,modelCall,{daily:true,course:true});
  const feedback=courseFeedback(formatDaily(g,context,p.answer,route),context);
  await db.prepare('INSERT OR IGNORE INTO coach_language_course_attempts(id,user_id,course_id,stage_id,request_id,answer,feedback_json,model,created_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user.id,courseId,step.id,p.requestId,p.answer,JSON.stringify(feedback),g.model,new Date().toISOString()).run();
  const after=await history(),saved=after.find(r=>r.request_id===p.requestId);check(saved&&saved.answer===p.answer&&saved.stage_id===step.id,'Einsendung konnte nicht eindeutig gespeichert werden');
  return reply({feedback:JSON.parse(saved.feedback_json),model:saved.model,progress:courseProgress(after,courseId)});
 }catch(e){if(/no such table.*coach_language_course_attempts/i.test(String(e.message)))return reply({error:'Datenbankmigration 0003_language_course.sql fehlt. Bitte zuerst in Cloudflare D1 ausführen.'},503);return reply({error:'Sprachkurs: '+String(e.message).slice(0,250)},502)}
}
