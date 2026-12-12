// Separate entry points: abilities, training camp, rewards.
(()=>{
 const $=id=>document.getElementById(id),root=$('learningContent'),dialog=$('learningDialog');
 const add=(p,tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;p.append(e);return e};
 const button=(p,t,fn,primary=false)=>{const b=add(p,'button',t,primary?'primary':'');b.type='button';b.onclick=fn;return b};
 const areas=[
 {id:'argument',course:'argument-v1',label:'Argumentation',desc:'Inhalt und Begründungstiefe',criteria:['ideas','logic']},
 {id:'evidence',course:'evidence-v1',label:'Beispiele und Belege',desc:'Konkretisierung und Aussagekraft',criteria:['evidence']},
 {id:'starts',label:'Satzanfänge und Satzbau',desc:'Funktionale Satzvariation',style:['syntax'],patterns:['starts','syntax'],course:'starts-v1'},
 {id:'words',label:'Wortwahl und Füllwörter',desc:'Präzision, Wortschatz und Sachlichkeit',style:['precision','vocabulary','register'],patterns:['filler','repetition','precision','register'],course:'words-v1'},
 {id:'transitions',course:'transitions-v1',label:'Übergänge und Textfluss',desc:'Logische Verknüpfungen und eindeutige Bezüge',style:['connections'],patterns:['transitions','reference']},
 {id:'structure',course:'structure-v1',label:'Aufbau und Gliederung',desc:'Einleitung, Hauptteil, Gegenposition und Schluss'},
 {id:'judgment',course:'judgment-v1',label:'Abwägung und Urteil',desc:'Gewichtung und Differenzierung',criteria:['judgment']},
 {id:'accuracy',course:'accuracy-v1',label:'Sprachrichtigkeit',desc:'Grammatik, Rechtschreibung, Zeichensetzung',criteria:['accuracy']}
 ];
 const canLearn=()=>isAdmin()||(account?.role==='student');
 let campInfo=null,nativeProfile=null,profile=null,courses={},wallet=null,view='',home='',active=null,session=0,busy=false,pending=null,drafts=new Map(),diagnosisQueue=Promise.resolve(),pendingKeys=new Set(),dirtyKeys=new Set(),lastDiagnosisStart=0,diagnosisError='';
 const alive=g=>g===session&&dialog.open;
 let walletTarget=null;
 async function api(path,p={}){if(!canLearn()||!token)throw Error('Bitte mit einem freigegebenen Konto anmelden.');const r=await fetch(url+'/pilot/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(path==='rewards'&&walletTarget?{...p,userId:walletTarget}:p),signal:AbortSignal.timeout(145000)});let f;try{f=await r.json()}catch{throw Error('Serverantwort ungültig.')}if(!r.ok){const e=Error(f.error||'Anfrage fehlgeschlagen.');e.status=r.status;throw e}return f}
 const section=(title,desc)=>{const p=add(root,'div','','learnPanel');add(p,'h2',title);if(desc)add(p,'p',desc,'learnMuted');return p};
 const status=t=>$('learningStatus').textContent=t;
 function setView(v,title){view=v;root.replaceChildren();$('learningTitle').textContent=title;$('learningBack').hidden=v===home;status('');$('learningBody').scrollTop=0}
 function meter(p,label,points,max){const r=add(p,'div','','learnMeter');const line=add(r,'div','','learnLine');add(line,'span',label);add(line,'strong',points+'/'+max);const bar=add(r,'div','','learnTrack');const f=add(bar,'div','','learnFill');f.style.width=(100*points/max)+'%';f.dataset.tone=points/max>=.8?'good':points/max>=.6?'mid':'focus'}
 function adminProfile(f){
  // The admin test contains different school levels; use grade 10 only, no mixed-level average.
  const ts=(f.topics||[]).filter(t=>/Klasse 10|Mittelstufe/i.test(t.target_grade||'')||t.target_grade==='middle');
  return {abilities:areas.map(a=>{const ev=ts.flatMap(t=>[...(t.latest.criteria||[]).filter(x=>a.criteria?.includes(x.id)),...(t.latest.style||[]).filter(x=>a.style?.includes(x.id))].map(x=>({...x,topic:t.topic,at:t.latest.at,revision:t.first.seq!==t.latest.seq})));return {id:a.id,label:a.label,score:ev.length?Math.round(ev.reduce((n,x)=>n+x.points/x.max,0)/ev.length*100):null,count:ev.length,total:ev.length,evidence:ev.map(x=>({...x,pointsLabel:x.points+'/'+x.max}))}}),patterns:f.patterns||[],analyzed:ts.length,textCount:ts.length,pending:[],admin:true};
 }
 async function fetchProfile(){return isAdmin()?adminProfile(await api('language-profile',{packageVersion:'1.3'})):api('student-abilities')}
 const findAbility=id=>profile?.abilities?.find(x=>x.id===id);
 const patternsFor=a=>(profile?.patterns||[]).filter(x=>a.patterns?.includes(x.id));
 function vas(p,a,withDetails=true){
  const v=findAbility(a.id),n=v?.score??null,row=add(p,'div','','vasRow'),left=add(row,'div','','vasName');add(left,'strong',a.label);add(left,'small',v?.count?((profile?.admin?'Testkriterien: ':'Aufgaben: ')+v.count):'Noch nicht ausreichend geprüft','learnMuted');
  const graph=add(row,'div','','vasGraph');const track=add(graph,'div','','vasTrack'+(n===null?' vasUnknown':''));
  if(n!==null){const fill=add(track,'div','','vasFill');fill.style.width=n+'%';fill.dataset.tone=n>=80?'good':n>=60?'mid':'focus';const mark=add(track,'span','','vasMark');mark.style.left=n+'%';track.setAttribute('role','meter');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(n));track.setAttribute('aria-label',a.label)}
  const ticks=add(graph,'div','','vasTicks');for(const t of ['0','25','50','75','100'])add(ticks,'span',t);
  const number=add(row,'strong',n===null?'–':String(n),'vasNumber');if(n!==null)number.dataset.tone=n>=80?'good':n>=60?'mid':'focus';
  if(withDetails){const detail=button(row,'Details →',()=>renderAbility(a));detail.className='vasDetail';}else row.classList.add('vasNoDetail');
 }

 function renderAbilities(){
  setView('abilities','Mein Fähigkeitsstand');
  if(!nativeProfile){const p=section('Meine Schreibfähigkeiten');add(p,'p','Noch keine Fähigkeitsdaten verfügbar.');button(p,'Erneut laden',()=>load('abilities'));return}
  window.coachCompetencyUI.render(root,nativeProfile,{admin:isAdmin()});
  const actions=section('Weiter üben');button(actions,'Zum Trainingslager',()=>load('camp'),true);button(actions,isAdmin()?'Individuelle Übungen →':'Meine individuellen Übungen →',()=>openPersonalHistory());
  if(isAdmin())add(actions,'p','Hier siehst du deine eigenen regulären Testaufgaben. Schülerprofile findest du in der Nutzerverwaltung.','learnMuted');
 }
 function dateLabel(at,full=false){const d=new Date(at||'');if(!Number.isFinite(d.getTime()))return '';return new Intl.DateTimeFormat('de-DE',full?{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}:{day:'2-digit',month:'2-digit'}).format(d)}
 function historyChart(p,history){
  if(!history.length){add(p,'p','Noch kein zeitlicher Verlauf verfügbar.','learnMuted');return}
  const chart=add(p,'div','','abilityChart');const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');const narrow=window.innerWidth<=700,W=narrow?340:640,H=narrow?230:225;svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','Chronologischer Verlauf der bewerteten Aufgaben von 0 bis 100. '+history.map(x=>(dateLabel(x.at,true)||'Aufgabe '+x.day+'/'+x.part)+': '+x.score+' Punkte, Mittelwert '+x.average).join('; '));chart.append(svg);
  function node(tag,attrs,t){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(t!==undefined)n.textContent=t;svg.append(n);return n}
  const L=narrow?32:39,R=W-22,T=17,B=H-44,px=i=>history.length===1?(L+R)/2:L+(R-L)*i/(history.length-1),py=n=>B-(B-T)*n/100;
  for(const n of [0,25,50,75,100]){node('line',{x1:L,x2:R,y1:py(n),y2:py(n),stroke:'#dce4ec','stroke-width':1});node('text',{x:L-9,y:py(n)+4,'text-anchor':'end',fill:'#536579','font-size':11},n)}
  const pts=history.map((x,i)=>px(i)+','+py(x.average)).join(' ');
  if(history.length>1)node('polyline',{points:pts,fill:'none',stroke:'#315b87','stroke-width':2.8,'stroke-linecap':'round','stroke-linejoin':'round'});
  history.forEach((x,i)=>{const a=node('circle',{cx:px(i),cy:py(x.score),r:3.7,fill:'#fff',stroke:'#8c9aaa','stroke-width':1.7});const tip=document.createElementNS(ns,'title');tip.textContent=(dateLabel(x.at,true)||'Aufgabe '+x.day+'/'+x.part)+' · '+x.topic+' · '+x.score+' Punkte';a.append(tip);node('circle',{cx:px(i),cy:py(x.average),r:history.length>15?2.5:4,fill:'#315b87'})});
  const indices=narrow?(history.length<=3?history.map((_,i)=>i):[0,Math.round((history.length-1)/2),history.length-1]):(history.length<=5?history.map((_,i)=>i):[0,Math.round((history.length-1)/3),Math.round(2*(history.length-1)/3),history.length-1]);
  for(const i of new Set(indices)){const x=history[i];node('text',{x:px(i),y:H-24,'text-anchor':history.length===1?'middle':i===0?'start':i===history.length-1?'end':'middle',fill:'#536579','font-size':11},dateLabel(x.at)||('Aufgabe '+(i+1)));node('text',{x:px(i),y:H-9,'text-anchor':history.length===1?'middle':i===0?'start':i===history.length-1?'end':'middle',fill:'#536579','font-size':10},'Tag '+x.day+' / '+x.part)}
  const legend=add(p,'div','','abilityChartLegend');add(legend,'span','● Mittelwert der letzten 5 Aufgaben','abilityTrendLegend');add(legend,'span','○ Einzelbewertung','abilitySingleLegend');
  if(history.length===1)add(p,'small','Erste Bewertung – ein Verlauf entsteht mit weiteren Aufgaben.','learnMuted');
  else add(p,'small','Chronologisch nach Einsendung; pro Aufgabe zählt die zuletzt gewertete Fassung.','learnMuted');
 }
 function renderAbility(a){active=a;setView('ability',a.label);const p=section(a.label,a.desc);vas(p,a,false);const v=findAbility(a.id);
  const history=Array.isArray(v?.history)?v.history:[];
  add(p,'h3','Zeitlicher Verlauf');
  if(profile?.admin)add(p,'p','Für den Admin-Test sind keine vergleichbaren Verlaufswerte verfügbar.','learnMuted');else historyChart(p,history);
  const details=section('Gewertete Aufgaben');const evidence=history.length?history.slice().reverse():(v?.evidence||[]);
  if(!evidence.length)add(details,'p','Noch keine ausreichenden Bewertungsbelege.','learnMuted');
  for(const x of evidence){const d=add(details,'details','','abilityEvidence');const head=add(d,'summary');const title=add(head,'span','','abilityEvidenceTitle');add(title,'strong',x.topic+(x.day?' · Tag '+x.day+', Aufgabe '+x.part:''));const date=dateLabel(x.at,true);add(title,'small',[date,x.revision?'Überarbeitete Fassung':'Erste erfasste Fassung',x.countsTowardCurrent===false?'Ältere Bewertung':''].filter(Boolean).join(' · '),'learnMuted');add(head,'strong',x.pointsLabel||x.points+'/4','abilityEvidenceScore');add(head,'span','⌄','abilityChevron');const body=add(d,'div','','abilityEvidenceBody');if(x.quote)add(body,'blockquote',x.quote);add(body,'p',x.reason||'Keine weitere Erläuterung.')}
  const pats=patternsFor(a).filter(pat=>pat.latestTopics>0||pat.recurring);
  if(pats.length){const c=section('Wiederkehrende Sprachmuster');for(const pat of pats){const d=add(c,'details','','abilityEvidence');const head=add(d,'summary');add(head,'strong',pat.label);add(head,'strong',pat.latestTopics+'/'+pat.latestAssessed,'abilityEvidenceScore');add(head,'span','⌄','abilityChevron');const body=add(d,'div','','abilityEvidenceBody');if(pat.recurring)add(body,'p','Wiederkehrender Schwerpunkt','learnFocus');for(const e of pat.repeatedExpressions||[])add(body,'p','„'+e.expression+'“ · '+e.topics+' Aufgaben');for(const x of pat.examples||[]){const box=add(body,'div','','learnExample');add(box,'small',x.topic);add(box,'blockquote',x.quote);add(box,'p',x.diagnosis);add(box,'strong',x.alternative);add(box,'p',x.reason,'learnMuted')}}}
 }
 function courseFocus(a){return patternsFor(a).filter(x=>x.latestTopics>0).sort((a,b)=>b.latestTopics-a.latestTopics)}
 const transferLabels={practicing:'Wird trainiert',repeat:'Erneut üben',awaiting:'Transfer noch offen',confirmed:'Im Schreiben verbessert'};
 async function openPersonalHistory(offset=0,studentId=null){
  if(busy||!canLearn())return;
  const g=session,auth=token;busy=true;setView('personal-history','Individuelle Lernentwicklung');add(root,'p','Lernverlauf wird geladen …');
  try{
   if(isAdmin()&&!studentId){const users=(await accountApi('/admin/users')).users.filter(u=>u.modules.includes('argument'));if(!alive(g)||auth!==token)return;
    setView('personal-history','Individuelle Lernentwicklung');const pick=section('Schülerkonto wählen');for(const u of users){const b=add(pick,'button',u.displayName);b.onclick=()=>openPersonalHistory(0,u.id)}return}
   const h=await api('adaptive-history',{offset,userId:studentId});if(!alive(g)||auth!==token)return;
   setView('personal-history','Individuelle Lernentwicklung');
   const p=section(isAdmin()?'Individuelle Übungen':'Mein persönlicher Lernverlauf');
   const stats=add(p,'div','','personalHistoryStats');for(const [n,t] of [[h.counts.passed,'Bestanden'],[h.counts.attempted,'Noch nicht bestanden'],[h.counts.coins,'Münzen verdient']]){const k=add(stats,'div');add(k,'strong',String(n));add(k,'small',t)}
   add(p,'p','Verpasste Aufgaben verfallen ohne Nachteile. Die Münzen sind vom Fähigkeitsstand getrennt.','learnMuted');
   const goals=section('Meine Trainingsziele');
   if(!h.goals.length)add(goals,'p','Noch keine individuellen Übungen vorhanden.','learnMuted');
   for(const a of h.goals){
    const d=add(goals,'details','','personalGoalHistory'),sum=add(d,'summary'),left=add(sum,'span');add(left,'strong',a.label);add(left,'small',a.goal,'learnMuted');const tag=add(sum,'span',transferLabels[a.status]||a.status,'personalTransferStatus');tag.dataset.state=a.status;
    add(d,'p',a.passedCount+' bestandene individuelle Aufgaben · Letzte Stufe: '+a.lastStage);
    if(a.status==='confirmed')add(d,'p',a.planVersion==='2.0.0'?'Du hast das Gelernte bei zwei neuen Schreibthemen ohne bekannte App-Hilfe gezeigt. Das ist ein Lernhinweis, kein endgültiger Nachweis.':'In zwei neuen eigenständigen Texten zeigte sich eine Verbesserung. Das ist ein Lernhinweis, kein endgültiger Nachweis.','learnMuted');
    else if(a.status==='awaiting')add(d,'p','Die Transferübung ist bestanden. Jetzt zählt die Anwendung in neuen regulären Schreibaufgaben.','learnMuted');
    else add(d,'p','Nächste Übungsstufe: '+a.nextStage,'learnMuted');
    if(a.planVersion==='2.0.0'&&a.passDay){const n=add(d,'p','Selbst angewendet: '+a.transferProgress+' von '+a.transferRequired+' verschiedenen Schreibthemen');const bar=add(d,'progress');bar.max=a.transferRequired;bar.value=a.transferProgress;bar.setAttribute('aria-label','Nachweis in neuen Schreibthemen');if(a.status==='repeat')add(d,'p','Bei mehreren neuen Aufgaben war das noch schwierig. Deshalb übst du diese Fähigkeit noch einmal. Deine Münzen bleiben erhalten.','learnMuted');if(a.transferProgress<2)add(d,'small','Es zählen erste Texte ohne bekannte App-Hilfe und mindestens 75 %. Mehrere Aufgaben zum selben Thema zählen nur einmal.','learnMuted')}
    if(a.passDay){const observations=add(d,'div','','personalObservations');add(observations,'h4','Anwendung im regulären Schreiben');if(!a.observations.length)add(observations,'p','Noch keine passenden neuen Erstfassungen ausgewertet.','learnMuted');
     for(const x of a.observations){const r=add(observations,'div','','personalObservation');add(r,'strong',x.topic+' · '+dateLabel(x.at)+(a.planVersion==='2.0.0'?' · '+x.points+' %':''));const q=add(r,'span',x.outcome==='clear'?'Sicher angewendet':x.outcome==='weak'?'Weiterer Übungsbedarf':'Nicht eindeutig','personalTransferStatus');q.dataset.state=x.outcome==='clear'?'confirmed':x.outcome==='weak'?'repeat':'awaiting';add(r,'p',x.reason);if(x.quote)add(r,'blockquote',x.quote)}
    }
   }
   const list=section('Bisherige Tagesaufgaben');
   if(!h.items.length)add(list,'p','Noch keine Aufgaben gespeichert.','learnMuted');
   for(const x of h.items){
    const d=add(list,'details','','personalGoalHistory'),sum=add(d,'summary'),left=add(sum,'span');add(left,'strong',x.title);add(left,'small',x.day+' · '+x.stage+' · '+x.label,'learnMuted');
    const tag=add(sum,'span',({passed:'✓ Bestanden · 10 Münzen',attempted:'Nicht bestanden',expired:'Verfallen',open:'Heute offen'})[x.status],'personalTransferStatus');tag.dataset.state=x.status==='passed'?'confirmed':x.status==='attempted'?'repeat':'awaiting';
    add(d,'h4',x.topic);add(d,'blockquote',x.material);add(d,'p',x.task);
    for(const [i,a] of x.attempts.entries()){const f=a.feedback,k=add(d,'details','','personalHistoryAttempt');add(k,'summary','Versuch '+(i+1)+' · '+f.total+'/'+f.max+' Punkte');add(k,'p',a.answer);if(f.helpUsed===true)add(k,'small','Mit App-Denkhilfe bearbeitet.','learnMuted');add(k,'strong','Rückmeldung');add(k,'p',f.strength);if(!f.achieved)add(k,'p',f.improvement);for(const c of f.criteria||[])add(k,'p',c.label+' · '+c.points+'/'+c.max+': '+c.reason)}
   }
   if(offset>0)button(list,'← Neuere Aufgaben',()=>openPersonalHistory(Math.max(0,offset-30),studentId));
   if(h.nextOffset!==null)button(list,'Ältere Aufgaben →',()=>openPersonalHistory(h.nextOffset,studentId));
  }catch(e){if(alive(g)&&auth===token){root.replaceChildren();add(root,'p',e.message);button(root,'Erneut versuchen',()=>openPersonalHistory(offset,studentId))}}finally{busy=false}
 }
 const courseMax=f=>f?.max===100?100:20;
 const courseResult=f=>Number.isInteger(f?.total)?f.total+'/'+courseMax(f)+' · '+Math.round(100*f.total/courseMax(f))+' %':'Ohne Punktzahl';
 const friendly=(host,t)=>{if(typeof richTask==='function')richTask(host,t);else host.textContent=t||'';return host};
 function renderCamp(){
  setView('camp','Trainingslager');const p=section('Dein Trainingslager','Gezielt üben · passend zu deinem Fähigkeitsstand');
  window.externalEssays?.camp(p);
  add(p,'p','Für jede erstmals bestandene Aufgabe erhältst du 5 Münzen. Wiederholungen dienen dem Üben und bringen keine zusätzlichen Münzen.');button(p,isAdmin()?'Individuelle Lernentwicklung →':'Meine individuelle Lernentwicklung →',()=>openPersonalHistory());
  if(wallet) {const line=add(p,'div','','coinLine');add(line,'strong','◉ '+wallet.own.balance+' Münzen verfügbar','coinTotal');button(line,'Zum Münzshop →',()=>load('shop'))}
  else {add(p,'p','Der Münzshop ist noch nicht verfügbar. Bestandene Übungen werden dennoch für das spätere Münzkonto gespeichert.','learnMuted');button(p,'Münzshop öffnen',()=>load('shop'))}
  if(campInfo){
   add(p,'small','Bewertung nach Bayern 2.0 · Klasse '+campInfo.grade+(campInfo.gradeSource==='default'?' (vorläufig)':'')+' · Aufgabenbestand für Klasse 10','learnMuted');
   add(p,'small','Die Übungen trainieren gezielt einzelne Fähigkeiten. Sie verändern deinen Fähigkeitsstand nicht direkt.','learnMuted');
  }
  const recommended=(campInfo?.recommendations||[]).filter(r=>areas.some(a=>a.course===r.courseId)&&courses[r.courseId]);
  if(recommended.length){
   const rec=section('Das könntest du als Nächstes üben','Vorschläge aus deinen bisherigen Schreibaufgaben. Du entscheidest, welchen Kurs du öffnest.');
   for(const r of recommended){const a=areas.find(x=>x.course===r.courseId),card=add(rec,'div','','campRecommendation'),head=add(card,'div','','learnLine');add(head,'strong',a.label);add(head,'small',r.score+' % · '+r.weakCount+' von '+r.count+' Aufgaben mit Übungsbedarf','learnMuted');
    add(card,'p',window.coachCompetencyUI?.label(r.competencyId)||a.desc);
    if(r.sharedLanguage)add(card,'small','Dein Fähigkeitsstand zeigt allgemeinen Übungsbedarf beim klaren Schreiben. Ob Satzbau oder Wortwahl die Ursache ist, lässt sich daraus allein nicht erkennen.','learnMuted');
    if(r.nextAction)friendly(add(card,'p'),r.nextAction);
    button(card,'Jetzt üben →',()=>renderCourse(a),true);
   }
  }else add(p,'p',campInfo?.profileAvailable?'Momentan gibt es keinen ausreichend belegten offenen Kursschwerpunkt. Du kannst jeden Kurs frei wählen.':'Dein Fähigkeitsstand ist noch nicht verfügbar. Du kannst trotzdem jeden Kurs frei wählen.','learnMuted');
  const grid=add(root,'div','','learnGrid');for(const a of areas){const course=courses[a.course];const c=add(grid,course?'button':'div','','learnTile '+(course?'campTileActive':'campTileInactive'));if(course){c.type='button';c.onclick=()=>renderCourse(a);c.setAttribute('aria-label',a.label+' – '+course.completedExercises+' von '+course.exerciseCount+' Aufgaben bestanden');}add(c,'span',a.label,'campTileTitle');add(c,'span',a.desc,'learnMuted campTileDescription');if(course){const m=add(c,'span','','learnMeter campTileMeter');const line=add(m,'span','','learnLine');add(line,'span','Bestandene Aufgaben');add(line,'strong',course.completedExercises+'/'+course.exerciseCount);const track=add(m,'span','','learnTrack');const fill=add(track,'span','','learnFill');fill.style.width=(100*course.completedExercises/course.exerciseCount)+'%';fill.dataset.tone=course.completedExercises/course.exerciseCount>=.8?'good':course.completedExercises/course.exerciseCount>=.6?'mid':'focus';const bottom=add(c,'span','','learnLine');add(bottom,'small',course.completed+'/5 Level abgeschlossen','learnMuted');add(bottom,'span','→','campTileArrow')}else add(c,'span',a.course?'Kurs konnte nicht geladen werden.':'Kurs noch in Vorbereitung.','learnMuted campTileDescription')}
 }
 function renderCourse(a){
  active=a;setView('course',a.label);const course=courses[a.course];if(!course){add(section('Kurs nicht verfügbar'),'p','Bitte später erneut laden.');return}
  const p=section(a.label,course.exerciseCount+' Übungen · fünf aufeinander aufbauende Level');meter(p,'Bestandene Aufgaben',course.completedExercises,course.exerciseCount);add(p,'p','Bestehe alle vier Aufgaben eines Levels, um das nächste freizuschalten. Pro bestandener Aufgabe erhältst du einmalig 5 Münzen.','learnMuted');
  const legend=add(p,'div','','levelLegend');for(const [state,label] of [['done','✓ Abgeschlossen'],['available','● Verfügbar'],['locked','🔒 Gesperrt']]){const x=add(legend,'span',label,'levelStatus');x.dataset.state=state}
  const current=course.stages.findIndex(x=>x.unlocked&&!x.achieved);
  for(const [i,s] of course.stages.entries()){
   const state=!s.unlocked?'locked':s.achieved?'done':'available';
   const panel=add(root,'section','','learnPanel levelPanel');panel.dataset.state=state;
   const head=add(panel,'div','','levelHead');const num=add(head,'div',String(i+1),'levelNumber');num.setAttribute('aria-hidden','true');
   const title=add(head,'div','','levelTitle');add(title,'h2','Level '+(i+1)+' · '+s.title);add(title,'p',s.goal,'learnMuted');
   const badge=add(head,'span',state==='done'?'✓ Abgeschlossen':state==='available'?'● Verfügbar':'🔒 Gesperrt','levelStatus');badge.dataset.state=state;
   const progress=add(panel,'div','','levelProgress');for(const e of s.exercises){const q=add(progress,'span');q.dataset.done=e.achieved?'yes':'no';q.setAttribute('aria-hidden','true')}
   add(panel,'small',s.completedExercises+'/'+s.exercises.length+' Aufgaben bestanden','levelCount');
   if(!s.unlocked){add(panel,'p','Zuerst alle Aufgaben der vorherigen Level abschließen. Bereits erreichte Ergebnisse bleiben erhalten.','learnMuted');continue}
   const d=add(panel,'details','','levelTasks');d.open=i===current;add(d,'summary',s.achieved?'Abgeschlossene Übungen ansehen':'Übungen anzeigen');
   for(const [j,e] of s.exercises.entries()){
    const row=add(d,'div','','campExercise levelExercise');row.dataset.done=e.achieved?'yes':'no';const l=add(row,'div');add(l,'strong',(e.achieved?'✓ ':'')+'Übung '+(j+1)+(e.achieved?' · bestanden':''));add(l,'small',e.latest?'Letzter Versuch: '+courseResult(e.latest.feedback)+' · '+e.attemptCount+' Versuche':'5 Münzen beim erstmaligen Bestehen','learnMuted');button(row,e.achieved?'Wiederholen':'Starten →',()=>renderExercise(a,e.id),!e.achieved);
   }
  }
  add(p,'small','Neue Bewertung: mindestens 80/100 Punkte, alle Kernanforderungen erfüllt und die zugehörigen Fähigkeiten mindestens 75 %. Alte Ergebnisse bleiben unverändert.','learnMuted');
 }
 function findExercise(a,id){const c=courses[a.course],i=c.stages.findIndex(s=>s.exercises.some(e=>e.id===id));return {c,i,e:c.stages[i]?.exercises.find(e=>e.id===id)}}
 function renderExercise(a,id){const {c,i,e}=findExercise(a,id);if(!e?.unlocked)return;active=a;setView('exercise',a.label+' · '+e.title);const p=section('Level '+(i+1)+' von 5 · '+e.title,e.goal);add(p,'small',e.achieved?'Bereits bestanden · Wiederholung ohne weitere Münzen':'◉ 5 Münzen beim erstmaligen Bestehen','learnMuted');const steps=add(p,'div','','learnSteps');for(const [j,x] of c.stages.entries()){const q=add(steps,'span',String(j+1));q.dataset.state=!x.unlocked?'locked':x.achieved?'done':j===i?'active':'open';q.title='Level '+(j+1)+' · '+(!x.unlocked?'Gesperrt':x.achieved?'Abgeschlossen':'Verfügbar')}add(p,'blockquote',e.text,'learnSource');add(p,'h3','Dein Auftrag');friendly(add(p,'p'),e.task);if(i===4&&e.attemptCount>0)add(p,'small','Wiederholung nach bereits erhaltener Korrektur – kein neuer unabhängiger Transfernachweis.');const input=add(p,'textarea');input.lang='de';input.spellcheck=false;input.maxLength=4000;input.rows=7;input.placeholder='Formuliere deine eigene Lösung …';const dk=a.course+':'+id;input.value=drafts.get(dk)??e.latest?.answer??'';const counter=add(p,'div','','writingCount');writingCounts.text(counter,input.value);input.oninput=()=>{writingCounts.text(counter,input.value);drafts.set(dk,input.value);pending=null};const btn=button(p,'Antwort einreichen',async()=>{if(busy)return;const answer=input.value.trim();if(answer.length<5){status('Bitte formuliere zuerst deine eigene Lösung.');return}const g=session;busy=true;btn.disabled=true;input.readOnly=true;status('Deine Lösung wird korrigiert …');try{if(!pending||pending.id!==dk||pending.answer!==answer)pending={id:dk,answer,requestId:crypto.randomUUID()};const f=await api('course-submit',{courseId:a.course,stageId:id,answer,requestId:pending.requestId});if(!alive(g))return;pending=null;courses[a.course]=f.progress;drafts.delete(dk);const newly=!e.achieved&&f.feedback.achieved;if(newly)wallet=null;renderCorrection(a,id,answer,f.feedback,f.model,newly)}catch(err){if(alive(g))status(err.message)}finally{busy=false;btn.disabled=false;input.readOnly=false}},true);if(e.latest)button(p,'Letzte Korrektur ansehen',()=>renderCorrection(a,id,e.latest.answer,e.latest.feedback,e.latest.model,false))}
 function renderCorrection(a,id,answer,f,model,newly){
  const {c,i,e}=findExercise(a,id);setView('correction','Korrektur · '+e.title);
  const p=section(f.achieved?'Aufgabe bestanden':'Noch nicht bestanden');p.classList.add('courseResultHero');p.dataset.result=f.achieved?'pass':'retry';
  const max=courseMax(f),head=add(p,'div','','courseResultHead'),score=add(head,'div');add(score,'strong',f.total+' / '+max,'courseResultScore');add(score,'small',Math.round(100*f.total/max)+' % · '+(max===100?'Gymnasium Klasse '+f.grade+' · Bayern 2.0':'Bisherige Bewertung · Klasse 10'),'learnMuted');
  const outcome=add(head,'div','','courseOutcome');add(outcome,'strong',f.achieved?'✓ Lernziel erreicht':'Überarbeitung nötig');add(outcome,'small',f.achieved?(newly?'◉ +5 Münzen':'Bereits bestanden'):e.achieved?'Früher bereits bestanden · Münzen bleiben':max===100?'80/100 und sichere Kernanforderungen':'16/20 und sichere Kernkriterien','learnMuted');
  const track=add(p,'div','','learnTrack');const bar=add(track,'div','','learnFill');bar.style.width=(100*f.total/max)+'%';bar.dataset.tone=f.achieved?'good':'focus';
  const next=c.stages[i].exercises.find(x=>x.unlocked&&!x.achieved&&x.id!==id)||c.stages.slice(i+1).flatMap(x=>x.exercises).find(x=>x.unlocked&&!x.achieved);
  const actions=(host)=>{const row=add(host,'div','','courseResultActions');if(f.achieved&&next)button(row,'Nächste Übung →',()=>renderExercise(a,next.id),true);else if(!f.achieved)button(row,'✎ Antwort überarbeiten →',()=>renderExercise(a,id),true);else button(row,'Zum Lernpfad →',()=>renderCourse(a),true);if(f.achieved)button(row,'Erneut formulieren',()=>renderExercise(a,id));if(!f.achieved||next)button(row,'Zum Lernpfad',()=>renderCourse(a))};
  if(f.language&&typeof redpen==='function'){const sheet=section('Dein korrigierter Text');redpen({answer,feedback:f,imageId:null},sheet)}
  const feedback=section('Deine Rückmeldung');const notes=add(feedback,'div','','courseFeedbackGrid');
  const strength=add(notes,'div','','courseFeedbackGood');add(strength,'h3','Das gelingt dir');friendly(add(strength,'p'),f.strength);
  const improve=add(notes,'div','','courseFeedbackImprove');add(improve,'h3',f.achieved?'So kannst du dich weiterentwickeln':'Dein Überarbeitungsauftrag');friendly(add(improve,'p'),f.improvement);
  actions(feedback);
  const detail=section('Bewertung im Überblick','Tippe auf ein Kriterium, um die Begründung zu lesen.');const list=add(detail,'div','','courseCriteria');
  for(const x of f.criteria){
   const d=add(list,'details','','courseCriterion'),sum=add(d,'summary'),label=max===100&&!isAdmin()?(window.coachCompetencyUI?.label(x.id)||x.label):x.label;
   add(sum,'span',label,'courseCriterionLabel');
   const track=add(sum,'span','','courseCriterionTrack');
   const points=x.points,limit=max===100?100:4;
   if(Number.isInteger(points)){for(let n=1;n<=4;n++){const q=add(track,'span');q.dataset.filled=n<=Math.floor(4*points/limit)?'yes':'no';q.dataset.tone=points/limit>=.75?'good':'focus'}}
   add(sum,'strong',points===null?'–':points+'/'+limit,'courseCriterionPoints');add(sum,'span','⌄','courseCriterionChevron');
   const body=add(d,'div','','courseCriterionBody');
   if(x.core)add(body,'small','Kernanforderung','learnMuted');
   if(points===null)add(body,'small',x.status==='nicht_gefordert'?'Nicht Teil der Aufgabe':'Nicht sicher bewertbar','learnMuted');
   if(max===100&&window.coachCompetencyUI?.skills[x.id]){const k=window.coachCompetencyUI.skills[x.id];window.coachCompetencyUI.info(body,k[0],k[1],k[2])}
   friendly(add(body,'p'),x.reason);if(x.quote)add(body,'blockquote',x.quote)
  }
  const ex=section('Weiterlernen');friendly(add(ex,'p'),f.next_step);if(f.achieved&&f.example){const d=add(ex,'details');add(d,'summary','Mögliche Alternativfassung');add(d,'blockquote',f.example,'learnSource');add(d,'p',f.why_example)}
  const original=add(ex,'details','','courseOriginal');add(original,'summary','Meine eingereichte Antwort');add(original,'blockquote',answer,'learnSource');if(isAdmin())add(ex,'small','Modell: '+model,'learnMuted');
  actions(root);
 }
 function renderShop(){
  setView('shop','Meine Lernwelt · Münzshop');const p=section('Dein Münzkonto','Münzen kannst du für digitale Sammelgegenstände oder vereinbarte Belohnungen ausgeben. Sterne bleiben als Lernfortschritt erhalten.');
  if(!wallet){add(p,'p','Münzkonto nicht verfügbar.');button(p,'Erneut laden',()=>load('shop'));return}
  add(p,'div','◉ '+wallet.own.balance+' Münzen','coinTotal');add(p,'p',wallet.own.earned+' verdient · '+wallet.own.spent+' eingelöst oder reserviert','learnMuted');
  if(isAdmin()){
   if(wallet.students?.length){const l=add(p,'label','Schülerkonto auswählen'),s=add(l,'select');for(const u of wallet.students)s.add(new Option(u.display_name,u.id));s.value=wallet.studentId;s.onchange=()=>{walletTarget=s.value;load('shop')};}
   if(wallet.studentWallet)add(p,'p','Schülerkonto: '+wallet.studentWallet.balance+' Münzen verfügbar');
   const c=section('Belohnungen verwalten','Du bestimmst selbst, welche Prämien verfügbar sind und was sie kosten.');
   const name=add(c,'input');name.placeholder='Name der Belohnung';name.maxLength=100;const desc=add(c,'input');desc.placeholder='Beschreibung / Bedingungen (freiwillig)';desc.maxLength=300;const cost=add(c,'input');cost.type='number';cost.min='1';cost.max='10000';cost.step='1';cost.placeholder='Münzen';
   button(c,'Belohnung hinzufügen',()=>mutate('reward-add',{title:name.value,description:desc.value,cost:Number(cost.value)}),true);
  }
  if(Array.isArray(wallet.collectibles)){
   const owned=new Set(wallet.owned||[]),items=wallet.collectibles;
   const collection=section(isAdmin()?'Digitale Sammlung des Schülerkontos':'Meine Sammlung',isAdmin()?'Käufe werden direkt im gemeinsamen Münzkonto verbucht.':'Sammle in deinem Tempo. Alle Gegenstände bleiben dir erhalten.');
   meter(collection,'Gesammelt',items.filter(x=>owned.has(x.id)).length,items.length);
   for(const name of new Set(items.map(x=>x.set))){
    const group=items.filter(x=>x.set===name),count=group.filter(x=>owned.has(x.id)).length;
    add(collection,'h3',name+' · '+count+'/'+group.length+(count===group.length?' · ✓ Komplett':''));
    const grid=add(collection,'div','','collectibleGrid');
    for(const item of group){
     const have=owned.has(item.id),card=add(grid,'article','','collectibleCard');card.dataset.owned=String(have);
     const symbol=add(card,'div',item.icon,'collectibleIcon');symbol.setAttribute('aria-hidden','true');
     add(card,'strong',item.title);add(card,'small',item.description,'learnMuted');
     if(have){add(card,'span','✓ In deiner Sammlung','collectibleOwned');continue}
     add(card,'small','◉ '+item.cost+' Münzen');
     if(!isAdmin()){
      const b=button(card,'Sammeln',()=>{if(confirm(item.title+' für '+item.cost+' Münzen kaufen?'))mutate('reward-collectible',{itemId:item.id})},true);
      b.disabled=wallet.own.balance<item.cost;
      if(b.disabled)add(card,'small','Noch '+(item.cost-wallet.own.balance)+' Münzen','learnMuted');
     }
    }
   }
  }
  const offers=section('Verfügbare Belohnungen',isAdmin()?'Aktive Prämien sind für das Schülerkonto sichtbar.':'Du kannst eine Belohnung anfragen. Die Erfüllung erfolgt nach Bestätigung durch einen Elternteil.');
  if(!wallet.offers.length)add(offers,'p','Noch keine Belohnungen festgelegt. Du kannst bereits Münzen sammeln.');
  for(const o of wallet.offers){const row=add(offers,'div','','campExercise'),l=add(row,'div');add(l,'strong',o.title+' · ◉ '+o.cost);if(o.description)add(l,'small',o.description,'learnMuted');if(isAdmin()){if(o.active)button(row,'Deaktivieren',()=>{if(confirm('Belohnung für neue Einlösungen deaktivieren?'))mutate('reward-disable',{offerId:o.id})});else add(row,'small','Inaktiv')}else{const b=button(row,'Einlösen',()=>{if(confirm(o.cost+' Münzen für „'+o.title+'“ reservieren?'))mutate('reward-redeem',{offerId:o.id,requestId:crypto.randomUUID()})},true);b.disabled=wallet.own.balance<o.cost}}
  const r=section(isAdmin()?'Einlösungen des Schülerkontos':'Meine Einlösungen','Bei abgelehnten Anfragen werden die Münzen wieder freigegeben.');
  if(!wallet.requests.length)add(r,'p','Noch keine Einlösungen.');
  for(const q of wallet.requests){const row=add(r,'div','','campExercise'),l=add(row,'div');add(l,'strong',q.title+' · ◉ '+q.cost);add(l,'small',({pending:'Wartet auf Bestätigung',fulfilled:'Erfüllt',cancelled:'Abgelehnt · Münzen zurück'})[q.status]);if(isAdmin()&&q.status==='pending'){const buttons=add(row,'div','','actions');button(buttons,'Erfüllt',()=>mutate('reward-decide',{requestId:q.id,status:'fulfilled'}),true);button(buttons,'Ablehnen',()=>mutate('reward-decide',{requestId:q.id,status:'cancelled'}))}}
 }
 async function mutate(path,p){if(busy)return;const g=session;busy=true;status('Wird gespeichert …');try{await api(path,p);wallet=await api('rewards');if(alive(g))renderShop()}catch(e){if(alive(g))status(e.message)}finally{busy=false}}
 async function load(which){
  if(busy||!canLearn())return;home=which;const g=session;busy=true;setView(which,({abilities:'Mein Fähigkeitsstand',camp:'Trainingslager',shop:'Münzshop'})[which]);add(root,'p','Wird geladen …');const errors=[];
  try{
   if(which==='abilities'){nativeProfile=await api('competency-profile');if(alive(g))renderAbilities()}
   else if(which==='camp'){const jobs=await Promise.allSettled([api('courses-progress'),api('rewards')]);if(!alive(g))return;if(jobs[0].status==='fulfilled'){campInfo=jobs[0].value;courses=campInfo.courses||{};if(campInfo.warning)errors.push(campInfo.warning)}else errors.push(jobs[0].reason.message);if(jobs[1].status==='fulfilled')wallet=jobs[1].value;else{wallet=null;errors.push(jobs[1].reason.message)}renderCamp()}
   else {wallet=await api('rewards');if(alive(g))renderShop()}
   if(alive(g)&&errors.length)status(errors.join(' · '))
  }catch(e){if(alive(g)){root.replaceChildren();add(root,'p',e.message);button(root,'Erneut versuchen',()=>load(which))}}finally{busy=false}
 }
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 function queueDiagnosis(key,changed=false,firstOnly=false){
  if(isAdmin()||!canLearn()||!token)return diagnosisQueue;
  const auth=token,job=auth+':'+key+(firstOnly?':first':'');
  if(pendingKeys.has(job)){if(changed)dirtyKeys.add(job);return diagnosisQueue}
  pendingKeys.add(job);
  diagnosisQueue=diagnosisQueue.catch(()=>{}).then(async()=>{
   const sameAccount=()=>token===auth&&!isAdmin()&&canLearn();
   const current=()=>sameAccount()&&dialog.open&&view==='abilities'&&!busy;
   try{
    do{
     dirtyKeys.delete(job);
     await delay(Math.max(0,12000-(Date.now()-lastDiagnosisStart)));
     if(!sameAccount())return;
     lastDiagnosisStart=Date.now();
     try{await api('student-assess',{key,firstOnly})}catch(e){
      if(e.status!==429)throw e;
      await delay(65000);if(!sameAccount())return;
      lastDiagnosisStart=Date.now();await api('student-assess',{key,firstOnly});
     }
    }while(dirtyKeys.has(job)&&sameAccount());
    if(sameAccount())window.dispatchEvent(new Event('coach:diagnosis-saved'));
   }catch(e){if(sameAccount())diagnosisError=e.message}
   finally{pendingKeys.delete(job);dirtyKeys.delete(job)}
   if(current()){
    const g=session;
    try{const updated=await api('competency-profile');if(alive(g)&&current()){nativeProfile=updated;const top=$('learningBody').scrollTop;renderAbilities();$('learningBody').scrollTop=top}}catch(e){if(alive(g)&&current())status('Aktualisierung noch offen. Beim nächsten Öffnen erneut versuchen.')}
   }
  });
  return diagnosisQueue;
 }
 function open(which){if(!canLearn()||busy)return;session++;campInfo=null;nativeProfile=null;profile=null;courses={};wallet=null;pending=null;drafts.clear();dialog.showModal();load(which)}
 $('learningOpen').onclick=()=>open('abilities');$('campOpen').onclick=()=>open('camp');$('shopOpen').onclick=()=>open('shop');
 window.addEventListener('coach:writing-saved',e=>{if(!/^(?:[0-9]|1[0-3])-[0-2]$/.test(e.detail?.key||''))return;if(e.detail.alreadyAssessed){window.dispatchEvent(new Event('coach:diagnosis-saved'));return}queueDiagnosis(e.detail.key,true)});
 $('learningBack').onclick=()=>{if(busy)return;if(view==='ability'){if(home==='camp')load('camp');else renderAbilities()}else if(view==='course')load('camp');else if(view==='exercise'||view==='correction')renderCourse(active);else load(home)};
 window.addEventListener('coach:adaptive-needs-diagnosis',async()=>{if(isAdmin()||!canLearn()||!token)return;const auth=token;try{const p=await api('student-abilities');if(auth===token)for(const item of [...(p.pending||[]),...(p.pendingTransfer||[])])queueDiagnosis(item.key,false,!!item.firstOnly)}catch{}});
 $('learningClose').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{session++;root.replaceChildren();campInfo=null;nativeProfile=null;profile=null;courses={};wallet=null;pending=null;drafts.clear()});
})();