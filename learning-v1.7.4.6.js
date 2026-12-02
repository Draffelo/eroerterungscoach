// Separate entry points: abilities, training camp, rewards.
(()=>{
 const $=id=>document.getElementById(id),root=$('learningContent'),dialog=$('learningDialog');
 const add=(p,tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;p.append(e);return e};
 const button=(p,t,fn,primary=false)=>{const b=add(p,'button',t,primary?'primary':'');b.type='button';b.onclick=fn;return b};
 const areas=[
 {id:'argument',label:'Argumentation',desc:'Inhalt und Begründungstiefe',criteria:['ideas','logic']},
 {id:'evidence',label:'Beispiele und Belege',desc:'Konkretisierung und Aussagekraft',criteria:['evidence']},
 {id:'starts',label:'Satzanfänge und Satzbau',desc:'Funktionale Satzvariation',style:['syntax'],patterns:['starts','syntax'],course:'starts-v1'},
 {id:'words',label:'Wortwahl und Füllwörter',desc:'Präzision, Wortschatz und Sachlichkeit',style:['precision','vocabulary','register'],patterns:['filler','repetition','precision','register'],course:'words-v1'},
 {id:'transitions',label:'Übergänge und Textfluss',desc:'Logische Verknüpfungen und eindeutige Bezüge',style:['connections'],patterns:['transitions','reference']},
 {id:'structure',label:'Aufbau und Gliederung',desc:'Einleitung, Hauptteil, Gegenposition und Schluss'},
 {id:'judgment',label:'Abwägung und Urteil',desc:'Gewichtung und Differenzierung',criteria:['judgment']},
 {id:'accuracy',label:'Sprachrichtigkeit',desc:'Grammatik, Rechtschreibung, Zeichensetzung',criteria:['accuracy']}
 ];
 const canLearn=()=>isAdmin()||(account?.role==='student'&&account.username==='lotta');
 let profile=null,courses={},wallet=null,view='',home='',active=null,session=0,busy=false,pending=null,drafts=new Map(),diagnosisQueue=Promise.resolve(),pendingKeys=new Set(),dirtyKeys=new Set(),lastDiagnosisStart=0,diagnosisError='';
 const alive=g=>g===session&&dialog.open;
 async function api(path,p={}){if(!canLearn()||!token)throw Error('Bitte mit einem freigegebenen Konto anmelden.');const r=await fetch(url+'/pilot/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(p),signal:AbortSignal.timeout(145000)});let f;try{f=await r.json()}catch{throw Error('Serverantwort ungültig.')}if(!r.ok){const e=Error(f.error||'Anfrage fehlgeschlagen.');e.status=r.status;throw e}return f}
 const section=(title,desc)=>{const p=add(root,'div','','learnPanel');add(p,'h2',title);if(desc)add(p,'p',desc,'learnMuted');return p};
 const status=t=>$('learningStatus').textContent=t;
 function setView(v,title){view=v;root.replaceChildren();$('learningTitle').textContent=title;$('learningBack').hidden=v===home;status('');$('learningBody').scrollTop=0}
 function meter(p,label,points,max){const r=add(p,'div','','learnMeter');const line=add(r,'div','','learnLine');add(line,'span',label);add(line,'strong',points+'/'+max);const bar=add(r,'div','','learnTrack');const f=add(bar,'div','','learnFill');f.style.width=(100*points/max)+'%';f.dataset.tone=points/max>=.8?'good':points/max>=.6?'mid':'focus'}
 function adminProfile(f){
  // The admin test contains different school levels; use grade 10 only, no mixed-level average.
  const ts=(f.topics||[]).filter(t=>/Klasse 10|Mittelstufe/i.test(t.target_grade||'')||t.target_grade==='middle');
  return {abilities:areas.map(a=>{const ev=ts.flatMap(t=>[...(t.latest.criteria||[]).filter(x=>a.criteria?.includes(x.id)),...(t.latest.style||[]).filter(x=>a.style?.includes(x.id))].map(x=>({...x,topic:t.topic,revision:t.first.seq!==t.latest.seq})));return {id:a.id,label:a.label,score:ev.length?Math.round(ev.reduce((n,x)=>n+x.points/x.max,0)/ev.length*100):null,count:ev.length,total:ev.length,evidence:ev.map(x=>({...x,pointsLabel:x.points+'/'+x.max}))}}),patterns:f.patterns||[],analyzed:ts.length,textCount:ts.length,pending:[],admin:true};
 }
 async function fetchProfile(){return isAdmin()?adminProfile(await api('language-profile',{packageVersion:'1.3'})):api('student-abilities')}
 const findAbility=id=>profile?.abilities?.find(x=>x.id===id);
 const patternsFor=a=>(profile?.patterns||[]).filter(x=>a.patterns?.includes(x.id));
 function vas(p,a){
  const v=findAbility(a.id),n=v?.score??null,row=add(p,'div','','vasRow'),left=add(row,'div','','vasName');add(left,'strong',a.label);add(left,'small',v?.count?((profile?.admin?'Testkriterien: ':'Aufgaben: ')+v.count):'Noch nicht ausreichend geprüft','learnMuted');
  const graph=add(row,'div','','vasGraph');const track=add(graph,'div','','vasTrack'+(n===null?' vasUnknown':''));
  if(n!==null){const fill=add(track,'div','','vasFill');fill.style.width=n+'%';fill.dataset.tone=n>=80?'good':n>=60?'mid':'focus';const mark=add(track,'span','','vasMark');mark.style.left=n+'%';track.setAttribute('role','meter');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(n));track.setAttribute('aria-label',a.label)}
  const ticks=add(graph,'div','','vasTicks');for(const t of ['0','25','50','75','100'])add(ticks,'span',t);
  const number=add(row,'strong',n===null?'–':String(n),'vasNumber');if(n!==null)number.dataset.tone=n>=80?'good':n>=60?'mid':'focus';
  const detail=button(row,'Details →',()=>renderAbility(a));detail.className='vasDetail';
 }
 function renderAbilities(){
  setView('abilities','Mein Fähigkeitsstand');
  const p=section('Meine Schreibfähigkeiten',profile?.admin?'Admin-Test · nur Mittelstufendaten für die Skalen; Sprachmuster aus der Testwerkstatt.':'Gymnasium Klasse 10 · 0–100-Punkte-Skala');
  add(p,'p','Die Skalen zeigen den aktuellen Stand. Nicht geprüfte Fähigkeiten bleiben offen. Trainingslager-Punkte und Münzen sind davon getrennt.','learnMuted');
  if(!profile){add(p,'p','Noch keine Fähigkeitsdaten verfügbar.');button(p,'Erneut laden',()=>load('abilities'));return}
  if(!profile.admin){add(p,'small',profile.analyzed+' von '+profile.textCount+' gespeicherten Aufgaben ausgewertet. Je Fähigkeit zählen bis zu fünf zuletzt bewertete Aufgaben; Überarbeitungen ersetzen die alte Fassung. Keine Schulnote.','learnMuted');if(profile.lastUpdate)add(p,'p','Letzte ausgewertete Einsendung: '+new Date(profile.lastUpdate).toLocaleString('de-DE'),'learnMuted');if(profile.pending.length){const count=profile.pending.length;add(p,'p',diagnosisError?'Aktualisierung noch nicht vollständig. Beim nächsten Öffnen wird sie automatisch erneut versucht.':count+' '+(count===1?'Aufgabe wird':'Aufgaben werden')+' automatisch ausgewertet …','learnMuted')}
  }
  const graph=add(p,'div','','vasList');for(const a of areas)vas(graph,a);
  add(p,'p','0 = nicht erfüllt · 50 = Basisleistung · 75 = sicher · 100 = hervorragend. Eine hohe Punktzahl in wenigen Aufgaben ist noch kein dauerhafter Beherrschungsnachweis.','learnMuted');
  button(p,'Zum Trainingslager',()=>load('camp'),true)
 }
 function renderAbility(a){active=a;setView('ability',a.label);const p=section(a.label,a.desc);vas(p,a);const v=findAbility(a.id);
  if(!v?.evidence?.length)add(p,'p','Noch keine ausreichenden Bewertungsbelege.');
  else for(const x of v.evidence){const c=add(p,'div','','learnTopic');add(c,'strong',x.topic+(x.day?' · Tag '+x.day+', Aufgabe '+x.part:''));add(c,'small',x.revision?'Überarbeitete Fassung':'Erste erfasste Fassung','learnMuted');if(x.quote)add(c,'blockquote',x.quote);add(c,'p',x.reason||'Keine weitere Erläuterung.');add(c,'small','Bewertung: '+(x.pointsLabel||x.points+'/4'),'learnMuted')}
  for(const pat of patternsFor(a)){const c=section(pat.label,pat.latestAssessed?pat.latestTopics+' von '+pat.latestAssessed+' ausgewerteten Texten mit Befund':'Noch keine Diagnose');if(pat.recurring)add(c,'p','Wiederkehrender Schwerpunkt','learnFocus');for(const e of pat.repeatedExpressions||[])add(c,'p','„'+e.expression+'“ · '+e.topics+' Aufgaben');for(const x of pat.examples||[]){const box=add(c,'div','','learnExample');add(box,'small',x.topic);add(box,'blockquote',x.quote);add(box,'p',x.diagnosis);add(box,'strong',x.alternative);add(box,'p',x.reason,'learnMuted')}}
 }
 function courseFocus(a){return patternsFor(a).filter(x=>x.latestTopics>0).sort((a,b)=>b.latestTopics-a.latestTopics)}
 function renderCamp(){
  setView('camp','Trainingslager');const p=section('Dein Trainingslager','Gezielte Übungen · unabhängig vom Fähigkeitsstand');
  add(p,'p','Für jede erstmals bestandene Aufgabe erhältst du 5 Münzen. Wiederholungen dienen dem Üben und bringen keine zusätzlichen Münzen.');
  if(wallet) {const line=add(p,'div','','coinLine');add(line,'strong','◉ '+wallet.own.balance+' Münzen verfügbar','coinTotal');button(line,'Zum Münzshop →',()=>load('shop'))}
  else {add(p,'p','Der Münzshop ist noch nicht verfügbar. Bestandene Übungen werden dennoch für das spätere Münzkonto gespeichert.','learnMuted');button(p,'Münzshop öffnen',()=>load('shop'))}
  const recommended=areas.filter(a=>a.course&&courseFocus(a).length).sort((a,b)=>courseFocus(b)[0].latestTopics-courseFocus(a)[0].latestTopics);
  if(recommended.length){const a=recommended[0],pat=courseFocus(a)[0],rec=section('Dein empfohlener Schwerpunkt',pat.label+' · '+pat.latestTopics+'/'+pat.latestAssessed+' Texte mit Befund');if(pat.repeatedExpressions?.length)add(rec,'p','Wiederkehrender Ausdruck: „'+pat.repeatedExpressions[0].expression+'“');button(rec,'Jetzt gezielt trainieren',()=>renderCourse(a),true)}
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
    const row=add(d,'div','','campExercise levelExercise');row.dataset.done=e.achieved?'yes':'no';const l=add(row,'div');add(l,'strong',(e.achieved?'✓ ':'')+'Übung '+(j+1)+(e.achieved?' · bestanden':''));add(l,'small',e.latest?'Letzter Versuch: '+e.latest.feedback.total+'/20 · '+e.attemptCount+' Versuche':'5 Münzen beim erstmaligen Bestehen','learnMuted');button(row,e.achieved?'Wiederholen':'Starten →',()=>renderExercise(a,e.id),!e.achieved);
   }
  }
  add(p,'small','Bestehen: mindestens 16/20 Punkte und alle Kernkriterien mindestens 3/4.','learnMuted');
 }
 function findExercise(a,id){const c=courses[a.course],i=c.stages.findIndex(s=>s.exercises.some(e=>e.id===id));return {c,i,e:c.stages[i]?.exercises.find(e=>e.id===id)}}
 function renderExercise(a,id){const {c,i,e}=findExercise(a,id);if(!e?.unlocked)return;active=a;setView('exercise',a.label+' · '+e.title);const p=section('Level '+(i+1)+' von 5 · '+e.title,e.goal);add(p,'small',e.achieved?'Bereits bestanden · Wiederholung ohne weitere Münzen':'◉ 5 Münzen beim erstmaligen Bestehen','learnMuted');const steps=add(p,'div','','learnSteps');for(const [j,x] of c.stages.entries()){const q=add(steps,'span',String(j+1));q.dataset.state=!x.unlocked?'locked':x.achieved?'done':j===i?'active':'open';q.title='Level '+(j+1)+' · '+(!x.unlocked?'Gesperrt':x.achieved?'Abgeschlossen':'Verfügbar')}add(p,'blockquote',e.text,'learnSource');add(p,'h3','Dein Auftrag');add(p,'p',e.task);if(i===4&&e.attemptCount>0)add(p,'small','Wiederholung nach bereits erhaltener Korrektur – kein neuer unabhängiger Transfernachweis.');const input=add(p,'textarea');input.lang='de';input.spellcheck=false;input.maxLength=4000;input.rows=7;input.placeholder='Formuliere deine eigene Lösung …';const dk=a.course+':'+id;input.value=drafts.get(dk)??e.latest?.answer??'';input.oninput=()=>{drafts.set(dk,input.value);pending=null};const btn=button(p,'Antwort einreichen',async()=>{if(busy)return;const answer=input.value.trim();if(answer.length<5){status('Bitte formuliere zuerst deine eigene Lösung.');return}const g=session;busy=true;btn.disabled=true;input.readOnly=true;status('Deine Lösung wird korrigiert …');try{if(!pending||pending.id!==dk||pending.answer!==answer)pending={id:dk,answer,requestId:crypto.randomUUID()};const f=await api('course-submit',{courseId:a.course,stageId:id,answer,requestId:pending.requestId});if(!alive(g))return;pending=null;courses[a.course]=f.progress;drafts.delete(dk);const newly=!e.achieved&&f.feedback.achieved;if(newly)wallet=null;renderCorrection(a,id,answer,f.feedback,f.model,newly)}catch(err){if(alive(g))status(err.message)}finally{busy=false;btn.disabled=false;input.readOnly=false}},true);if(e.latest)button(p,'Letzte Korrektur ansehen',()=>renderCorrection(a,id,e.latest.answer,e.latest.feedback,e.latest.model,false))}
 function renderCorrection(a,id,answer,f,model,newly){
  const {c,i,e}=findExercise(a,id);setView('correction','Korrektur · '+e.title);
  const p=section(f.achieved?'Aufgabe bestanden':'Noch nicht bestanden');p.classList.add('courseResultHero');p.dataset.result=f.achieved?'pass':'retry';
  const head=add(p,'div','','courseResultHead'),score=add(head,'div');add(score,'strong',f.total+' / 20','courseResultScore');add(score,'small','Punkte · Gymnasium Klasse 10','learnMuted');
  const outcome=add(head,'div','','courseOutcome');add(outcome,'strong',f.achieved?'✓ Lernziel erreicht':'Überarbeitung nötig');add(outcome,'small',f.achieved?(newly?'◉ +5 Münzen':'Bereits bestanden'):'16/20 und sichere Kernkriterien','learnMuted');
  const track=add(p,'div','','learnTrack');const bar=add(track,'div','','learnFill');bar.style.width=(f.total*5)+'%';bar.dataset.tone=f.achieved?'good':'focus';
  const next=c.stages[i].exercises.find(x=>x.unlocked&&!x.achieved&&x.id!==id)||c.stages.slice(i+1).flatMap(x=>x.exercises).find(x=>x.unlocked&&!x.achieved);
  const actions=(host)=>{const row=add(host,'div','','courseResultActions');if(f.achieved&&next)button(row,'Nächste Übung →',()=>renderExercise(a,next.id),true);else if(!f.achieved)button(row,'✎ Antwort überarbeiten →',()=>renderExercise(a,id),true);else button(row,'Zum Lernpfad →',()=>renderCourse(a),true);if(f.achieved)button(row,'Erneut formulieren',()=>renderExercise(a,id));if(!f.achieved||next)button(row,'Zum Lernpfad',()=>renderCourse(a))};
  const feedback=section('Deine Rückmeldung');const notes=add(feedback,'div','','courseFeedbackGrid');
  const strength=add(notes,'div','','courseFeedbackGood');add(strength,'h3','Das gelingt dir');add(strength,'p',f.strength);
  const improve=add(notes,'div','','courseFeedbackImprove');add(improve,'h3',f.achieved?'So kannst du dich weiterentwickeln':'Dein Überarbeitungsauftrag');add(improve,'p',f.improvement);
  actions(feedback);
  const detail=section('Bewertung im Überblick','Tippe auf ein Kriterium, um die Begründung zu lesen.');const list=add(detail,'div','','courseCriteria');
  for(const x of f.criteria){const d=add(list,'details','','courseCriterion');const sum=add(d,'summary');add(sum,'span',x.label,'courseCriterionLabel');const track=add(sum,'span','','courseCriterionTrack');for(let n=1;n<=4;n++){const q=add(track,'span');q.dataset.filled=n<=x.points?'yes':'no';q.dataset.tone=x.points>=3?'good':'focus'}add(sum,'strong',x.points+'/4','courseCriterionPoints');add(sum,'span','⌄','courseCriterionChevron');const body=add(d,'div','','courseCriterionBody');add(body,'p',x.reason);if(x.quote)add(body,'blockquote',x.quote)}
  const ex=section('Weiterlernen');add(ex,'p',f.next_step);if(f.achieved){const d=add(ex,'details');add(d,'summary','Mögliche Alternativfassung');add(d,'blockquote',f.example,'learnSource');add(d,'p',f.why_example)}
  const original=add(ex,'details','','courseOriginal');add(original,'summary','Meine eingereichte Antwort');add(original,'blockquote',answer,'learnSource');if(isAdmin())add(ex,'small','Modell: '+model,'learnMuted');
  actions(root);
 }
 function renderShop(){
  setView('shop','Münzshop');const p=section('Dein Münzkonto','5 Münzen pro erstmals bestandener Trainingslager-Aufgabe.');
  if(!wallet){add(p,'p','Münzkonto nicht verfügbar.');button(p,'Erneut laden',()=>load('shop'));return}
  add(p,'div','◉ '+wallet.own.balance+' Münzen','coinTotal');add(p,'p',wallet.own.earned+' verdient · '+wallet.own.spent+' eingelöst oder reserviert','learnMuted');
  if(isAdmin()){
   if(wallet.studentWallet)add(p,'p','Schülerkonto: '+wallet.studentWallet.balance+' Münzen verfügbar');
   const c=section('Belohnungen verwalten','Du bestimmst selbst, welche Prämien verfügbar sind und was sie kosten.');
   const name=add(c,'input');name.placeholder='Name der Belohnung';name.maxLength=100;const desc=add(c,'input');desc.placeholder='Beschreibung / Bedingungen (freiwillig)';desc.maxLength=300;const cost=add(c,'input');cost.type='number';cost.min='1';cost.max='10000';cost.step='1';cost.placeholder='Münzen';
   button(c,'Belohnung hinzufügen',()=>mutate('reward-add',{title:name.value,description:desc.value,cost:Number(cost.value)}),true);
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
   if(which==='abilities'){diagnosisError='';profile=await fetchProfile();if(alive(g)){renderAbilities();if(!isAdmin())for(const item of profile.pending||[])queueDiagnosis(item.key)}}
   else if(which==='camp'){const jobs=await Promise.allSettled([fetchProfile(),api('course-progress',{courseId:'starts-v1'}),api('course-progress',{courseId:'words-v1'}),api('rewards')]);if(!alive(g))return;if(jobs[0].status==='fulfilled')profile=jobs[0].value;else errors.push(jobs[0].reason.message);for(const [i,id] of [[1,'starts-v1'],[2,'words-v1']]){if(jobs[i].status==='fulfilled')courses[id]=jobs[i].value;else errors.push(jobs[i].reason.message)}if(jobs[3].status==='fulfilled')wallet=jobs[3].value;else{wallet=null;errors.push(jobs[3].reason.message)}renderCamp()}
   else {wallet=await api('rewards');if(alive(g))renderShop()}
   if(alive(g)&&errors.length)status(errors.join(' · '))
  }catch(e){if(alive(g)){root.replaceChildren();add(root,'p',e.message);button(root,'Erneut versuchen',()=>load(which))}}finally{busy=false}
 }
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 function queueDiagnosis(key,changed=false){
  if(isAdmin()||!canLearn()||!token)return diagnosisQueue;
  const auth=token,job=auth+':'+key;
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
     try{await api('student-assess',{key})}catch(e){
      if(e.status!==429)throw e;
      await delay(65000);if(!sameAccount())return;
      lastDiagnosisStart=Date.now();await api('student-assess',{key});
     }
    }while(dirtyKeys.has(job)&&sameAccount());
   }catch(e){if(sameAccount())diagnosisError=e.message}
   finally{pendingKeys.delete(job);dirtyKeys.delete(job)}
   if(current()){
    const g=session;
    try{const updated=await fetchProfile();if(alive(g)&&current()){profile=updated;const top=$('learningBody').scrollTop;renderAbilities();$('learningBody').scrollTop=top}}catch(e){if(alive(g)&&current())status('Aktualisierung noch offen. Beim nächsten Öffnen erneut versuchen.')}
   }
  });
  return diagnosisQueue;
 }
 function open(which){if(!canLearn()||busy)return;session++;profile=null;courses={};wallet=null;pending=null;drafts.clear();dialog.showModal();load(which)}
 $('learningOpen').onclick=()=>open('abilities');$('campOpen').onclick=()=>open('camp');$('shopOpen').onclick=()=>open('shop');
 window.addEventListener('coach:writing-saved',e=>{if(/^(?:[0-9]|1[0-3])-[0-2]$/.test(e.detail?.key||''))queueDiagnosis(e.detail.key,true)});
 $('learningBack').onclick=()=>{if(busy)return;if(view==='ability')renderAbilities();else if(view==='course')load('camp');else if(view==='exercise'||view==='correction')renderCourse(active);else load(home)};
 $('learningClose').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{session++;root.replaceChildren();profile=null;courses={};wallet=null;pending=null;drafts.clear()});
})();