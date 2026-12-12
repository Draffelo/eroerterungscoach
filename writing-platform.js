(() => {
 const report='bericht_by_gym',names={argument:'ErörterungsCoach',[report]:'BerichteCoach'};
 const node=(p,k,t='')=>{const x=document.createElement(k);x.textContent=t;p.append(x);return x};
 const button=(p,label,fn)=>{const b=node(p,'button',label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){status.textContent=e.message}finally{b.disabled=false}};return b};
 const dlg=node(document.body,'dialog');dlg.className='modDialog';const frame=node(dlg,'div'),head=node(frame,'header'),title=node(head,'h2'),status=node(frame,'p'),body=node(frame,'section');
 status.setAttribute('role','status');button(head,'Schließen',()=>dlg.close());
 const request=(path,p={})=>accountApi('/module/'+path,p);
 function page(label){title.textContent=label;body.replaceChildren();status.textContent='';if(!dlg.open)dlg.showModal()}
 function select(p,label,options){const l=node(p,'label',label);const s=node(l,'select');options.forEach(([v,t])=>s.add(new Option(t,v)));return s}
 const compact = matchMedia('(max-width: 700px)');
 const menuButton = $('mobileMenuButton');
 const menu = $('headerActions');
 const closeMenu = () => menuButton.setAttribute('aria-expanded', 'false');
 menuButton.onclick = () => menuButton.setAttribute('aria-expanded', String(menuButton.getAttribute('aria-expanded') !== 'true'));
 menu.addEventListener('click', event => { if (event.target.closest('button')) closeMenu(); });
 document.addEventListener('click', event => { if (!event.target.closest('.masthead')) closeMenu(); });
 document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
   closeMenu();
   menuButton.focus();
  }
 });
 async function refreshReportDaily(){
  const link = $('mobileReportDaily');
  if (!compact.matches || !account || !isReport() || isAdmin()) { link.hidden = true; return; }
  const owner = token;
  try {
   const result = await request('daily');
   if (token === owner && compact.matches && isReport()) link.hidden = !result.exercise;
  } catch { if (token === owner) link.hidden = true; }
 }
 $('mobileReportDaily').onclick = adaptive;
 compact.addEventListener('change', () => { closeMenu(); refreshReportDaily(); });
 window.addEventListener('coach:writing-saved', refreshReportDaily);
 function activate(){
  closeMenu();
  $('mobileModule').textContent = isReport() ? 'Reporter-Akademie' : 'Erörterungen';
  refreshReportDaily();
  const m=$('moduleSwitch');m.replaceChildren();for(const id of writingProfile.modules)m.add(new Option(writingModules[id].name,id));
  m.value=activeModule;m.hidden=m.options.length<2;
  m.onchange=async()=>{const dest=m.value;m.value=activeModule;if(busy||helpBusy||inputLoading||(await flushInkDrafts())===false||!await syncNow())return;
   sessionStorage.setItem('writingCoachSwitch',JSON.stringify({token,module:dest}));location.reload()};
  document.querySelector('.brand h1').textContent='SchreibCoach';document.title='SchreibCoach';
  $('moduleCaption').textContent=(isReport()?'Reporter-Akademie · Berichte':'Erörterungen')+' · Version 1.11.0';
  document.body.classList.toggle('reporter',isReport());
  if(isReport()&&writingProfile.grade>7)$('moduleCaption').textContent+=' · Bewertungsziel Klasse 7';
  if(!isReport()&&writingProfile.grade&&writingProfile.grade<8)$('moduleCaption').textContent+=' · Bewertungsziel Klasse 8';
  if(!isReport())return;
  $('learningOpen').hidden=false;$('learningOpen').textContent='Was kannst du schon?';$('learningOpen').onclick=profileView;
  $('campOpen').hidden=false;$('campOpen').onclick=camp;
  $('adaptiveOpen').hidden=false;$('adaptiveOpen').textContent='Deine nächste Mission';$('adaptiveOpen').onclick=adaptive;
  $('pilotOpen').hidden=!isAdmin();$('pilotOpen').textContent='Berichtswerkstatt';$('pilotOpen').onclick=lab;
  taskTerms(guideFor(day,part)[0]);
  if(writingProfile.startsOn&&writingProfile.startsOn>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}))$('status').textContent='Dein Training beginnt am '+writingProfile.startsOn+'.';
 }
 // Explanations are bound to exact authored prompts, not inferred from unrelated keywords.
 const reportExplanations=new Map([["Wähle den Satz, der eine Beobachtung wiedergibt: A „Mika stürzte neben der Tür.“ B „Das war der aufregendste Moment überhaupt!“ Erkläre kurz.","Eine Beobachtung sagt, was jemand sehen oder hören konnte. Eine Meinung sagt, wie jemand etwas fand. Beispiel: „Die Tür war offen.“ oder „Das war toll!“ Entscheide und erkläre, woran du den Unterschied erkennst."],["Was muss die Klassenleitung über den Ort und die Hilfe erfahren? Nenne beide Angaben.","Stell dir vor, deine Lehrerin war nicht dabei. Sie möchte zwei Dinge wissen: Wo geschah es? Was taten andere, um zu helfen? Suche beide Angaben im Text. Zwei kurze Antworten reichen."],["Schreibe der abwesenden Klassenleitung einen kurzen Bericht. Sie braucht Ort, Zeitpunkt, Hergang und Hilfe.","Schreibe so, dass jemand, der nicht dabei war, den Vorfall versteht. Nenne zuerst Ort und Zeit. Erkläre dann, was passierte und wie geholfen wurde. Bleibe bei den Angaben."],["Beantworte Wer, Wo und Wann mit den Angaben der Notiz.","Suche in der Notiz nach drei Antworten: Wer war beteiligt? Wo geschah es? Wann geschah es? Stichpunkte reichen."],["Kannst du die genaue Uhrzeit nennen? Gib die genaueste Zeitangabe wieder, die belegt ist.","Nenne nur die Zeit, die wirklich in der Notiz steht. Beispiel: Steht dort „in der Pause“, darfst du nicht einfach „10.15 Uhr“ schreiben."],["Berichte dem Hausmeister, was am Kiosk geschah und wie der Weg wieder frei wurde. Lass offene Fragen offen.","Der Hausmeister möchte wissen, was passiert ist und wie der Weg wieder frei wurde. Schreibe diese Dinge in der richtigen Reihenfolge. Was du nicht weißt, lässt du offen."],["Welche Angabe über die Flagge kannst du für einen Ergebnisbericht weglassen? Warum?","Ein Ergebnisbericht informiert über den Ablauf und das Ergebnis. Überlege, welche Angabe über die Flagge dafür unwichtig ist. Erkläre kurz, warum."],["Erkläre die Verspätung. Unterscheide den geplanten vom tatsächlichen Start.","Vergleiche, wann der Start stattfinden sollte und wann er wirklich stattfand. Suche auch nach dem Grund für die Änderung."],["Schreibe für die Sportseite der Schule: Was änderte sich am Start, warum und wer gewann? Beginne gern mit dem Ergebnis.","Schreibe für jemanden, der den Wettkampf nicht gesehen hat. Er soll die Änderung beim Start, ihren Grund und das Ergebnis verstehen. Du darfst mit dem Ergebnis anfangen."],["Ordne diese drei Schritte mit Uhrzeiten: aufstellen, kippen, hinzukommen.","Suche zu jedem der drei genannten Schritte die passende Uhrzeit. Schreibe die Schritte vom frühesten bis zum spätesten auf."],["Ersetze „Das Rad kippte, weil der Hausmeister kam“ durch einen Satz mit der richtigen zeitlichen Beziehung.","„Weil“ nennt einen Grund. „Danach“ zeigt, was später geschah. Prüfe, welche Beziehung die Notiz wirklich zeigt. Schreibe den Satz entsprechend um."],["Rekonstruiere den Vorfall für das Schulbüro. Zeige, was zu welchem Zeitpunkt geschah.","Rekonstruiere bedeutet: Setze die Angaben wie Puzzleteile zusammen. Beginne beim ersten Ereignis und gehe die Uhrzeiten der Reihe nach durch."],["Welche Worte in „So ein riesiges Chaos!“ bewerten das Ereignis? Nenne sie.","Wertende Wörter zeigen, wie jemand etwas findet. Beispiel: „schrecklich“ ist eine Wertung. Suche die Wörter, die hier eine Meinung ausdrücken."],["Formuliere statt „Ein Bücherberg krachte spektakulär herunter“ einen belegbaren Satz.","Belegbar bedeutet: Die Information steht wirklich in der Notiz. Ersetze die aufregenden Wörter durch das, was tatsächlich passiert ist."],["Schreibe für die nächste Büchereiaufsicht einen nüchternen Bericht. Nutze genaue Tätigkeitswörter.","Nüchtern bedeutet hier: ohne Übertreibung. Schreibe, was geschah, mit passenden Verben. Beispiel: „fiel“ statt „krachte dramatisch“."],["Was ist über Noras Sturz sicher? Was ist strittig?","Sicher ist, was die Angaben bestätigen. Strittig ist etwas, bei dem Aussagen nicht übereinstimmen. Trenne beide Dinge."],["Gib Elis und Kims Beobachtung in eigenen Worten wieder. Nenne die Namen.","Lies die beiden Aussagen einzeln. Schreibe mit eigenen Worten, was jede Person gesehen hat. Nenne dabei jeweils ihren Namen."],["Berichte der Aufsicht. Trenne den gemeinsamen Kern, die beiden Aussagen und die bekannte Folge.","Suche zuerst, worüber beide Aussagen übereinstimmen. Schreibe dann getrennt, was jede Person berichtet. Nenne am Ende die bekannte Folge."],["Setze in die Vergangenheit: „Die AG legt 20 Bücher aus.“","Schreibe den Satz so, als sei das Ereignis schon vorbei. Beispiel: Aus „sie spielt“ wird „sie spielte“."],["Schreibe einen Satz, der heute noch gilt: Wo sind die übrigen Bücher seit Donnerstag?","Etwas, das heute noch stimmt, kannst du in der Gegenwart schreiben. Suche den Ort der übrigen Bücher in der Notiz."],["Berichte über die Tauschaktion und den heutigen Standort der übrigen Bücher. Achte auf die Zeitformen und darauf, was gezählt wurde.","Berichte über das vergangene Ereignis. Sage auch, wo die Bücher heute sind. Prüfe, auf welche Zeit sich jeder Satz bezieht und was die Zahlen bedeuten."],["Welche vier Informationen braucht ein abwesendes Orchestermitglied zuerst? Notiere sie.","Stell dir vor, jemand hat die Probe verpasst. Suche vier Angaben, mit denen diese Person schnell versteht, worum es geht. Notiere sie kurz."],["Ersetze „Etwas Aufregendes ist passiert“ durch einen genauen ersten Satz.","Der erste Satz soll dem Leser sagen, was genau passiert ist. Ersetze den ungenauen Anfang durch Informationen aus der Notiz."],["Schreibe einen kurzen Beitrag für das Probenheft. Gib dem Leser zuerst Orientierung und schildere anschließend, wie die Probe weiterging.","Orientierung bedeutet: Der Leser versteht, worum es geht. Nenne zunächst wichtige Angaben zur Probe. Schreibe anschließend, wie sie weiterging."],["Wo liegen Anlaufbahn, Grube und Bank laut Skizze? Beschreibe ihre Lage.","Schau auf die Skizze. Beschreibe, wo die drei genannten Dinge liegen. Nutze Wörter wie „neben“, „links“ oder „hinter“, wenn sie passen."],["Setze Landung, Hilfe und Sturz in die belegte Reihenfolge.","Suche die drei Ereignisse in den Angaben. Schreibe auf, welches zuerst geschah, welches danach und welches zuletzt."],["Schreibe für die Sportlehrkraft, wo Mila landete, wie es zum Abschluss des Sprungs kam und wie ihr geholfen wurde.","Die Sportlehrkraft braucht einen klaren Ablauf. Beschreibe die Landung, den weiteren Verlauf und die Hilfe anhand der Angaben."],["Nenne die beiden Handlungen, durch die der Rucksack zurückkam.","Suche die beiden Dinge, die getan wurden, damit der Rucksack zurückkam. Nenne beide in der passenden Reihenfolge."],["Warum passt der Schlusssatz „Zum Glück gehörte er Timo“ nicht zur Notiz?","Vergleiche den vorgegebenen Schlusssatz mit der Notiz. Prüfe, ob die Aussage über den Besitzer wirklich dort steht."],["Verfasse für das Ausflugsheft einen Bericht. Schließe mit der tatsächlich bekannten Folge.","Schreibe den Ablauf für jemanden, der nicht dabei war. Beende den Bericht mit dem, was am Schluss wirklich bekannt ist."],["Wer brachte das Tuch, wer wischte? Gib beide Namen an.","Suche für jede der beiden Tätigkeiten den richtigen Namen. Du kannst zwei kurze Antworten schreiben."],["Verbinde „Ben brachte ein Tuch. Ada wischte den Tisch trocken.“ Alle Handelnden sollen eindeutig bleiben.","Verbinde die beiden Sätze. Achte darauf, dass der Leser weiterhin weiß, wer welche Tätigkeit ausgeführt hat."],["Berichte über das Missgeschick im Werkraum. Zeige, welche Schritte aufeinander folgten, und prüfe alle Pronomen.","Schreibe die Ereignisse der Reihe nach. Pronomen sind Wörter wie „er“ und „sie“. Prüfe, ob immer klar ist, wen du meinst."],["Prüfe den Satz „Jasmin riss den Haken absichtlich ab“. Welche Behauptung ist unbelegt?","Unbelegt bedeutet: Dafür gibt es keinen sicheren Hinweis in der Notiz. Prüfe, was der Satz behauptet und was die Notiz wirklich sagt."],["Verbessere „Der Hausmeister sah den Haken fallen“. Wer erhielt erst später eine Meldung?","Vergleiche den falschen Satz mit der Notiz. Suche, wer erst später eine Meldung bekam, und verbessere die Aussage."],["Überarbeite den Entwurf: „Jasmin riss den Haken ab. Der Hausmeister sah alles. Die Jacke war kaputt.“ Ersetze die falschen Angaben durch einen vollständigen Bericht aus der Notiz.","Lies den Entwurf Satz für Satz. Vergleiche jede Aussage mit der Notiz. Schreibe dann einen neuen Bericht mit den richtigen Angaben."],["Notiere vier passende Stichpunkte für deinen Bericht zum Schulgarten.","Stichpunkte sind kurze Notizen, keine ganzen Sätze. Suche vier wichtige Informationen, die du später für den Bericht brauchst."],["Welche Angabe zur Wassermenge bleibt offen? Schreibe einen Satz, der ohne Schätzung auskommt.","Eine Schätzung ist eine ungefähre Angabe. Wenn die Wassermenge unbekannt ist, darfst du keine Zahl raten. Schreibe nur, was sicher ist."],["Schreibe für eine Parallelklasse einen zusammenhängenden Bericht. Verwende Ort und Zeit, den Vorfall und die beiden bekannten Folgen.","Schreibe aus den Angaben einen Text, den die andere Klasse verstehen kann. Nenne Ort und Zeit, das Ereignis und beide Folgen."],["Notiere den sicheren Hergang und die offene Frage in zwei getrennten Zeilen.","Schreibe in die erste Zeile, was sicher passiert ist. In die zweite Zeile kommt die Frage, die noch offen ist."],["Erkläre, was Oskar beobachtete und was Pia nicht sehen konnte.","Schau dir beide Aussagen getrennt an. Sage, was Oskar sehen konnte und was Pia nicht sehen konnte."],["Schreibe der abwesenden Klassenleitung einen vollständigen Unfallbericht. Sie soll Ort, Zeit, den Ablauf, die Aussagen und die Hilfe nachvollziehen können.","Stell dir vor, die Klassenleitung war nicht dabei. Schreibe einen vollständigen Bericht: Ort und Zeit, Ablauf, Aussagen und Hilfe. Lass unbekannte Angaben offen."]]);
 const revisedPrompt="Was muss die Klassenleitung über den Ort und die Hilfe erfahren? Nenne beide Angaben.";
 function displayPrompt(prompt){return isReport()&&prompt===revisedPrompt?'Beantworte zwei Fragen:\n1. Wo genau ist Mika gestürzt?\n2. Wie wurde Mika geholfen?':prompt}
 function explanationFor(prompt,report=isReport()){
  if(report)return reportExplanations.get(prompt)||null;
  const matches=glossary.filter(([term])=>prompt.toLocaleLowerCase('de-DE').includes(term.toLocaleLowerCase('de-DE')));
  return matches.length?matches.map(([,title,meaning,example])=>title+': '+meaning+' Beispiel: '+example).join('\n\n'):null;
 }
 function taskTerms(prompt){
  const b=$('taskTermsToggle'),panel=$('taskTermsPanel');if(!b||!panel)return;
  panel.replaceChildren();panel.hidden=true;b.setAttribute('aria-expanded','false');
  const explanation=explanationFor(prompt);
  b.hidden=!explanation;if(!explanation)return;
  node(panel,'p',explanation).style.whiteSpace='pre-line';
  b.onclick=()=>{panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden))};
 }

 function profileFields(panel,profile,grade){
  const checks=Object.entries(names).map(([v,name])=>{const l=node(panel,'label',name);const c=node(l,'input');c.type='checkbox';c.checked=profile.modules.includes(v);return [v,c]});
  const def=select(panel,'Standardmodul',Object.entries(names));def.value=profile.defaultModule;
  const start=node(node(panel,'label','Trainingsbeginn'),'input');start.type='date';start.value=profile.startsOn||'';
  const count=select(panel,'Tägliches Aufgabenziel',[[1,'Eine Mission'],[2,'Zwei Missionen'],[3,'Drei Missionen']]);count.value=profile.dailyCount;
  function refresh(){for(const o of def.options)o.disabled=!checks.find(([id])=>id===o.value)[1].checked;if(def.selectedOptions[0]?.disabled)def.value=checks.find(([,c])=>c.checked)?.[0]||'';}
  for(const [,c] of checks)c.onchange=refresh;refresh();
  return ()=>({modules:checks.filter(([,c])=>c.checked).map(([id])=>id),defaultModule:def.value,startsOn:start.value||null,dailyCount:Number(count.value)});
 }
 async function profileView(){
  page('Was kannst du schon?');const f=await request('profile');
  for(const a of f.abilities){const d=node(body,'details'),s=node(d,'summary',a.label+' · '+(a.score===null?'noch offen':a.score+' %'));
   if(!a.timeline.length){node(d,'p','Dazu fehlt noch ein eigener Schreibversuch.');continue}
   const trend=node(d,'div');trend.className='modTrend';trend.setAttribute('aria-label','Verlauf');
   for(const v of a.timeline.slice(-12)){const bar=node(trend,'span');bar.style.height=(3+v.value*.54)+'px';bar.title=v.at.slice(0,10)+' · '+v.value+' %'}
   node(d,'p','Verlauf: '+a.timeline.slice(-12).map(v=>v.value+' %').join(' → '));node(d,'p','Transfer bei '+a.transfer+' verschiedenen Ereignissen beobachtet.');
   for(const e of a.evidence)node(d,'p',e.task+' · '+e.points+' %'+(e.quote?' · „'+e.quote+'“':''));
  }
  if(f.history.length){const h=node(body,'details');node(h,'summary','Meine Texte und Korrekturen');for(const r of f.history.slice().reverse()){node(h,'h3',r.task_id+' · '+(r.first_draft?'Erstfassung':'Überarbeitung')+(r.assisted?' · mit Hilfe':''));node(h,'p',r.answer);node(h,'p',r.feedback.qualityScore===null?'Noch nicht sicher bewertet':r.feedback.qualityScore+' / 100 Punkte')}}
 }
 async function camp(){
  page('Trainingslager');const [f,diagnosis]=await Promise.all([request('camp'),request('profile')]);
  window.externalEssays?.camp(body);
  const weakest=diagnosis.abilities.filter(a=>a.score!==null).sort((a,b)=>a.score-b.score)[0];
  const groups=new Map();
  for(const t of f.items){
   if(!groups.has(t.course)){const d=node(body,'details');node(d,'summary',t.title+(weakest&&t.ids.some(n=>weakest.id.endsWith(String(n).padStart(2,'0')))?' · empfohlen':''));groups.set(t.course,d)}
   const card=groups.get(t.course);if(t.slot===0)node(card,'h3','Level '+t.level);
   const b=button(card,(t.passed?'✓ ':'')+t.topic,async()=>exercise((await request('open',{taskId:t.id})).exercise));b.disabled=!t.open;
  }
 }
 async function adaptive(){
  page('Deine nächste Mission');const f=await request('daily');
  if(f.exercise)exercise(f.exercise);else node(body,'p','Schreibe zuerst an deinen regulären Missionen weiter. Eine persönliche Aufgabe erscheint, wenn sich bei zwei verschiedenen Ereignissen derselbe Übungsbedarf zeigt und ein neuer Fall verfügbar ist.');
 }
 function exercise(t){
  page(t.topic);node(body,'h3',t.title);renderTaskPrompt(node(body,'div'),t.prompt);for(const m of t.materials)node(body,'blockquote',m);if(t.event==='e09')sketch(body);
  const a=node(node(body,'label','Deine Antwort'),'textarea');a.maxLength=6000;const out=node(body,'div');
  button(body,'Rückmeldung holen',async()=>{const f=await request('submit',{taskId:t.id,answer:a.value,mode:'text'}),attempt={answer:a.value,feedback:f};out.replaceChildren();node(out,'h3',f.qualityScore===null?'Noch offen':f.qualityScore+' / 100');let shown=f;if(needsAgeFeedback(f)){try{shown=await loadAgeFeedback(attempt,t.id)}catch{node(out,'p','Die einfache Erklärung ist noch nicht verfügbar. Deine Punkte sind gespeichert.');return}}node(out,'p',shown.strength);if(shown.improve)node(out,'p',shown.improve);for(const r of shown.competencyRatings)node(out,'p',(skillLabel(r.competency_id)||r.label)+' · '+r.reason)});
  button(body,'Kleiner Tipp',async()=>{const f=await accountApi('/help',{taskId:t.id,question:'Was soll ich als Nächstes tun?',answer:a.value,history:[]});node(out,'p',f.hint)});
  button(body,'Zurück zum Trainingslager',camp);
 }
 async function lab(){
  page('Berichtswerkstatt');const f=await request('lab-catalog'),results=[];
  const grade=select(body,'Klasse',[5,6,7].map(x=>[x,x])),task=select(body,'Textsorte und Aufgabe',[]),example=select(body,'Beispiel',[]);
  function refreshCases(){example.replaceChildren(new Option('Eigener Text',''));for(const c of f.cases.filter(c=>c.task_id===task.value))example.add(new Option(c.id+' · '+c.observation_status,c.id))}
  function refreshTasks(){task.replaceChildren();for(const t of f.examples.filter(t=>t.grades.includes(Number(grade.value))))task.add(new Option(t.genre+' · '+t.title,t.id));refreshCases()}
  grade.onchange=refreshTasks;task.onchange=refreshCases;refreshTasks();
  const models=['gpt-6-luna','gpt-6.1-terra','gpt-6.2-sol','gpt-6.2-astra','gpt-4.1-mini'].map(x=>[x,x]);
  const m1=select(body,'Modell',models),m2=select(body,'Vergleichsmodell (optional)',[['','Kein Vergleich'],...models]);
  const a=node(node(body,'label','Eigener Schülertext'),'textarea');a.maxLength=6000;
  const out=node(body,'div');
  button(body,'Ausgewählten Fall prüfen',async()=>{for(const model of new Set([m1.value,m2.value].filter(Boolean))){
   const r=await request('lab-test',{taskId:task.value,caseId:example.value,grade:Number(grade.value),model,answer:a.value});results.push({model,task:task.value,grade:Number(grade.value),caseId:example.value||null,answer:r.expected?.student_text??a.value,knowledgeVersion:f.version,...r});
   node(out,'h3',model+' · '+(r.result.qualityScore===null?'nicht beurteilbar':r.result.qualityScore+'/100'));
   for(const c of r.result.competencyRatings)node(out,'p',c.label+' · '+c.status+' · '+(c.points??'–')+' · '+c.reason+' · '+c.evidence_ids.join(', '));
   if(r.expected)node(out,'p','Referenz '+(r.expected.level||r.expected.observation_status)+' · '+r.expected.rationale);
   const d=node(out,'details');node(d,'summary','Fundstellen');for(const src of r.sources){const l=node(d,'a',src.id+' · '+src.section);l.href=src.url;l.target='_blank';l.rel='noopener';node(d,'br')}
  }});
  button(body,'Testergebnisse exportieren',()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(results,null,2)],{type:'application/json'}));const a=node(body,'a');a.href=u;a.download='berichtswerkstatt.json';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)});
 }
 function sketch(parent){
  const fig=node(parent,'figure');fig.className='reportSketch';fig.setAttribute('role','img');fig.setAttribute('aria-label','Lageplan. Von links nach rechts: Anlaufbahn, Sandgrube, Bank neben der Grube.');
  for(const name of ['Anlaufbahn','Sandgrube','Bank'])node(fig,'span',name);
 }
 const AGE_VERSION='age-feedback-v3',ageCache=new WeakMap();
 function learnerGrade(f){return writingProfile?.grade??f?.grade??5}
 function needsAgeFeedback(f){return isReport()&&learnerGrade(f)<=7&&Number.isInteger(f?.qualityScore)&&(f.coachingVersion!==AGE_VERSION||f.coachingGrade!==learnerGrade(f))}
 function applyPatch(f,patch){
  const copy=JSON.parse(JSON.stringify(f));
  for(const item of patch.items||[]){
   if(!/^(?:standard|strength|improve|question|expertHint|overall|revision_comparison|competencyRatings\.\d+\.(?:reason|next_action)|language\.edits\.\d+\.reason|styleFeedback\.\d+\.reason)$/.test(item.id)||typeof item.text!=='string')continue;
   const path=item.id.split('.'),key=path.pop();let host=copy;for(const p of path)host=host?.[p];if(host&&typeof host[key]==='string')host[key]=item.text;
  }
  if(copy.language)copy.language.notes=[];
  return copy;
 }
 function ageState(attempt){return ageCache.get(attempt)}
 function displayFeedback(attempt){
  const f=attempt.feedback||{};if(!needsAgeFeedback(f))return f;
  const c=ageCache.get(attempt),patch=c?.patch;
  if(patch?.version===AGE_VERSION&&patch.grade===learnerGrade(f))return applyPatch(f,patch);
  const copy=JSON.parse(JSON.stringify(f));
  copy.standard=copy.passed?'Du hast die Aufgabe geschafft.':'Übe noch ein bisschen weiter.';
  copy.strength='Die einfache Erklärung wird vorbereitet.';
  copy.improve='';copy.question='';
  for(const x of copy.competencyRatings||[]){x.reason='';x.next_action=null}
  for(const x of copy.language?.edits||[])x.reason='';
  for(const x of copy.styleFeedback||[])x.reason='';
  if(copy.language)copy.language.notes=[];
  return copy;
 }
 async function loadAgeFeedback(attempt,taskId){
  if(!needsAgeFeedback(attempt.feedback))return attempt.feedback;
  const old=ageCache.get(attempt);if(old?.patch)return displayFeedback(attempt);if(old?.promise)return old.promise;
  const auth=token,owner=account?.id,grade=learnerGrade(attempt.feedback),module=activeModule;
  const pending=(async()=>{
   try{
    const f=await accountApi('/module/feedback-language',{taskId,answer:attempt.answer,score:attempt.feedback.qualityScore},auth,module);
    if(auth!==token||owner!==account?.id||module!==activeModule)throw Error('Bitte öffne die Aufgabe erneut.');
    if(f.patch?.version!==AGE_VERSION||f.patch.grade!==grade||!Array.isArray(f.patch.items))throw Error('Die Erklärung ist noch nicht verfügbar.');
    ageCache.set(attempt,{patch:f.patch});return displayFeedback(attempt);
   }catch(e){ageCache.set(attempt,{error:e.message});throw e}
  })();
  ageCache.set(attempt,{promise:pending});return pending;
 }

 function skillLabel(id){const labels=['Für wen schreibe ich?','Wichtiges finden','Bei den Fakten bleiben','Die richtige Reihenfolge','Den Bericht aufbauen','Sachlich schreiben','Sagen, wer etwas sah','Sätze klar verbinden','Richtig schreiben','Den Text verbessern'];return /^BER-K(?:0[1-9]|10)$/.test(id||'')?labels[Number(id.slice(-2))-1]:null}
 function helpPresets(){const labels=isReport()?['Ich verstehe die Frage nicht.','Wie fange ich an?','Was soll ich als Nächstes tun?']:['Mir fällt kein weiteres Argument ein.','Ich verstehe die Aufgabe nicht.','Sind meine Argumente zu ähnlich?'];$('helpPresets').querySelectorAll('button').forEach((b,i)=>{b.dataset.q=labels[i];b.textContent=labels[i]})}
 window.writingUI={activate,profileFields,sketch,taskTerms,skillLabel,helpPresets,displayPrompt,explanationFor,needsAgeFeedback,displayFeedback,loadAgeFeedback,ageState};
 const resume=sessionStorage.getItem('writingCoachSwitch');sessionStorage.removeItem('writingCoachSwitch');
 if(resume)(async()=>{try{const info=JSON.parse(resume);if(!Object.hasOwn(names,info.module))return;url=apiBase+'/m/'+info.module;const f=await accountApi('/account/resume',{},info.token);await enterWritingSession({...f,token:info.token});}catch(e){url=apiBase;$('loginError').textContent=e.message}})();
})();
