// Separate admin pilot; reuses existing session, styling and Worker.
(()=>{
 const $=id=>document.getElementById(id);
 const add=(parent,tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;parent.append(e);return e};
 let slot=null,catalog=null,busy=false,pending=null;const calibrationRuns=new Map();let batchActive=false,batchStop=false;const delay=ms=>new Promise(r=>setTimeout(r,ms));
 const status=t=>$('pilotStatus').textContent=t;
 async function api(path,p={}){
  if(!isAdmin()||!token)throw Error('Bitte als Administrator anmelden.');
  const res=await fetch(url+'/pilot/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(p),signal:AbortSignal.timeout(145000)});
  const f=await res.json();if(!res.ok){const e=Error(f.error||'Anfrage fehlgeschlagen.');e.status=res.status;throw e;}return f;
 }
 function setBusy(v){busy=v;$('pilotVersion').disabled=v||!$('pilotVersion').options.length;$('pilotTask').disabled=v||!catalog;$('pilotSubmit').disabled=v||!slot;$('pilotCancelEdit').disabled=v||!slot;$('pilotAnswer').readOnly=v;$('pilotCases').querySelectorAll('button').forEach(b=>b.disabled=v)}
 async function run(fn){if(busy)return;setBusy(true);try{await fn()}catch(e){status(e.message);$('pilotStatus').scrollIntoView({block:'nearest'})}finally{setBusy(false)}}
 function card(parent,title,sub){const c=add(parent,'div','','resultCard pilotCard');add(c,'h3',title);if(sub)add(c,'small',sub);return c}
 function quote(parent,q){if(q!==null&&q!==undefined)add(parent,'blockquote',q,'pilotQuote');else add(parent,'small','Bezug: eine erkennbare Auslassung.')}
 function showEditor(answer=''){ $('pilotEditor').hidden=false;$('pilotResult').hidden=true;$('pilotAnswer').value=answer;$('pilotCancelEdit').hidden=!slot?.attempts?.length;$('pilotSubmit').textContent=slot?.attempts?.length?'Überarbeitung einsenden':'Einsenden und bewerten';status('');}
 function expertButton(parent,a){
  const d=add(parent,'details','','expertTip');add(d,'summary','💡 Expertenwissen · Optimierung, Alternative oder Transfer');const body=add(d,'div','','expertBody');let loaded=false,loading=false;
  d.addEventListener('toggle',async()=>{if(!d.open||loaded||loading)return;loading=true;body.replaceChildren();add(body,'p','Expertenfassung wird erstellt …');try{const f=await api('expert',{slotId:slot.slotId,attemptId:a.id});const v=f.expert;body.replaceChildren();add(body,'h4',{optimization:'Optimierte Fassung',alternative:'Gleichwertige sprachliche Alternative',transfer:'Transferimpuls'}[v.mode]);add(body,'div',v.text,'expertSample');add(body,'h4','Warum das weiterhilft');for(const t of v.why)add(body,'p',t);add(body,'small','Nach Abruf gilt eine weitere Überarbeitung als unterstützt. Die Bewertung dieser Einsendung bleibt unverändert.');loaded=true}catch(e){body.replaceChildren();add(body,'p',e.message,'error');add(body,'small','Schließe den Bereich und öffne ihn erneut, um es noch einmal zu versuchen.')}finally{loading=false}});
 }
 function redText(parent,answer,errors){
  const paper=add(parent,'div','','pilotPaper');const text=add(paper,'div','','pilotPaperText');const marks=[];
  for(const x of errors){const start=answer.indexOf(x.quote);if(start<0||answer.indexOf(x.quote,start+1)>=0)continue;marks.push({start,end:start+x.quote.length,...x})}
  marks.sort((a,b)=>a.start-b.start||b.end-a.end);let pos=0;
  for(const x of marks){if(x.start<pos)continue;text.append(document.createTextNode(answer.slice(pos,x.start)));const mark=add(text,'span','','pilotMark');add(mark,'span',x.correction||'streichen','pilotReplacement');add(mark,'del',x.quote);add(mark,'sup',{spelling:'R',grammar:'G',punctuation:'K'}[x.category]);pos=x.end}
  text.append(document.createTextNode(answer.slice(pos)));add(parent,'small','R = Rechtschreibung · G = Grammatik · K = Zeichensetzung. Mehrdeutige Textstellen werden nur in der Liste erklärt.');
 }
 function renderAttempt(parent,a,task,{calibration=false}={}){
  const f=a.feedback,labels=Object.fromEntries(task.criteria.map(c=>[c.id,c.label]));
  const hero=add(parent,'div','','resultHero');add(hero,'small',(calibration?'Kalibrierung':'Versuch '+a.seq)+' · Didaktik '+task.version,'resultKicker');add(hero,'h2',f.total+' / 100 Punkte');add(hero,'p',f.total>=90?'★ Sternniveau erreicht':'☆ Sternniveau noch nicht erreicht');if(!calibration)add(hero,'small',a.assisted?'Unterstützte Überarbeitung':a.seq===1?'Erstfassung · keine erfasste Expertenhilfe':'Überarbeitung ohne zuvor abgerufene Expertenfassung');if(a.model)add(hero,'small','Modell: '+a.model);if(task.version!=='1.0')add(hero,'small','Bewertung auf Zieljahrgangsniveau · keine Schulnote');
  const c=card(parent,'Inhaltliche Rückmeldung','Konkrete Stärken und priorisierte Verbesserungen');
  if(f.strengths.length){add(c,'h4','Das gelingt dir');for(const x of f.strengths){const n=add(c,'div','','resultNote positiveNote');add(n,'p',x.text);if(x.quote!==null)quote(n,x.quote)}}
  if(f.improvements.length){add(c,'h4','Das kannst du verbessern');for(const x of f.improvements.slice().sort((a,b)=>a.priority-b.priority)){const n=add(c,'div','','resultNote improveNote');add(n,'strong',labels[x.criterion]||x.criterion);quote(n,x.quote);add(n,'p',x.diagnosis);add(n,'small',x.why)}}else add(c,'p','Keine wesentliche Schwäche festgestellt. Bei guten Texten sind freiwillige Alternativen oder Transfer möglich.');
  if(f.next_step){add(c,'h4','Dein nächster Schritt');add(c,'p',f.next_step)}
  if(f.revision_task){const n=add(c,'div','','resultNote questionNote');add(n,'h4','Gezielter Überarbeitungsauftrag');add(n,'p',f.revision_task.instruction);const ul=add(n,'ul');for(const v of f.revision_task.success_criteria)add(ul,'li',v)}
  if(f.revision_comparison){const n=card(parent,'Deine Entwicklung','Vergleich mit der ersten und vorherigen Fassung');for(const v of f.revision_comparison.changes)add(n,'p',v);if(f.revision_comparison.remaining)add(n,'p',f.revision_comparison.remaining)}
  const score=card(parent,'Bewertung','Aufgabenspezifisches Raster · 100 Punkte');
  for(const x of f.criteria){const d=add(score,'details','','resultScoreRow');const s=add(d,'summary');add(s,'span',labels[x.id]||x.id);const track=add(s,'span','','resultScoreTrack');const bar=add(track,'span','','full');bar.style.width=(100*x.points/x.max)+'%';add(s,'strong',x.points+'/'+x.max);add(s,'span','','resultChevron');quote(d,x.quote);add(d,'p',x.reason)}
  if(Array.isArray(f.style_profile)&&Array.isArray(task.styleDimensions)){
   const profile=card(parent,'Sprachprofil','Fünf getrennte Kompetenzen · insgesamt '+f.style_profile.reduce((n,x)=>n+x.points,0)+'/20 Punkte');
   const labels=Object.fromEntries(task.styleDimensions.map(x=>[x.id,x.label]));
   for(const x of f.style_profile){const d=add(profile,'details','','resultScoreRow');const sum=add(d,'summary');add(sum,'span',labels[x.id]||x.id);const track=add(sum,'span','','resultScoreTrack');const bar=add(track,'span','','full');bar.style.width=(25*x.points)+'%';add(sum,'strong',x.points+'/4');add(sum,'span','','resultChevron');quote(d,x.quote);add(d,'p',x.reason)}
   const low=Math.min(...f.style_profile.map(x=>x.points));if(low<3)add(profile,'p','Trainingsschwerpunkt: '+f.style_profile.filter(x=>x.points===low).map(x=>labels[x.id]||x.id).join(' · '),'pilotStar');else add(profile,'small','Ausdruck insgesamt sicher. Nutze Stilvarianten und Expertenwissen zur weiteren Entwicklung.');
  }
  const lang=add(parent,'details','','resultCard pilotCard pilotLanguage');add(lang,'summary','✎ Rotstiftkorrektur · '+f.language_errors.length+' Sprachfehler');redText(lang,a.answer,f.language_errors);
  for(const x of f.language_errors){const n=add(lang,'div','','pilotCorrection');add(n,'del',x.quote);add(n,'strong',' → '+(x.correction||'streichen'));add(n,'small',x.explanation)}
  if(f.style_suggestions.length){const style=add(parent,'details','','resultCard pilotCard');add(style,'summary','Sprachtraining · '+f.style_suggestions.length+' freiwillige Stilvarianten');for(const x of f.style_suggestions){const n=add(style,'div','','pilotCorrection');quote(n,x.quote);add(n,'strong',x.alternative);add(n,'small',x.reason)}}
  if(!calibration){const ex=card(parent,'Expertenwissen','Auch bei sehr guten Lösungen');expertButton(ex,a)}
 }
 function showResult(){
  const result=$('pilotResult');result.replaceChildren();result.hidden=false;const a=slot.attempts.at(-1);if(!a){showEditor();return}
  $('pilotEditor').hidden=true;renderAttempt(result,a,slot.task);
  const controls=add(result,'div','','actions');const revise=add(controls,'button','Text gezielt überarbeiten','primary');revise.onclick=()=>showEditor(a.answer);if(slot.attempts.length>=30)revise.disabled=true;
  add(result,'p',slot.star?'★ Ein Teststern für diese Aufgabe – auch nach weiteren Versuchen maximal einer.':'☆ Noch kein Teststern. Ab 90 Punkten wird einer vergeben.','pilotStar');
  if(slot.attempts.length>1){const history=add(result,'details','','resultCard pilotCard');add(history,'summary','Frühere Fassungen ('+(slot.attempts.length-1)+')');for(const old of slot.attempts.slice(0,-1).reverse()){const d=add(history,'details');add(d,'summary','Versuch '+old.seq+' · '+old.total+'/100');renderAttempt(d,old,slot.task)}}
 }
 function clearTask(){slot=null;pending=null;$('pilotAssignment').replaceChildren();$('pilotAnswer').value='';$('pilotEditor').hidden=true;$('pilotResult').replaceChildren();$('pilotResult').hidden=true}
 async function openTask(id){clearTask();status('Aufgabe wird geladen …');const f=await api('open',{exerciseId:id,packageVersion:catalog.version});if(f.task?.version!==catalog.version)throw Error('Aufgabe gehört zum falschen Bewertungsstandard. Bitte Werkstatt neu öffnen.');slot=f;pending=null;const task=f.task;const box=$('pilotAssignment');box.replaceChildren();add(box,'small',(task.target_grade||(task.band==='middle'?'Mittelstufe · Klasse 8–10':'Oberstufe · Klasse 11–13'))+' · Standard '+task.version+' · Schwierigkeit '+task.difficulty+'/5 · ca. '+task.estimated_minutes+' Min.');add(box,'h3',task.topic);add(box,'p',task.task);showResult();status('')}

 function renderCalibration(c,f){
  const out=$('pilotCalibrationOutput');out.replaceChildren();add(out,'h3',c.exerciseId+' · '+c.quality);add(out,'p',(f.withinRange?'✓ Im Toleranzband':'Außerhalb des Toleranzbands')+' · Soll '+f.expected+', Ist '+f.feedback.total,'pilotStar');add(out,'blockquote',f.answer,'pilotQuote');const t=catalog.tasks.find(t=>t.id===c.exerciseId);renderAttempt(out,{feedback:f.feedback,model:f.model,answer:f.answer},t,{calibration:true});const dif=card(out,'Vergleich je Kriterium','Redaktioneller Sollwert / KI-Istwert');for(const x of f.feedback.criteria)add(dif,'p',x.id+': '+f.expectedCriteria[x.id]+' / '+x.points+' (max. '+x.max+')')
 }
 async function waitBatch(ms){const end=Date.now()+ms;while(!batchStop&&Date.now()<end)await delay(Math.min(500,end-Date.now()));return !batchStop}
 function renderCases(){
  const cases=$('pilotCases');cases.replaceChildren();const rows=new Map();
  const toolbar=add(cases,'div','','actions');
  const all=add(toolbar,'button','Alle Referenzfälle prüfen','primary'),stop=add(toolbar,'button','Nach aktuellem Fall stoppen');stop.hidden=true;
  add(cases,'small','Der Sammellauf startet direkt und bewertet jeden noch offenen Fall über die API. Dabei entstehen dieselben Kosten wie bei Einzelprüfungen.');const progress=add(cases,'progress');progress.max=catalog.calibration.length;progress.value=calibrationRuns.size;progress.style.width='100%';
  const info=add(cases,'p','','pilotStar');
  function update(){progress.value=calibrationRuns.size;const inside=[...calibrationRuns.values()].filter(x=>x.withinRange).length;info.textContent=calibrationRuns.size+' / '+catalog.calibration.length+' geprüft · '+inside+' im Toleranzband';all.textContent=calibrationRuns.size&&calibrationRuns.size<catalog.calibration.length?'Fehlende Referenzfälle prüfen':'Alle Referenzfälle prüfen'}
  for(const c of catalog.calibration){
   const row=add(cases,'div','','pilotCase');add(row,'span',c.exerciseId+' · '+c.quality+' · Soll '+c.expected+' ('+c.range.join('–')+')');const buttons=add(row,'div','','actions');const b=add(buttons,'button','Prüfen'),detail=add(buttons,'button','Details');const label=add(row,'small','Noch nicht geprüft');rows.set(c.index,{label,detail});
   const old=calibrationRuns.get(c.index);if(old)label.textContent='Ist '+old.feedback.total+'/100 · '+(old.withinRange?'im Toleranzband':'außerhalb');detail.hidden=!old;
   detail.onclick=()=>{const f=calibrationRuns.get(c.index);if(f){renderCalibration(c,f);$('pilotCalibrationOutput').scrollIntoView({block:'start',behavior:'smooth'})}};
   b.onclick=()=>run(async()=>{status('Referenzfall wird bewertet …');await checkCase(c);renderCalibration(c,calibrationRuns.get(c.index));status('Referenzprüfung abgeschlossen.')});
  }
  async function checkCase(c){
   const {label,detail}=rows.get(c.index);label.textContent='Wird bewertet …';
   try{const f=await api('calibrate',{index:c.index,packageVersion:catalog.version});if(f.version!==catalog.version)throw Error('Kalibrierung gehört zum falschen Bewertungsstandard.');calibrationRuns.set(c.index,f);label.textContent='Ist '+f.feedback.total+'/100 · '+(f.withinRange?'im Toleranzband':'außerhalb');detail.hidden=false;update();return f}
   catch(e){const old=calibrationRuns.get(c.index);label.textContent='Fehler: '+e.message+(old?' · Vorheriges Ergebnis erhalten':'');throw e}
  }
  stop.onclick=()=>{batchStop=true;stop.disabled=true;status('Abbruch angefordert. Der laufende Fall wird noch abgeschlossen.')};
  all.onclick=()=>run(async()=>{
   if(calibrationRuns.size===catalog.calibration.length){if(!confirm('Alle Referenzfälle erneut bewerten? Es entstehen neue API-Kosten. Exportiere bei Bedarf vorher das aktuelle Protokoll.'))return;calibrationRuns.clear();for(const x of rows.values()){x.label.textContent='Noch nicht geprüft';x.detail.hidden=true}}
   $('pilotCalibrationOutput').replaceChildren();
   batchActive=true;batchStop=false;stop.hidden=false;stop.disabled=false;update();let errors=0,lastStart=0;
   try{for(const c of catalog.calibration){if(batchStop)break;if(calibrationRuns.has(c.index))continue;
    const wait=Math.max(0,12000-(Date.now()-lastStart));if(wait){status('Nächster Referenzfall · API-Limit beachten …');if(!await waitBatch(wait))break}
    status('Bewerte '+c.exerciseId+' · '+c.quality+' ('+(calibrationRuns.size+1)+'/'+catalog.calibration.length+')');lastStart=Date.now();
    try{await checkCase(c)}catch(e){if(e.status===429&&!batchStop){status('API-Limit erreicht. Sammellauf pausiert vor dem nächsten Versuch.');if(!await waitBatch(65000))break;lastStart=Date.now();try{await checkCase(c)}catch(err){errors++;if(err.status===401||err.status===403||err.status===429)break}}else{errors++;if(e.status===401||e.status===403)break}}
   }}finally{batchActive=false;stop.hidden=true;stop.disabled=true;update()}
   status((batchStop?'Sammellauf gestoppt. ':'Sammellauf beendet. ')+calibrationRuns.size+' / '+catalog.calibration.length+' geprüft'+(errors?' · '+errors+' Fehler, offene Fälle können erneut gestartet werden.':'.')+' Protokoll kann exportiert werden.');
  });
  const reset=add(cases,'button','Neue Kalibrierung beginnen');reset.onclick=()=>{if(busy)return;if(calibrationRuns.size&&!confirm('Kalibrierergebnisse aus der Ansicht entfernen? Exportiere sie vorher bei Bedarf. Gespeicherte Testeinsendungen bleiben erhalten.'))return;calibrationRuns.clear();for(const x of rows.values()){x.label.textContent='Noch nicht geprüft';x.detail.hidden=true}$('pilotCalibrationOutput').replaceChildren();update();status('Neue Kalibrierung begonnen.')};
  const exportBtn=add(cases,'button','Kalibrierprotokoll exportieren');exportBtn.onclick=()=>{const blob=new Blob([JSON.stringify({version:catalog.version,results:[...calibrationRuns.entries()].sort((a,b)=>a[0]-b[0]).map(([index,result])=>({index,...result}))},null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='paragraph-kalibrierung-'+catalog.version+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};update()
 }
 async function loadCatalog(version){
  clearTask();$('pilotCases').replaceChildren();$('pilotCalibrationOutput').replaceChildren();$('pilotCalibration').open=false;$('pilotNotice').textContent='';$('pilotStandard').textContent='Didaktik · Admin-Test';status('Didaktikpaket wird geladen …');const previousVersion=catalog?.version;catalog=null;const next=await api('catalog',version?{packageVersion:version}:{});if(!next.version||!Array.isArray(next.versions)||!next.versions.includes(next.version))throw Error('Der Worker liefert noch die alte Programmversion. Prüfe das Cloudflare-Deployment.');if(version&&next.version!==version)throw Error('Der gewählte Bewertungsstandard ist noch nicht verfügbar.');if(previousVersion!==next.version)calibrationRuns.clear();catalog=next;if(!catalog.versions.includes('1.2'))$('pilotNotice').textContent='Didaktik 1.2 noch nicht verfügbar. Prüfe SQL-Import und Worker-Deployment.';$('pilotStandard').textContent='Didaktik '+catalog.version+' · Admin-Test';const versions=$('pilotVersion');versions.replaceChildren();for(const v of catalog.versions){const opt=add(versions,'option',({'1.2':'1.2 · Differenziertes Sprachprofil','1.1':'1.1 · Anspruchsvoller Jahrgangsstandard','1.0':'1.0 · Ursprünglicher Standard'})[v]||v);opt.value=v}versions.value=catalog.version;const select=$('pilotTask');select.replaceChildren();for(const t of catalog.tasks){const o=add(select,'option',t.id+' · '+t.topic+' · '+(t.band==='middle'?'Mittelstufe':'Oberstufe'));o.value=t.id}renderCases();await openTask(select.value);$('pilotBody').scrollTop=0
 }
 $('pilotOpen').onclick=()=>run(async()=>{if(!isAdmin())return;$('pilotDialog').showModal();await loadCatalog()});
 $('pilotVersion').onchange=()=>run(()=>loadCatalog($('pilotVersion').value));
 $('pilotTask').onchange=()=>run(()=>openTask($('pilotTask').value));
 $('pilotCancelEdit').onclick=()=>{pending=null;showResult()};
 $('pilotClose').onclick=()=>$('pilotDialog').close();$('pilotDialog').addEventListener('close',()=>{if(batchActive)batchStop=true});
 $('pilotSubmit').onclick=()=>run(async()=>{if(!slot)return;const answer=$('pilotAnswer').value.trim();if(answer.length<5)throw Error('Bitte schreibe zuerst deinen eigenen Absatz.');const baseSeq=slot.attempts.at(-1)?.seq||0;if(!pending||pending.answer!==answer||pending.baseSeq!==baseSeq)pending={answer,baseSeq,requestId:crypto.randomUUID()};status('Deine Argumentation wird differenziert bewertet …');slot=await api('submit',{slotId:slot.slotId,...pending});pending=null;showResult();$('pilotResult').scrollIntoView({block:'start'});status('Bewertung serverseitig gespeichert.')});
})();
