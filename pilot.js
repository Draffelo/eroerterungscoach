// Separate admin pilot; reuses existing session, styling and Worker.
(()=>{
 const $=id=>document.getElementById(id);
 const add=(parent,tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;parent.append(e);return e};
 let slot=null,catalog=null,busy=false,pending=null;const calibrationRuns=new Map();
 const status=t=>$('pilotStatus').textContent=t;
 async function api(path,p={}){
  if(!isAdmin()||!token)throw Error('Bitte als Administrator anmelden.');
  const res=await fetch(url+'/pilot/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(p),signal:AbortSignal.timeout(145000)});
  const f=await res.json();if(!res.ok)throw Error(f.error||'Anfrage fehlgeschlagen.');return f;
 }
 function setBusy(v){busy=v;$('pilotTask').disabled=v;$('pilotSubmit').disabled=v;$('pilotCancelEdit').disabled=v;$('pilotAnswer').readOnly=v;$('pilotCases').querySelectorAll('button').forEach(b=>b.disabled=v)}
 async function run(fn){if(busy)return;setBusy(true);try{await fn()}catch(e){status(e.message)}finally{setBusy(false)}}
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
  const hero=add(parent,'div','','resultHero');add(hero,'small',calibration?'Kalibrierung':'Versuch '+a.seq,'resultKicker');add(hero,'h2',f.total+' / 100 Punkte');add(hero,'p',f.total>=90?'★ Sternniveau erreicht':'☆ Sternniveau noch nicht erreicht');if(!calibration)add(hero,'small',a.assisted?'Unterstützte Überarbeitung':a.seq===1?'Erstfassung · keine erfasste Expertenhilfe':'Überarbeitung ohne zuvor abgerufene Expertenfassung');if(a.model)add(hero,'small','Modell: '+a.model);
  const c=card(parent,'Inhaltliche Rückmeldung','Konkrete Stärken und priorisierte Verbesserungen');
  if(f.strengths.length){add(c,'h4','Das gelingt dir');for(const x of f.strengths){const n=add(c,'div','','resultNote positiveNote');add(n,'p',x.text);if(x.quote!==null)quote(n,x.quote)}}
  if(f.improvements.length){add(c,'h4','Das kannst du verbessern');for(const x of f.improvements.slice().sort((a,b)=>a.priority-b.priority)){const n=add(c,'div','','resultNote improveNote');add(n,'strong',labels[x.criterion]||x.criterion);quote(n,x.quote);add(n,'p',x.diagnosis);add(n,'small',x.why)}}else add(c,'p','Keine wesentliche Schwäche festgestellt. Bei guten Texten sind freiwillige Alternativen oder Transfer möglich.');
  if(f.next_step){add(c,'h4','Dein nächster Schritt');add(c,'p',f.next_step)}
  if(f.revision_task){const n=add(c,'div','','resultNote questionNote');add(n,'h4','Gezielter Überarbeitungsauftrag');add(n,'p',f.revision_task.instruction);const ul=add(n,'ul');for(const v of f.revision_task.success_criteria)add(ul,'li',v)}
  if(f.revision_comparison){const n=card(parent,'Deine Entwicklung','Vergleich mit der ersten und vorherigen Fassung');for(const v of f.revision_comparison.changes)add(n,'p',v);if(f.revision_comparison.remaining)add(n,'p',f.revision_comparison.remaining)}
  const score=card(parent,'Bewertung','Aufgabenspezifisches Raster · 100 Punkte');
  for(const x of f.criteria){const d=add(score,'details','','resultScoreRow');const s=add(d,'summary');add(s,'span',labels[x.id]||x.id);const track=add(s,'span','','resultScoreTrack');const bar=add(track,'span','','full');bar.style.width=(100*x.points/x.max)+'%';add(s,'strong',x.points+'/'+x.max);add(s,'span','','resultChevron');quote(d,x.quote);add(d,'p',x.reason)}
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
 async function openTask(id){status('Aufgabe wird geladen …');const f=await api('open',{exerciseId:id});slot=f;pending=null;const task=f.task;const box=$('pilotAssignment');box.replaceChildren();add(box,'small',(task.band==='middle'?'Mittelstufe · Klasse 8–10':'Oberstufe · Klasse 11–13')+' · Schwierigkeit '+task.difficulty+'/5 · ca. '+task.estimated_minutes+' Min.');add(box,'h3',task.topic);add(box,'p',task.task);showResult();status('')}
 $('pilotOpen').onclick=()=>run(async()=>{if(!isAdmin())return;$('pilotDialog').showModal();status('Didaktikpaket wird geladen …');catalog=await api('catalog');const select=$('pilotTask');select.replaceChildren();for(const t of catalog.tasks){const o=add(select,'option',t.id+' · '+t.topic+' · '+(t.band==='middle'?'Mittelstufe':'Oberstufe'));o.value=t.id}const cases=$('pilotCases');cases.replaceChildren();$('pilotCalibrationOutput').replaceChildren();for(const c of catalog.calibration){const row=add(cases,'div','','pilotCase');add(row,'span',c.exerciseId+' · '+c.quality+' · Soll '+c.expected+' ('+c.range.join('–')+')');const b=add(row,'button','Prüfen');const label=add(row,'small',calibrationRuns.has(c.index)?'Ist '+calibrationRuns.get(c.index).feedback.total+'/100':'Noch nicht geprüft');b.onclick=()=>run(async()=>{status('Referenzfall wird bewertet …');const f=await api('calibrate',{index:c.index});calibrationRuns.set(c.index,f);label.textContent='Ist '+f.feedback.total+'/100 · '+(f.withinRange?'im Toleranzband':'außerhalb');const out=$('pilotCalibrationOutput');out.replaceChildren();add(out,'h3',c.exerciseId+' · '+c.quality);add(out,'p',(f.withinRange?'✓ Im Toleranzband':'Außerhalb des Toleranzbands')+' · Soll '+f.expected+', Ist '+f.feedback.total,'pilotStar');add(out,'blockquote',f.answer,'pilotQuote');const t=catalog.tasks.find(t=>t.id===c.exerciseId);renderAttempt(out,{feedback:f.feedback,model:f.model,answer:f.answer},t,{calibration:true});const dif=card(out,'Vergleich je Kriterium','Redaktioneller Sollwert / KI-Istwert');for(const x of f.feedback.criteria)add(dif,'p',x.id+': '+f.expectedCriteria[x.id]+' / '+x.points+' (max. '+x.max+')');status('Referenzprüfung abgeschlossen. '+calibrationRuns.size+' von '+catalog.calibration.length+' Fällen geprüft. Qualitative Diagnose zusätzlich lesen.')})}const exportBtn=add(cases,'button','Kalibrierprotokoll exportieren');exportBtn.onclick=()=>{const blob=new Blob([JSON.stringify({version:'1.0',results:[...calibrationRuns.entries()].map(([index,result])=>({index,...result}))},null,2)],{type:'application/json'});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='paragraph-kalibrierung.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};await openTask(select.value)});
 $('pilotTask').onchange=()=>run(()=>openTask($('pilotTask').value));
 $('pilotCancelEdit').onclick=()=>{pending=null;showResult()};
 $('pilotClose').onclick=()=>$('pilotDialog').close();
 $('pilotSubmit').onclick=()=>run(async()=>{if(!slot)return;const answer=$('pilotAnswer').value.trim();if(answer.length<5)throw Error('Bitte schreibe zuerst deinen eigenen Absatz.');const baseSeq=slot.attempts.at(-1)?.seq||0;if(!pending||pending.answer!==answer||pending.baseSeq!==baseSeq)pending={answer,baseSeq,requestId:crypto.randomUUID()};status('Deine Argumentation wird differenziert bewertet …');slot=await api('submit',{slotId:slot.slotId,...pending});pending=null;showResult();$('pilotResult').scrollIntoView({block:'start'});status('Bewertung serverseitig gespeichert.')});
})();
