// School writing: two distinct modes, a saved writing plan and reusable own text blocks.
(()=>{
 const dialog=$('schoolDialog'),body=$('schoolBody'),status=$('schoolStatus'),clock=$('schoolClock');
 const add=(p,tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;p.append(e);return e};
 const button=(p,t,fn,primary=false)=>{const b=add(p,'button',t,primary?'primary':'');b.type='button';b.onclick=fn;return b};
 const card=(p,t)=>{const x=add(p,'section','','schoolCard');if(t)add(x,'h2',t);return x};
 const note=(p,t)=>add(p,'p',t,'schoolHint');
 const rich=(p,t)=>{const e=add(p,'p');if(typeof richTask==='function')richTask(e,t);else e.textContent=t;return e};
 const clean=t=>String(t||'');
 let schoolModule=null,auth=null,owner=null,target=null,list=null,record=null,answer=null,plan=null,photo=null,photoBusy=false,busy=false,dirty=false,saveTimer=null,saving=null,tick=null,gen=0,readonly=false,planShown=true;
 const alive=g=>dialog.open&&g===gen&&auth===token&&owner===account?.id;
 const api=(action,p={})=>accountApi('/pilot/school-'+action,{...p,...(target?{userId:target}:{})},auth,schoolModule);
 const show=t=>{status.textContent=t};
 const modeLabel=m=>m==='free'?'Freie Schulaufgabe':'Schreibwerkstatt';
 const dateLabel=t=>{const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}):''};
 const stateLabel=r=>r.status==='complete'?'Korrigiert':r.status==='grading'?'Korrektur läuft':r.status==='ready'?'Bereit zur Korrektur':r.expired?'Schreibzeit beendet':'Entwurf';
 const timedOut=()=>!!record?.deadline&&Date.now()>=Date.parse(record.deadline);
 function stopClock(){clearInterval(tick);tick=null;clock.textContent=''}
 function startClock(){
  stopClock();if(!record?.deadline||record.status!=='draft')return;
  const refresh=()=>{
   const ms=Math.max(0,Date.parse(record.deadline)-Date.now()),n=Math.ceil(ms/1000);
   clock.textContent=ms?'Restzeit: '+Math.floor(n/60)+':'+String(n%60).padStart(2,'0'):'Schreibzeit beendet';
   if(!ms){clearInterval(tick);tick=null;clearTimeout(saveTimer);if(answer)answer.readOnly=true;if(plan)plan.readOnly=true;if(dirty)show('Schreibzeit beendet. Es zählt die zuletzt gespeicherte Fassung.');else show('Schreibzeit beendet. Du kannst den gespeicherten Text jetzt abgeben.');body.querySelectorAll('[data-insert]').forEach(b=>b.disabled=true)}
  };refresh();if(!timedOut())tick=setInterval(refresh,500);
 }
 function changed(){
  if(!record||record.status!=='draft'||readonly||timedOut())return;
  dirty=true;show('Änderungen noch nicht gespeichert …');clearTimeout(saveTimer);saveTimer=setTimeout(()=>flush(),1200);
 }
 async function flush(){
  clearTimeout(saveTimer);saveTimer=null;
  if(saving){await saving;if(dirty&&!timedOut())return flush();return !dirty}
  if(!dirty||!record||record.status!=='draft'||record.input!=='text'||readonly)return true;
  if(timedOut())return false;
  const g=gen,id=record.id,payload={id,rev:record.rev,answer:answer.value,plan:plan.value};dirty=false;
  saving=(async()=>{try{const f=await api('save',payload);if(!alive(g)||record?.id!==id)return false;record.rev=f.rev;record.answer=payload.answer;record.plan=payload.plan;show(dirty?'Weitere Änderungen noch nicht gespeichert …':'Schreibblatt und Schreibplan gespeichert');return true}catch(e){if(alive(g)&&record?.id===id){dirty=true;show(e.message+' · Änderungen noch nicht gespeichert.')}return false}})();
  const ok=await saving;saving=null;if(ok&&dirty&&!timedOut()){clearTimeout(saveTimer);saveTimer=setTimeout(()=>flush(),800)}return ok&&!dirty;
 }
 async function leave(close=false){
  if(busy||photoBusy)return;
  if((dirty||saving)&&!(await flush())&&!confirm('Nicht gespeicherte Änderungen gehen verloren. Trotzdem verlassen?'))return;
  if(photo&&record?.status==='draft'&&!confirm('Das ausgewählte Foto wurde noch nicht eingereicht. Trotzdem verlassen?'))return;
  gen++;stopClock();clearTimeout(saveTimer);dirty=false;photo=null;record=null;answer=null;plan=null;
  if(close){dialog.close();return}
  await loadList();
 }
 function shell(title){
  body.replaceChildren();const root=add(body,'div','','schoolShell');$('schoolTitle').textContent=title;body.scrollTop=0;return root;
 }
 async function loadList(){
  const g=gen;busy=true;stopClock();show('');const root=shell('Schulaufgaben');note(root,'Wird geladen …');
  try{const f=await api('list');if(!alive(g))return;list=f;readonly=!!f.readOnly;renderList()}catch(e){if(alive(g)){root.replaceChildren();note(root,e.message);button(root,'Erneut versuchen',loadList)}}finally{busy=false}
 }
 function choose(p,label,options,selected){const wrap=add(p,'label',label);const s=add(wrap,'select');for(const o of options){const opt=add(s,'option',o.label);opt.value=String(o.value);opt.selected=String(o.value)===String(selected)}return s}
 function renderList(){
  const root=shell('Schulaufgaben');$('schoolBack').hidden=true;
  const intro=card(root,readonly?'Schulaufgaben des Schülerkontos':'Deine Schulaufgaben');note(intro,'Gymnasium Bayern · Klasse '+list.grade+(list.gradeSource==='default'?' (vorläufig)':'')+' · getrennt vom regulären Fähigkeitsstand');
  if(!readonly){
   const grid=add(root,'div','','schoolChoice');
   for(const mode of ['free','workshop']){
    const p=card(grid,mode==='free'?'📝 Frei schreiben':'🧩 Aus deinen Texten zusammensetzen');
    add(p,'p',(schoolModule==='bericht_by_gym')?(mode==='free'?'Berichte selbständig über ein neues Ereignis. Dein Material und dein Notizbuch liegen bereit.':'Nutze deine bisherigen Notizen und Absätze für einen vollständigen Bericht.'):mode==='free'?'Schreibe eine vollständige Erörterung zu einem neuen Thema. Du erstellst deinen eigenen Schreibplan.':'Nutze deine bisherigen Schreibpläne, Stichpunkte, Argumente und Einleitungen. Füge sie ein, ordne sie neu und überarbeite daraus eine vollständige Erörterung.');
    const topics=mode==='free'?list.freeTopics.map(x=>({value:x.id,label:x.topic})):list.existing.map(x=>({value:x.id,label:x.topic+' · '+x.count+' Textbausteine'+(x.hasPlan?' · Schreibplan':'')}));
    if(!topics.length){note(p,'Du hast noch keine passenden eigenen Texte zu einem Thema gespeichert.');continue}
    const topic=choose(p,'Thema',topics,topics[0].value);
    const input=choose(p,'Schreibweise',[{value:'text',label:'Digitales Schreibblatt (Tastatur oder Apple Pencil-Kritzeln)'},{value:'photo',label:'Auf Papier schreiben und Foto einreichen'}],'text');
    const duration=mode==='free'?choose(p,'Schreibzeit',[{value:45,label:'45 Minuten'},{value:60,label:'60 Minuten'},{value:90,label:'90 Minuten'},{value:120,label:'120 Minuten'},{value:0,label:'Ohne Zeitlimit'}].filter(o=>!(schoolModule==='bericht_by_gym')||o.value<=60),(schoolModule==='bericht_by_gym')?45:90):null;
    const hint=note(p,mode==='free'?'Der Timer beginnt beim Start und läuft auch beim Schließen weiter.':'Ohne Zeitdruck · eigene Textbausteine und Schreibplan bleiben im Schreibblatt erreichbar.');
    input.onchange=()=>{if(duration)duration.parentElement.hidden=input.value==='photo';hint.textContent=input.value==='photo'?'Fotoeinreichung ohne Zeitlimit und ohne digitalen Schreibplan; derzeit ein Foto pro Einsendung.':mode==='free'?'Der Timer beginnt beim Start und läuft auch beim Schließen weiter.':'Ohne Zeitdruck · eigene Textbausteine und Schreibplan bleiben im Schreibblatt erreichbar.'};
    button(p,mode==='free'?'Schulaufgabe beginnen →':'Schreibwerkstatt öffnen →',async()=>{if(busy)return;if(mode==='free'&&input.value==='text'&&Number(duration.value)&&!confirm('Die Schreibzeit beginnt jetzt. Möchtest du starten?'))return;const g=gen;busy=true;show('Schreibblatt wird angelegt …');try{const f=await api('start',{id:crypto.randomUUID(),mode,topicId:topic.value,input:input.value,minutes:duration?Number(duration.value):0});if(alive(g)){record=f.record;photo=null;dirty=false;planShown=true;renderRecord()}}catch(e){if(alive(g))show(e.message)}finally{busy=false}},true);
   }
  }
  const h=card(root,'Bisherige Schulaufgaben');if(!list.items.length)note(h,'Noch keine Schulaufgaben gespeichert.');
  for(const r of list.items){const row=add(h,'div','','schoolHistoryRow'),left=add(row,'div');add(left,'strong',r.task.topic);add(left,'small',modeLabel(r.mode)+' · Klasse '+r.grade+' · '+dateLabel(r.createdAt)+' · '+stateLabel(r)+(Number.isInteger(r.score)?' · '+r.score+' %':''));button(row,r.status==='complete'?'Korrektur ansehen':'Öffnen',()=>openRecord(r.id))}
 }
 async function openRecord(id){if(busy)return;const g=gen;busy=true;show('Schreibblatt wird geladen …');try{const f=await api('open',{id});if(!alive(g))return;record=f.record;readonly=!!f.readOnly;dirty=false;photo=null;planShown=true;renderRecord()}catch(e){if(alive(g))show(e.message)}finally{busy=false}}
 function insertAt(target,text){
  if(!target||target.readOnly||readonly||timedOut())return;
  const start=target.selectionStart??target.value.length,end=target.selectionEnd??start;
  const before=target.value.slice(0,start),after=target.value.slice(end),prefix=before&&!/\s$/.test(before)?'\n\n':'',suffix=after&&!/^\s/.test(after)?'\n\n':'';
  const insert=prefix+text+suffix;
  if(before.length+insert.length+after.length>target.maxLength){show('Der Text ist zu lang. Wähle einen kürzeren Baustein.');return}
  target.setRangeText(insert,start,end,'end');target.focus();target.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function sourceCards(host,pieces){
  if(!pieces?.length)return;
  add(host,'h3','Deine bisherigen Textbausteine');
  note(host,'Zum Einfügen antippen oder mit der Maus ins Schreibblatt ziehen. Deine ursprünglichen Texte bleiben erhalten.');
  for(const x of pieces){
   const d=add(host,'details','','schoolPiece');d.draggable=true;add(d,'summary',x.label+(x.planning?' · Schreibplan / Stichpunkte':''));note(d,x.task);add(d,'p',x.text);
   const actions=add(d,'div','','actions');
   for(const [label,dest] of [[x.planning?'Ins Schreibblatt übernehmen':'Ins Schreibblatt einfügen',answer],['In den Schreibplan',plan]]){const b=button(actions,label,()=>insertAt(dest,x.text));b.dataset.insert='true';b.disabled=!dest||dest.readOnly}
   d.addEventListener('dragstart',e=>{if(readonly||timedOut()||record.status!=='draft'){e.preventDefault();return}e.dataTransfer.setData('application/x-coach-piece',x.id);e.dataTransfer.effectAllowed='copy'});
  }
 }
 function dropTarget(el){el.addEventListener('dragover',e=>{if(el.readOnly||!e.dataTransfer.types.includes('application/x-coach-piece'))return;e.preventDefault();e.dataTransfer.dropEffect='copy';el.classList.add('schoolDrop')});el.addEventListener('dragleave',()=>el.classList.remove('schoolDrop'));el.addEventListener('drop',e=>{el.classList.remove('schoolDrop');const id=e.dataTransfer.getData('application/x-coach-piece'),piece=record.pieces.find(x=>x.id===id);if(!piece)return;e.preventDefault();insertAt(el,piece.text)})}
 async function fileImage(file){
  const u=URL.createObjectURL(file);try{const im=await imageElement(u),scale=Math.min(1,1800/im.width,2400/im.height),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);let v=c.toDataURL('image/jpeg',.85);if(v.length>1900000)v=c.toDataURL('image/jpeg',.65);if(v.length>1900000)throw Error('Das Foto ist zu groß.');return v}finally{URL.revokeObjectURL(u)}
 }
 function renderRecord(){
  const r=record,root=shell(modeLabel(r.mode));$('schoolBack').hidden=false;show('');stopClock();answer=null;plan=null;
  const head=card(root,r.task.topic);note(head,'Klasse '+r.grade+' · '+r.task.form+' · '+(r.minutes?r.minutes+' Minuten':'Ohne Zeitlimit'));
  rich(head,r.task.student_task);for(const m of r.task.materials||[])if(m.text)note(head,m.text);
  if(r.mode==='workshop')note(head,'Erarbeitete Gesamtfassung mit eigenen Vorarbeiten; keine freie Prüfung.');
  if(r.status==='complete'){renderResult(root,r);return}
  const editable=!readonly&&r.status==='draft'&&!timedOut();
  const grid=add(root,'div','','schoolWorkGrid'+(r.input==='photo'?' noPlan':''));
  const work=card(grid,'Dein Schreibblatt');
  if(r.input==='text'){
   const toggle=button(work,planShown?'Schreibplan ausblenden':'📋 Schreibplan anzeigen',()=>{planShown=!planShown;aside.hidden=!planShown;grid.classList.toggle('noPlan',!planShown);toggle.textContent=planShown?'Schreibplan ausblenden':'📋 Schreibplan anzeigen'});toggle.className='schoolPlanToggle';
   answer=add(work,'textarea','','schoolEditor');answer.value=r.answer||'';answer.maxLength=18000;answer.lang='de';answer.spellcheck=false;answer.setAttribute('aria-label',(schoolModule==='bericht_by_gym')?'Dein Bericht':'Deine vollständige Erörterung');answer.placeholder='Schreibe hier deine Einleitung, deinen Hauptteil und deinen Schluss …';answer.readOnly=!editable;
   const count=add(work,'div','','writingCount');writingCounts.text(count,answer.value);answer.oninput=()=>{writingCounts.text(count,answer.value);changed()};dropTarget(answer);
   const aside=card(grid,'📋 Dein Schreibplan');aside.classList.add('schoolPlan');aside.hidden=!planShown;grid.classList.toggle('noPlan',!planShown);
   note(aside,'Notiere deine Gliederung, Stichpunkte, Argumente und Ideen. Der Plan wird getrennt vom eigentlichen Aufsatz gespeichert und nicht mitbewertet.');
   plan=add(aside,'textarea');plan.value=r.plan||'';plan.maxLength=10000;plan.placeholder='Einleitung\nPro / Contra bzw. Gründe\nReihenfolge und Gewichtung\nSchluss';plan.setAttribute('aria-label','Dein Schreibplan');plan.lang='de';plan.readOnly=!editable;plan.oninput=changed;dropTarget(plan);if((schoolModule==='bericht_by_gym'))plan.placeholder="W-Fragen, Ablauf und Notizen";window.coachPlans.mount(aside,plan,(schoolModule==='bericht_by_gym'));
   if(r.mode==='workshop')sourceCards(aside,r.pieces);
  }else{
   note(work,'Schreibe auf Papier und reiche ein gut lesbares Foto ein. Derzeit wird ein Foto pro Schulaufgabe unterstützt.');
   if(r.mode==='workshop'&&r.pieces?.length){const refs=add(work,'details','','schoolPiece');add(refs,'summary','Bisherige eigene Texte ansehen');for(const x of r.pieces){if(x.planning)continue;const d=add(refs,'details');add(d,'summary',x.label);note(d,x.task);add(d,'p',x.text)}}
   const preview=add(work,'img','','schoolPhoto');preview.alt='Foto deines Schreibblatts';preview.hidden=!photo;if(photo)preview.src=photo;
   if(r.imageId&&!photo){const g=gen;api('image',{id:r.id}).then(f=>{if(alive(g)&&preview.isConnected&&f.image){preview.src=f.image;preview.hidden=false}}).catch(e=>{if(alive(g))show(e.message)})}
   if(editable){const file=add(work,'input');file.type='file';file.accept='image/*';file.setAttribute('aria-label','Foto auswählen');file.onchange=async()=>{if(!file.files?.[0]||photoBusy||busy)return;const g=gen;photoBusy=true;show('Foto wird vorbereitet …');try{const v=await fileImage(file.files[0]);if(alive(g)){photo=v;preview.src=v;preview.hidden=false;show('Foto bereit. Es wird beim Einreichen gespeichert.')}}catch(e){if(alive(g))show(e.message)}finally{photoBusy=false}}}
  }
  if(!readonly){const actions=add(work,'div','','actions');
   if(editable&&r.input==='text')button(actions,'Jetzt speichern',async()=>{if(await flush())show('Schreibblatt und Schreibplan gespeichert')});
   if(r.status!=='grading'||Date.now()-Date.parse(r.submittedAt||r.createdAt)>=180000)button(actions,r.status==='ready'||r.status==='grading'?'Korrektur erneut starten':'Schulaufgabe abgeben',submit,true);
   if(r.status==='grading')button(actions,'Status neu laden',()=>openRecord(r.id));
  }
  if(r.status==='ready')note(work,'Deine eingereichte Fassung wurde gespeichert. Die Korrektur kann erneut gestartet werden.');
  if(r.status==='grading')note(work,'Eine Korrektur läuft oder wurde unterbrochen. Aktualisiere den Status; nach drei Minuten kann erneut korrigiert werden.');
  startClock();
 }
 async function submit(){
  if(busy||photoBusy||readonly||!record)return;
  if(record.status==='draft'&&record.input==='text'&&saving){await saving;if(busy||!record)return}
  if(record.status==='draft'&&record.input==='text'&&!timedOut()&&dirty&&!await flush())return;
  if(busy||!record)return;
  if(record.status==='draft'&&record.input==='text'&&timedOut()&&dirty&&!confirm('Die Schreibzeit ist abgelaufen. Nur die zuletzt gespeicherte Fassung wird bewertet. Fortfahren?'))return;
  if(record.status==='draft'&&record.input==='photo'&&!photo){show('Wähle zuerst ein Foto aus.');return}
  if(!confirm('Diese Fassung jetzt zur Korrektur abgeben? Danach kann sie nicht mehr geändert werden.'))return;
  const g=gen,id=record.id;busy=true;clearTimeout(saveTimer);if(answer)answer.readOnly=true;if(plan)plan.readOnly=true;show('Deine Schulaufgabe wird korrigiert …');
  try{const f=await api('submit',{id,rev:record.rev,...(record.input==='photo'&&record.status==='draft'?{image:photo}:{})});if(alive(g)){record=f.record;dirty=false;photo=null;renderRecord();show('Korrektur gespeichert')}}
  catch(e){if(alive(g)){const msg=e.message;try{const f=await api('open',{id});if(alive(g)){record=f.record;dirty=false;renderRecord()}}catch{}show(msg)}}
  finally{busy=false}
 }
 function renderResult(root,r){
  const f=r.feedback;if(!f)return;
  const score=card(root,'Dein Ergebnis');add(score,'div',f.qualityScore+' / 100 Punkte','schoolScore');
  if(Number.isInteger(f.orientationGrade))add(score,'strong','Orientierungsnote: '+f.orientationGrade);
  note(score,'Interne Lernskala, keine amtliche Schulnote: ab 90/80/65/50/30 Punkten die Noten 1/2/3/4/5. Die Schule kann anders bewerten.');
  note(score,r.mode==='free'?'Freie Schulaufgabe · Eigenständigkeit außerhalb der App nicht überprüfbar.':'Erarbeitete Gesamtfassung · keine unabhängige Prüfungsleistung.');
  const sheet=card(root,'Rotstiftkorrektur');if(typeof redpen==='function')redpen({answer:r.answer,feedback:f,imageId:r.imageId||null},sheet,async()=> (await api('image',{id:r.id})).image);
  const review=card(root,'Deine Rückmeldung');add(review,'h3','Das gelingt dir');rich(review,f.strength);add(review,'h3','Das kannst du verbessern');rich(review,f.improve);if(f.question)rich(review,f.question);
  const grades=card(root,'Deine Fähigkeiten in dieser Schulaufgabe');
  for(const x of f.competencyRatings||[]){const d=add(grades,'details','','schoolPiece'),label=window.coachCompetencyUI?.label(x.competency_id)||x.label;add(d,'summary',label+' · '+(x.points===null?'nicht bewertet':x.points+' %'));rich(d,x.reason);if(x.quote)add(d,'blockquote',x.quote);if(x.next_action)rich(d,x.next_action)}
  if(r.input!=='photo'){const d=add(root,'details','','schoolCard');add(d,'summary','Dein Schreibplan');add(d,'p',r.plan||'Kein Schreibplan gespeichert.').style.whiteSpace='pre-wrap'}
  note(root,'Dieses Ergebnis bleibt in der Schulaufgabenhistorie. Es verändert weder die bisherigen Sterne und Münzen noch den regulären Fähigkeitsstand.');
 }
 async function open(userId=null,scope=activeModule){
  if(!account||!token||dialog.open)return;
  if(userId&&!isAdmin())return;
  if(!userId&&!await syncNow()){alert('Bitte zuerst den Lernstand speichern.');return}
  schoolModule=scope;auth=token;owner=account.id;target=userId;gen++;record=null;dirty=false;photo=null;readonly=!!userId;dialog.showModal();await loadList();
 }
 $('schoolOpen').onclick=()=>open();$('schoolClose').onclick=()=>leave(true);$('schoolBack').onclick=()=>leave(false);dialog.addEventListener('cancel',e=>{e.preventDefault();leave(true)});window.coachSchool={open};
 window.addEventListener('beforeunload',e=>{if(dialog.open&&dirty){e.preventDefault();e.returnValue=''}});
 // Planning drawer in the regular typed and native ink writing sheets.
 function planAnchor(d){const topic=lessons[d][1];for(let i=0;i<=d;i++)if(lessons[i][1]===topic)return i+'-0';return d+'-0'}
 function regularPlan(panel,kind){
  const d=day,p=part,k=planAnchor(d),topic=lessons[d][1],who=account?.id;
  panel.replaceChildren();add(panel,'strong','Schreibplan · '+topic);
  const t=add(panel,'textarea');t.maxLength=10000;t.value=data[k]?.planNotes||'';t.placeholder='Gliederung, Stichpunkte und eigene Ideen …';t.lang='de';t.setAttribute('aria-label','Schreibplan zum Thema');
  t.oninput=()=>{if(account?.id!==who||day!==d||part!==p)return;entry(k).planNotes=t.value;save()};
  window.coachPlans.mount(panel,t,isReport());note(panel,'Deine Notizen werden zum Thema im Nutzerkonto gespeichert.');
  for(let i=0;i<=d;i++){if(lessons[i][1]!==topic)continue;for(let j=0;j<3;j++){if(i===d&&j>=p)break;const e=data[i+'-'+j],a=e?.attempts?.at(-1),v=a?.answer||e?.answer;if(!v?.trim())continue;const item=add(panel,'details');add(item,'summary','Tag '+(i+1)+' · Aufgabe '+(j+1)+(planning[i][j]?' · Schreibplan / Stichpunkte':''));note(item,guideFor(i,j)[0]);add(item,'p',v);button(item,'In meine Notizen übernehmen',()=>{if(t.value.length+v.length+2>t.maxLength)return;t.value+=(t.value?'\n\n':'')+v;t.dispatchEvent(new Event('input'))})}}
 }
 for(const kind of ['work','ink']){
  const b=$(kind+'PlanToggle'),panel=$(kind+'PlanPanel'),host=$(kind+'Dialog');
  b.onclick=()=>{if(activeMode==='photo'&&!(kind==='work'&&workView==='revision')||!account)return;const open=panel.hidden;if(open)regularPlan(panel,kind);panel.hidden=!open;b.setAttribute('aria-expanded',String(open));if(kind==='work')layoutWork(true);else applyInkZoom(true)};
  const reset=()=>{panel.hidden=true;panel.replaceChildren();b.hidden=activeMode==='photo';b.setAttribute('aria-expanded','false')};
  host.addEventListener('close',reset);
  const observer=new MutationObserver(()=>{if(host.open){b.hidden=kind==='work'?!['edit','revision'].includes(workView)||activeMode==='photo'&&workView!=='revision':activeMode==='photo';if(b.hidden){panel.hidden=true;b.setAttribute('aria-expanded','false')}}else reset()});observer.observe(host,{attributes:true,attributeFilter:['open']});
 }
})();
