// Replaces the old standard selector with a single Bayern workshop.
(()=>{
 const $=id=>document.getElementById(id);
 const add=(parent,tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;parent.append(e);return e};
 const card=(parent,title,subtitle='')=>{const c=add(parent,'section','','resultCard pilotCard');add(c,'h3',title);if(subtitle)add(c,'small',subtitle);return c};
 const status=t=>$('pilotStatus').textContent=t;
 const labels={beobachtet:'Beobachtet',nicht_gezeigt:'Nicht gezeigt',nicht_gefordert:'Nicht gefordert',nicht_beurteilbar:'Nicht beurteilbar'};
 const models=['gpt-6-luna','gpt-6.1-terra','gpt-6.2-sol','gpt-6.2-astra','gpt-4.1-mini'];
 let catalog=null,slot=null,busy=false,pending=null,batchStop=false,ownerToken=null;const results=[];
 const grade=$('pilotVersion'),task=$('pilotTask'),model=add(grade.parentElement,'select');
 // Move the new model selector next to the grade selector, inside the existing dialog.
 grade.after(model);const ml=document.createElement('label');ml.htmlFor='bayernModel';ml.textContent='KI-Modell für Test und Kalibrierung';model.before(ml);model.id='bayernModel';
 model.add(new Option('Backend-Standard',''));for(const m of models)model.add(new Option(m,m));
 grade.previousElementSibling.textContent='Jahrgangsstufe';
 $('pilotLanguageProfile').querySelector('summary').textContent='Meine Kompetenzentwicklung · neue Didaktik';
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 async function api(path,p={}){
  if(!isAdmin()||!token||token!==ownerToken)throw Error('Bitte die Werkstatt als Administrator erneut öffnen.');
  const session=token;const res=await fetch(url+'/pilot/bayern-'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session},body:JSON.stringify({...p,...(model.value?{model:model.value}:{})}),signal:AbortSignal.timeout(145000)});
  const f=await res.json();if(token!==session||!isAdmin())throw Error('Sitzung geändert.');if(!res.ok){const e=Error(f.error||'Anfrage fehlgeschlagen.');e.status=res.status;throw e}return f;
 }
 function controls(){
  grade.disabled=busy||!catalog;task.disabled=busy||!catalog;model.disabled=busy;
  $('pilotSubmit').disabled=busy||!slot||slot.attempts.length>=30;$('pilotCancelEdit').disabled=busy;$('pilotAnswer').readOnly=busy;
  $('pilotCases').querySelectorAll('button,select').forEach(b=>{if(b.id!=='bayernStop')b.disabled=busy});
 }
 async function run(fn){if(busy)return;busy=true;controls();try{await fn()}catch(e){status(e.message)}finally{busy=false;controls()}}
 function clearTask(){slot=null;pending=null;$('pilotAssignment').replaceChildren();$('pilotResult').replaceChildren();$('pilotEditor').hidden=true;$('pilotResult').hidden=true;$('pilotAnswer').value=''}
 function sources(parent,t){
  const d=add(parent,'details','','resultCard pilotCard');add(d,'summary','Kriterien, Gewichtung und Quellen');
  for(const c of t.criteria){add(d,'h4',c.label+' · Gewicht '+c.weight);add(d,'p',c.target)}
  for(const s of t.sources){const row=add(d,'p');add(row,'span',s.id+' · '+s.section+' ');try{const u=new URL(s.url);if(u.protocol==='https:'||u.protocol==='http:'){const a=add(row,'a','Quelle');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer'}}catch{}}
 }
 function assignment(t){
  const root=$('pilotAssignment');root.replaceChildren();add(root,'small','Gymnasium Bayern · Klasse '+t.grade+' · Wissensbasis 2.0.0');add(root,'h3',t.form);add(root,'p',t.task);
  for(const m of t.materials){const c=card(root,m.label,m.id);add(c,'p',m.text||'Externe Textgrundlage fehlt. Die Aufgabe bleibt gesperrt.')}
  sources(root,t);
 }
 function showEditor(answer=''){
  $('pilotResult').hidden=true;$('pilotEditor').hidden=false;$('pilotAnswer').value=answer;$('pilotCancelEdit').hidden=!slot?.attempts.length;$('pilotSubmit').textContent=slot?.attempts.length?'Überarbeitung einsenden':'Einsenden und bewerten';status('');controls();
 }
 function redText(parent,answer,errors){
  const paper=add(parent,'div','','pilotPaper'),line=add(paper,'div','','pilotPaperText');
  const marks=errors.map(x=>({...x,start:answer.indexOf(x.quote)})).filter(x=>x.start>=0&&answer.indexOf(x.quote,x.start+1)<0).sort((a,b)=>a.start-b.start||b.quote.length-a.quote.length);
  let pos=0;for(const x of marks){if(x.start<pos)continue;line.append(document.createTextNode(answer.slice(pos,x.start)));const mark=add(line,'span','','pilotMark');add(mark,'span',x.correction||'streichen','pilotReplacement');add(mark,'del',x.quote);add(mark,'sup',{spelling:'R',grammar:'G',punctuation:'Z',expression:'A'}[x.category]);pos=x.start+x.quote.length}line.append(document.createTextNode(answer.slice(pos)));
  add(parent,'small','R = Rechtschreibung · Z = Zeichensetzung · G = Grammatik · A = Ausdruck · W = Wiederholung. Mehrdeutige Belege stehen nur in der Liste.');
 }
 function scoreCard(parent,a,t,cal=false){
  const f=a.feedback,byId=Object.fromEntries(t.criteria.map(x=>[x.id,x]));
  const hero=card(parent,f.total===null?'Keine belastbare Gesamtpunktzahl':f.total+' / 100 Punkte','Klasse '+t.grade+' · Vorläufige App-Skala · keine Schulnote');
  add(hero,'p',f.overall);if(a.model)add(hero,'small','Modell: '+a.model);
  if(!cal)add(hero,'small',a.assisted?'Unterstützte Fassung':a.seq===1?'Erstfassung · ohne erfasste Expertenhilfe':'Überarbeitung · ohne erfasste Expertenhilfe');
  if(f.revision_comparison)add(hero,'p',f.revision_comparison);
  const c=card(parent,'Kompetenzen','Stufenanker und differenzierte Punkte');
  for(const x of f.criteria){
   const d=add(c,'details','','resultScoreRow'),sum=add(d,'summary');add(sum,'span',byId[x.competency_id]?.label||x.competency_id);add(sum,'strong',x.points===null?'—':x.points+'/100');
   if(x.points!==null){const track=add(d,'div','','resultScoreTrack');track.style.display='block';track.style.height='8px';const fill=add(track,'div','','full');fill.style.width=x.points+'%';fill.style.height='100%';fill.style.background='#6b52b3'}
   add(d,'small',labels[x.status]+(x.level?' · Stufe '+x.level+'/5':'')+' · Gewicht '+x.weight);
   if(x.quote)add(d,'blockquote',x.quote,'pilotQuote');add(d,'p',x.reason);if(x.next_action)add(d,'p','Nächster Schritt: '+x.next_action);add(d,'small','Fundstellen: '+x.evidence_ids.join(', '));
  }
  const lang=add(parent,'details','','resultCard pilotCard');add(lang,'summary','✎ Rotstiftkorrektur · '+f.language_errors.length+' Sprachfehler');redText(lang,a.answer,f.language_errors);
  for(const x of f.language_errors){const n=add(lang,'div','','pilotCorrection');add(n,'del',x.quote);add(n,'strong',' → '+(x.correction||'streichen'));add(n,'small',({spelling:'R',grammar:'G',punctuation:'Z',expression:'A'}[x.category]||'')+': '+x.explanation)}
  if(f.style_suggestions.length){const d=add(parent,'details','','resultCard pilotCard');add(d,'summary','Freiwillige Stilvarianten (blau)');for(const x of f.style_suggestions){const group=add(d,'div','','pilotOptional');add(group,'blockquote',x.quote,'pilotQuote');add(group,'strong',(x.category==='repetition'||(!x.category&&/\b(?:Wortwiederholung|Wiederholung|Wiederholungen)\b/i.test(x.reason||''))?'W*':'A*')+' · '+x.alternative);add(group,'p',x.reason)}}
  if(!cal&&a.expertAvailable){const ex=card(parent,'Expertenhinweis','Denkhilfe statt Ersatztext');const b=add(ex,'button','Hinweis abrufen');const id=slot.slotId;b.onclick=async()=>{b.disabled=true;try{const f=await api('expert',{slotId:id,attemptId:a.id});add(ex,'p',f.hint||'Kein zusätzlicher Hinweis.');add(ex,'small','Weitere Fassungen gelten nach diesem Abruf als unterstützt.');b.remove()}catch(e){status(e.message);b.disabled=false}}}
 }
 function showResult(){
  const root=$('pilotResult');root.replaceChildren();const a=slot?.attempts.at(-1);if(!a){showEditor();return}
  $('pilotEditor').hidden=true;root.hidden=false;scoreCard(root,a,slot.task);
  const b=add(root,'button','Text gezielt überarbeiten','primary');b.disabled=slot.attempts.length>=30;b.onclick=()=>showEditor(a.answer);
  if(slot.attempts.length>1){const history=add(root,'details','','resultCard pilotCard');add(history,'summary','Frühere Fassungen ('+(slot.attempts.length-1)+')');for(const old of slot.attempts.slice(0,-1).reverse()){const d=add(history,'details');add(d,'summary','Versuch '+old.seq+' · '+(old.total??'nicht beurteilbar'));scoreCard(d,old,slot.task)}}
 }
 async function openTask(){
  clearTask();const t=catalog.tasks.find(x=>x.id===task.value);if(!t)return;assignment(t);if(t.blocked){status('Die notwendige externe Vorlage ist noch nicht verfügbar.');return}
  status('Aufgabe wird geladen …');slot=await api('open',{taskId:t.id,grade:t.grade});assignment(slot.task);showResult();status('');
 }
 async function changeGrade(){task.replaceChildren();for(const t of catalog.tasks.filter(x=>x.grade===Number(grade.value)))task.add(new Option(t.id+' · '+t.form,t.id));await openTask()}
 function calibrationView(cases){
  const root=$('pilotCases');root.replaceChildren();const info=add(root,'p','Redaktionelle Sollstufen, noch nicht lehrkraftvalidiert. Keine erfundenen 100-Punkte-Sollwerte. C8 ist eine deterministische Statusprüfung ohne KI-Kosten.');
  const label=add(root,'label','Bewertungen je Fall');const repeat=add(label,'select');repeat.add(new Option('1 · Schnelltest','1'));repeat.add(new Option('3 · Stabilitätstest','3'));
  const all=add(root,'button','Alle Referenzfälle prüfen','primary'),stop=add(root,'button','Nach aktuellem Fall stoppen');stop.id='bayernStop';stop.disabled=true;
  const summary=add(root,'p');const rows=new Map();
  function update(){
   const selected=results.filter(r=>r.requestedModel===(model.value||'default'));const ai=selected.filter(r=>!r.systemCheck),checks=selected.filter(r=>r.systemCheck);const exact=ai.filter(r=>r.match).length;const near=ai.filter(r=>r.actualStatus===r.expectedStatus&&(r.expectedLevel===null?r.actualLevel===null:Number.isInteger(r.actualLevel)&&Math.abs(r.actualLevel-r.expectedLevel)<=1)).length;const comparable=ai.filter(r=>Number.isInteger(r.actualLevel)&&Number.isInteger(r.expectedLevel));const mae=comparable.length?comparable.reduce((n,r)=>n+Math.abs(r.actualLevel-r.expectedLevel),0)/comparable.length:null;summary.textContent=ai.length+' KI-Bewertungen · '+exact+' exakt'+(ai.length?' ('+(100*exact/ai.length).toFixed(1)+' %) · '+near+' höchstens eine Stufe Abweichung':'')+(mae===null?'':' · mittlere Stufenabweichung '+mae.toFixed(2))+' · Systemprüfungen '+checks.filter(r=>r.match).length+'/'+checks.length;
   for(const c of cases){const list=selected.filter(r=>r.caseId===c.id);rows.get(c.id).textContent=list.length?list.map(r=>r.actualLevel===null?labels[r.actualStatus]:('Stufe '+r.actualLevel+' · '+(r.match?'✓':'abweichend'))).join(' | '):'Noch nicht geprüft'}
  }
  function display(r){const out=$('pilotCalibrationOutput');out.replaceChildren();add(out,'h3',r.caseId+' · Soll / Ist');add(out,'p','Soll: '+(r.expectedLevel??labels[r.expectedStatus])+' · Ist: '+(r.actualLevel??labels[r.actualStatus])+' · '+(r.match?'Übereinstimmung':'Abweichung'));if(r.referenceReason)add(out,'p','Referenzbegründung: '+r.referenceReason);if(r.answer)add(out,'blockquote',r.answer,'pilotQuote');if(r.feedback)scoreCard(out,r,r.task,true)}
  async function check(c){const r=await api('calibrate',{caseId:c.id});if(r.version!==catalog.version)throw Error('Bewertungsrevision geändert. Bitte Werkstatt neu laden.');results.push({...r,requestedModel:model.value||'default',at:new Date().toISOString()});update();return r}
  for(const c of cases){const row=add(root,'div','','pilotCase');add(row,'strong',c.id+' · Klasse '+c.grade+' · '+c.competencyIds.join(', ')+' · Soll '+(c.expectedLevel??labels[c.expectedStatus]));rows.set(c.id,add(row,'small','Noch nicht geprüft'));const b=add(row,'button','Einmal prüfen');b.onclick=()=>run(async()=>{status(c.id+' wird geprüft …');display(await check(c));status('Referenzprüfung abgeschlossen.')});const detail=add(row,'button','Ergebnisse');detail.onclick=()=>{const out=$('pilotCalibrationOutput');out.replaceChildren();for(const r of results.filter(x=>x.caseId===c.id)){const b=add(out,'button',(r.model||'Systemprüfung')+' · '+(r.actualLevel??labels[r.actualStatus]));b.onclick=()=>display(r)}}}
  stop.onclick=()=>{batchStop=true;stop.disabled=true};
  all.onclick=()=>run(async()=>{batchStop=false;stop.disabled=false;let last=0;try{for(let n=0;n<Number(repeat.value);n++){for(const c of cases){if(batchStop)return;const selected=results.filter(r=>r.caseId===c.id&&r.requestedModel===(model.value||'default'));if(selected.length>n||c.systemCheck&&selected.length)continue;const wait=Math.max(0,12500-(Date.now()-last));for(let elapsed=0;elapsed<wait&&!batchStop;elapsed+=500)await delay(Math.min(500,wait-elapsed));if(batchStop)return;status(c.id+' · Durchlauf '+(n+1));last=Date.now();await check(c)}}status('Sammelprüfung abgeschlossen.')}finally{stop.disabled=true;update()}});
  const reset=add(root,'button','Neuen Kalibrierlauf beginnen');reset.onclick=()=>{if(busy)return;if(results.length&&!confirm('Bisherige Kalibrierergebnisse aus der Ansicht entfernen? Bei Bedarf zuerst exportieren.'))return;results.length=0;$('pilotCalibrationOutput').replaceChildren();update()};
  const exportBtn=add(root,'button','Kalibrierprotokoll exportieren');exportBtn.onclick=()=>{const blob=new Blob([JSON.stringify({version:catalog.version,kbVersion:catalog.kbVersion,results},null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='bayern-kalibrierung-pilot2.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};model.onchange=update;update();
 }
 $('pilotOpen').onclick=()=>run(async()=>{
  if(!isAdmin())return;if(ownerToken!==token||catalog?.version!=='bayern-2.0.0-pilot2')results.length=0;ownerToken=token;catalog=null;clearTask();$('pilotDialog').showModal();status('Wissensbasis und Prüfsummen werden geprüft …');$('pilotStandard').textContent='Didaktik Bayern 2.0.0 · Bewertungsrevision 2 · Admin-Test';$('pilotNotice').textContent='Neue einheitliche Bewertungsgrundlage. Schülerbewertung bleibt unverändert.';$('pilotCases').replaceChildren();$('pilotCalibrationOutput').replaceChildren();$('pilotLanguageProfileContent').replaceChildren();$('pilotLanguageProfile').open=false;
  catalog=await api('catalog');if(catalog.kbVersion!=='2.0.0'||catalog.version!=='bayern-2.0.0-pilot2'){catalog=null;throw Error('Worker noch nicht auf dem neuen Stand. Deployment prüfen.')}
  grade.replaceChildren();for(let g=8;g<=13;g++)grade.add(new Option('Klasse '+g,String(g)));grade.value='10';calibrationView(catalog.calibration);await changeGrade();$('pilotBody').scrollTop=0;
 });
 grade.onchange=()=>run(changeGrade);task.onchange=()=>run(openTask);
 $('pilotLanguageRefresh').onclick=()=>run(async()=>{const root=$('pilotLanguageProfileContent');root.replaceChildren();const f=await api('profile');if(!f.topics.length)add(root,'p','Noch keine eigenständigen Testtexte im neuen Standard.');for(const t of f.topics){const c=card(root,t.task.form,'Klasse '+t.task.grade+' · '+t.count+' ununterstützte Fassungen');add(c,'p','Erstfassung / letzte Fassung: '+(t.first.total??'—')+' → '+(t.latest.total??'—')+' Punkte');for(const x of t.latest.feedback.criteria){const old=t.first.feedback.criteria.find(y=>y.competency_id===x.competency_id);add(c,'p',(t.task.criteria.find(y=>y.id===x.competency_id)?.label||x.competency_id)+': '+(old?.points??'—')+' → '+(x.points??'—'))}}});
 $('pilotSubmit').onclick=()=>run(async()=>{if(!slot)return;const answer=$('pilotAnswer').value.trim(),baseSeq=slot.attempts.at(-1)?.seq||0;if(answer.length<5)throw Error('Bitte zuerst einen eigenen Text schreiben.');if(!pending||pending.answer!==answer||pending.baseSeq!==baseSeq)pending={answer,baseSeq,requestId:crypto.randomUUID()};status('Text wird nach der neuen Didaktik bewertet …');slot=await api('submit',{slotId:slot.slotId,...pending});pending=null;showResult();status('Bewertung gespeichert.');$('pilotResult').scrollIntoView({block:'start'})});
 $('pilotCancelEdit').onclick=()=>{pending=null;showResult()};$('pilotClose').onclick=()=>$('pilotDialog').close();$('pilotDialog').addEventListener('close',()=>{batchStop=true});
})();
