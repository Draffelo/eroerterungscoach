import {clarifyReportTask} from './report-prompt-fixes.js';
import {REPORT,modules} from './writing-modules.js';
const version=modules[REPORT].knowledge;
export const berlinDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
export async function reportDoc(db,name){
 const row=await db.prepare('SELECT payload,sha256 FROM coach_module_documents WHERE module=? AND version=? AND name=?').bind(REPORT,version,name).first();
 if(!row)throw Error('Berichtspaket unvollständig: '+name);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(row.payload));
 if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==row.sha256)throw Error('Prüfsumme stimmt nicht: '+name);
 const document=JSON.parse(row.payload);
 if(name==='cycle')return document.map(clarifyReportTask);
 if(name.startsWith('task/'))return clarifyReportTask(document);
 return document;
}
export const skillId=n=>'BER-K'+String(n).padStart(2,'0');
export const childLabels=['Für wen schreibe ich?','Wichtiges finden','Bei den Fakten bleiben','Die Reihenfolge zeigen','Den Bericht aufbauen','Sachlich schreiben','Sagen, wer etwas sah','Sätze klar verbinden','Richtig schreiben','Den Text verbessern'];
export function reportTask(t){
 return {id:t.id,event:t.event,topic:t.topic,student_task:t.prompt,form:t.kind==='regular'&&t.slot===2?'Berichtsaufgabe':'Schreibübung',planning:false,competency_ids:t.ids.map(skillId),materials:t.materials.map((text,i)=>({id:t.id+'-M'+(i+1),access:'inline',label:'Material '+(i+1),text})),task_tags:[]};
}
export function fromExample(t){
 return {id:t.id,event:t.id,topic:t.title,title:t.genre,prompt:t.student.prompt,materials:t.student.materials.map(m=>m.text),ids:t.competency_ids.map(k=>Number(k.slice(-2))),kind:'example'};
}
export async function reportContext(db,task,grade,purpose='assessment',facts=null){
 const [skills,levels,sources,rules,standards,methods]=await Promise.all(['competencies','competency_levels','sources','assessment_principles','writing_standards','teaching_methods'].map(n=>reportDoc(db,n)));
 const ids=task.competency_ids;
 const selected=skills.records.filter(s=>ids.includes(s.id));
 const targets=selected.map(s=>({id:s.id,name:s.title,grade_target:s.grade_targets[grade],probe:s.assessment_probe}));
 const anchors=levels.records.filter(r=>ids.includes(r.competency_ids[0])).map(r=>({id:r.competency_ids[0],level:r.level,anchor:r.anchor}));
 const refs=new Set(selected.flatMap(s=>s.evidence_ids).filter(id=>!/^D[567]/.test(id)||id.startsWith('D'+grade)));
 const relates=r=>r.grades.includes(grade)&&r.competency_ids.some(id=>ids.includes(id));
 const inScope=rules.records.filter(r=>r.authority==='projektmodell'||purpose==='schulaufgabe'&&['BER-B01','BER-B08'].includes(r.id));
 const applicable=[...inScope,...standards.records].filter(relates).map(r=>({id:r.id,authority:r.authority,rule:r.statement,when:r.applies_when,refs:r.evidence_ids.filter(id=>!/^D[567]/.test(id)||id.startsWith('D'+grade))}));
 const scaffold=['help','generation','adaptive'].includes(purpose)?methods.records.filter(relates).map(r=>({id:r.id,hint:r.scaffold,check:r.success_check})):[];
 applicable.forEach(r=>r.refs.forEach(id=>refs.add(id)));
 const src=sources.records.flatMap(s=>s.locators.filter(a=>refs.has(a.id)).map(a=>({id:a.id,section:a.section,url:s.url})));
 const priorities=[8,18,28,16,10,8,14,7,5,12],weights={};let remaining=100;
 const sum=ids.reduce((n,id)=>n+priorities[Number(id.slice(-2))-1],0);
 ids.forEach((id,i)=>{const weight=i===ids.length-1?remaining:Math.round(priorities[Number(id.slice(-2))-1]*100/sum);weights[id]=weight;remaining-=weight});
 return {module:REPORT,kb_version:version,assessment_version:modules[REPORT].assessment,grade,purpose,task,targets,...(scaffold.length?{scaffold}:{}),levels:anchors,rules:applicable,sources:src,weights,...(facts?{case_facts:facts}:{})};
}
export async function attempts(db,userId){
 const {results}=await db.prepare('SELECT request_id,kind,task_id,event_id,answer,feedback,assisted,first_draft,created_at FROM coach_module_attempts WHERE user_id=? AND module=? ORDER BY created_at,request_id').bind(userId,REPORT).all();
 return results.map(r=>({...r,feedback:JSON.parse(r.feedback)}));
}
export function learningProfile(history){
 return childLabels.map((label,i)=>{
  const id=skillId(i+1),evidence=[],timeline=[];
  for(const a of history){
   if(a.kind!=='regular'||/^d\d{2}-[12]$/.test(a.task_id)||!a.first_draft||a.assisted)continue;
   const rating=a.feedback.competencyRatings.find(r=>r.competency_id===id);
   if(!Number.isInteger(rating?.points))continue;
   evidence.push({event:a.event_id,task:a.task_id,points:rating.points,quote:rating.quote,at:a.created_at});
   const recent=evidence.slice(-5),weight=recent.length*(recent.length+1)/2;
   timeline.push({at:a.created_at,value:Math.round(recent.reduce((s,r,j)=>s+(j+1)*r.points,0)/weight)});
  }
  const score=timeline.at(-1)?.value??null;
  const training=history.filter(a=>a.kind==='adaptive'&&a.feedback.focus===id&&a.feedback.passed);
  const lastTraining=training[0];
  const transfer=lastTraining?new Set(evidence.filter(e=>e.at>lastTraining.created_at&&e.points>=75&&e.event!==lastTraining.event_id&&!history.some(a=>a.event_id===e.event&&a.created_at<=e.at&&(a.kind==='camp'||a.assisted))).map(e=>e.event)).size:0;
  return {id,label,score,evidence:evidence.slice(-5),timeline,transfer,stage:Math.min(3,new Set(training.map(a=>a.task_id)).size),weakEvents:new Set(evidence.slice(-5).filter(e=>e.points<75).map(e=>e.event)).size};
 });
}
const scenarios=[
 ['Abgesagte Gartenrunde','Am Dienstag blieb der Schulgarten wegen eines beschädigten Tors geschlossen. Die Gruppe zeichnete stattdessen im Werkraum Pflanzen. Wer das Tor beschädigt hatte, blieb offen.'],
 ['Verlegte Chorprobe','Die Chorprobe begann am Montag im Mehrzweckraum. Der Musiksaal wurde gereinigt. Nach der Probe brachte Juri die Noten zurück. Die genaue Uhrzeit wurde nicht festgehalten.'],
 ['Ein Fund im Treppenhaus','Am Mittwoch fand Jo im Treppenhaus einen Schlüssel. Jo gab ihn im Büro ab. Das Büro trug den Fund um 11 Uhr ein. Die Fundzeit und der Eigentümer waren unbekannt.'],
 ['Eine Brücke aus Papier','Am Projekttag knickte im Klassenraum eine Papierbrücke ein. Die Gruppe sammelte das Papier ein. Val sah einen Luftzug, aber niemand konnte die Ursache feststellen.'],
 ['Das Plakat am Fenster','In der zweiten Pause lag ein Plakat auf dem Flur vor dem Fenster. Leni hob es auf und gab es der AG zurück. Niemand hatte gesehen, wie es herunterkam.'],
 ['Der unterbrochene Film','Beim Filmabend am Freitag erlosch das Bild. Die Lehrerin schaltete den Projektor erneut ein. Danach war das Bild wieder zu sehen. Der Grund für die Unterbrechung blieb offen.'],
 ['Die vertauschten Körbe','Beim Frühstück am Mittwoch standen zwei Klassenkörbe im falschen Raum. Jan brachte sie zurück. Wer die Körbe dort abgestellt hatte, konnte niemand sagen.'],
 ['Pause am Bauzaun','Am Donnerstag entdeckte die Aufsicht einen umgefallenen Kegel neben dem Bauzaun. Sie stellte ihn auf. Niemand sah, wann er umgefallen war.'],
 ['Schulradio im Flur','Am Montag probte die Radio-AG im Flur. Der Lautsprecher blieb stumm. Nach dem Wechsel in den Musikraum war die Sendung zu hören. Die Ursache blieb offen.'],
 ['Wechsel der Tischtennisplatte','Am Dienstag in der Pause entdeckte Sinan einen Riss im Netz. Die Gruppe wechselte an die zweite Platte. Wann das Netz riss, wusste niemand.'],
 ['Die fehlende Fahrkarte','Am Donnerstag suchte Feli an der Bushaltestelle ihre Fahrkarte. Vor der Abfahrt fand sie die Karte im Seitenfach. Wer sie dorthin gesteckt hatte, blieb unbekannt.'],
 ['Fahne auf dem Sportplatz','Beim Schulfest lag eine Fahne am Tor. Noah gab sie am Stand ab. Wann die Fahne heruntergefallen war, sah niemand.'],
 ['Ein offener Wasserhahn','Nach dem Kunstunterricht hörte Esma Wasser laufen. Sie schloss am Waschbecken den Hahn und meldete es der Lehrerin. Wer ihn geöffnet hatte, wurde nicht festgestellt.'],
 ['Licht beim Vorlesen','Beim Vorlesen am Freitag erlosch die Tischlampe. Ayo rückte mit dem Buch zum Fenster und las weiter. Der Grund für das Erlöschen blieb offen.'],
 ['Die nasse Malkiste','Vor der Kunststunde entdeckte die Klasse Wasser in einer Malkiste. Die Lehrerin legte die Pinsel zum Trocknen aus. Woher das Wasser kam, war unbekannt.'],
 ['Verschobene Pflanzaktion','Am Dienstag fehlten der Garten-AG beim Treffpunkt die Schaufeln. Die Gruppe sortierte zunächst Samen. Nach der Pause brachte Lou die Schaufeln. Wer sie vorher hatte, blieb offen.'],
 ['Parkplatz für Roller','Beim Rundgang vor der ersten Stunde lag ein Roller vor dem Schuppen. Der Hausmeister stellte ihn an den Ständer. Wem er gehörte, war unbekannt.'],
 ['Panne beim Kopieren','Am Mittwoch stoppte der Kopierer während des Druckens. Die Lehrerin verteilte die vorhandenen Blätter an Zweierteams. Der Grund für die Störung stand nicht in der Notiz.'],
 ['Die leere Futterstelle','Beim Besuch am Donnerstag fand der Naturkurs die Futterstelle leer. Vor Unterrichtsende füllte die Gruppe Körner nach. Welche Tiere zuvor dort waren, sah niemand.'],
 ['Gast beim Brettspieltreff','Beim Spielenachmittag flog ein kleiner Vogel durch die offene Tür in die Aula. Die Gruppe rückte von der Tür ab. Kurz darauf flog der Vogel wieder hinaus. Die Vogelart wurde nicht bestimmt.']
];
const prompts=[
 ['Wer braucht diese Nachricht und wozu?','Ersetze einen unpassenden Einstieg wie „Ihr glaubt es nie!“ durch einen passenden.','Berichte einem abwesenden Kind in zwei Sätzen.','Schreibe einen passenden Einstieg für das Schulbüro und erkläre deine Auswahl.'],
 ['Markiere zwei wesentliche Angaben.','Verbessere „Etwas geschah an der Schule“ durch einen genauen Satz.','Fasse den Kern in zwei Sätzen zusammen.','Wähle die drei wichtigsten Informationen für das Büro und begründe eine Auswahl.'],
 ['Was ist sicher und was ist unbekannt?','Ein Kind schreibt „Wir kennen den Grund ganz genau“. Prüfe und verbessere den Satz anhand der Notiz.','Formuliere einen gesicherten Satz und kennzeichne einen offenen Punkt.','Verfasse eine kurze Meldung ohne zusätzliche Vermutungen.'],
 ['Nenne zwei zeitlich geordnete Schritte.','Eine Freundin nennt zuerst die Folge und hält sie für die Ursache. Stelle die Zeitfolge richtig dar.','Verbinde zwei belegte Schritte mit einem Zeitwort.','Stelle den Ablauf für ein abwesendes Kind nachvollziehbar dar.'],
 ['Wähle einen passenden Anfang.','Verbessere den Schluss „Das war alles sehr toll“ anhand der bekannten Folge.','Notiere Anfang, Hergang und Ergebnis.','Schreibe eine Kurzmeldung in sinnvoller Reihenfolge.'],
 ['Welches Ereignis lässt sich beobachten?','Ersetze „Das war ein riesiges Drama“ durch einen sachlichen Satz.','Schreibe zwei präzise Beobachtungssätze.','Berichte dem Büro ohne Ausschmückungen.'],
 ['Welche Angaben sind belegt?','Verbessere „Jeder wusste von Anfang an alles“. Was lässt die Quelle offen?','Gib in zwei Sätzen wieder, was die Notiz belegt.','Fasse die Beobachtung für einen anderen Leser mit kenntlichem Quellenbezug zusammen.'],
 ['Welche Handlung geschah zuerst?','Ersetze den unklaren Satz „Dann machte er das“ durch eine genaue Beschreibung aus der Notiz.','Verbinde zwei Aussagen so, dass klar ist, wer handelt.','Stelle das Geschehen in zwei klar verbundenen Sätzen dar.'],
 ['Schreibe einen vollständigen Satz mit richtigem Satzanfang und Punkt.','Prüfe „das war am schulgebäude“ auf Großschreibung. Schreibe den Satz richtig.','Schreibe einen Satz mit einem korrekt abgegrenzten Nebensatz.','Schreibe zwei Sätze über die Notiz und kontrolliere die Satzgrenzen.'],
 ['Finde eine Stelle, an der der Satz „Irgendwer tat irgendwas“ zu ungenau ist.','Ersetze diese ungenaue Meldung durch einen belegten Satz.','Schreibe einen ersten Satz und verbessere ein konkretes Detail.','Zeige zwei Fassungen und erkläre, welche Änderung dem Leser hilft.']
];
export async function dailyTask(db,user,history,profile){
 const day=berlinDay(),select=db.prepare('SELECT payload FROM coach_module_daily WHERE user_id=? AND module=? AND day=?').bind(user.id,REPORT,day);
 const existing=await select.first();if(existing)return clarifyReportTask(JSON.parse(existing.payload));
 const goal=learningProfile(history).filter(g=>g.weakEvents>=2).sort((a,b)=>a.score-b.score)[0];
 if(!goal)return null;
 const used=new Set((await db.prepare('SELECT payload FROM coach_module_daily WHERE user_id=? AND module=?').bind(user.id,REPORT).all()).results.map(r=>JSON.parse(r.payload).event));
 const index=scenarios.findIndex((_,j)=>!used.has('adaptive-'+j));if(index<0)return null;
 const [topic,material]=scenarios[index],skill=Number(goal.id.slice(-2));
 const t=clarifyReportTask({id:day,event:'adaptive-'+index,kind:'adaptive',title:['Erkennen','Korrigieren','Anwenden','Transfer'][goal.stage],topic,prompt:prompts[skill-1][goal.stage],materials:[material],ids:[skill],minutes:7,focus:goal.id});
 if(profile.difficulty==='advanced')t.prompt+=' Erkläre kurz an einer Textstelle, wie du entschieden hast.';
 await db.prepare('INSERT OR IGNORE INTO coach_module_daily VALUES(?,?,?,?)').bind(user.id,REPORT,day,JSON.stringify(t)).run();
 return clarifyReportTask(JSON.parse((await select.first()).payload));
}
