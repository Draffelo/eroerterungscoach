import {reportDoc,reportTask} from './report-learning.js';
const cases=[
 ['Feldbuch am Teich','Am Donnerstag zeichnete die 5a am Schulteich. Um 10 Uhr fiel Samis Feldbuch vom Steg ins flache Wasser.','Die Lehrerin holte das Buch mit einem Kescher heraus. Drei Seiten waren nass. Warum das Buch fiel, sah niemand.'],
 ['Sturz beim Hallenwechsel','Am Dienstag in der zweiten Pause ging Lou vom Hof zur Turnhalle. Am Seiteneingang stürzte Lou. Die Aufsicht begleitete Lou ins Büro.','Mara sah ein Springseil neben der Tür liegen. Sie konnte nicht erkennen, ob Lou es berührte. Eine genaue Uhrzeit wurde nicht festgehalten.'],
 ['Ein Rad beim Start','Beim Radtag am Montag kippte am Startplatz ein abgestelltes Rad. Nils stellte es wieder auf.','Eda stand neben dem Zaun und sah einen Riemen am Rad hängen. Tom kam erst nach dem Geräusch hinzu. Die Ursache des Umkippens ist ungeklärt.']
];
export const examBank=cases.map(([topic,...notes],i)=>({id:'exam-'+i,event:'exam-'+i,title:'Unfallbericht',topic,kind:'school',prompt:'Berichte der abwesenden Klassenleitung über das Ereignis. Ordne Ort und Zeit ein, schildere den Hergang, die Beobachtungen und die bekannten Folgen.',materials:notes,ids:[1,2,3,4,5,6,7,8,9]}));
export async function reportTopics(db,state){
 const cycle=await reportDoc(db,'cycle'),groups=new Map();
 for(const t of cycle){
  const key=t.day+'-'+t.slot,e=state?.data?.[key];if(!e)continue;
  const g=groups.get(t.event)||{id:t.event,topic:t.topic,pieces:[],notes:'',basis:t};
  const seen=new Set();
  const versions=[...(e.archivedAttempts||[]),...(e.attempts||[])].map((a,i)=>['Fassung '+(i+1),a.answer]);
  for(const [kind,value] of [...versions,['Entwurf',e.answer],['Überarbeitung',e.revisionDraft]]){
   if(typeof value==='string'&&value.trim()&&!seen.has(value)){seen.add(value);g.pieces.push({id:key+':'+kind,key,label:'Tag '+(t.day+1)+' · Aufgabe '+(t.slot+1)+' · '+kind,task:t.prompt,kind,planning:false,text:value});}
  }
  if(e.planNotes?.trim()&&!g.pieces.some(x=>x.planning&&x.text===e.planNotes)){
   g.notes=e.planNotes;
   g.pieces.push({id:key+':plan',key,label:'Notizbuch · Aufgabe '+(t.slot+1),task:t.prompt,kind:'plan',planning:true,text:e.planNotes});
  }
  if(g.pieces.length||g.notes)groups.set(t.event,g);
 }
 return [...groups.values()];
}
export function schoolExercise(group,topicId){
 if(!group)return examBank.find(t=>t.id===topicId);
 return {...group.basis,id:'workshop-'+group.id,kind:'school',prompt:'Verfasse aus deinen Vorarbeiten einen vollständigen Bericht für die abwesende Klassenleitung. Prüfe jede Angabe am Originalmaterial.',ids:[1,2,3,4,5,6,7,8,9]};
}
