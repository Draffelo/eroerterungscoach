(()=>{
 const root=document.getElementById('personalDaily'),dialog=document.getElementById('personalDialog'),body=document.getElementById('personalBody');
 const allowed=()=>account?.role==='student'&&account.username==='lotta'&&!!token;
 const dayFormatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'});
 const today=()=>dayFormatter.format(new Date());
 let result=null,loading=false,sending=false,helping=false,helpMessages=[],draft='',editing=false,askedDiagnosis=false,request=null,refreshPending=false,animated=false,observedDay=today(),needsLoad=true,generation=0,mode='text',photo=null,inkDraft=null,opened=false,photoBusy=false,editorSession=0;
 const add=(p,tag,t='',cls='')=>{const el=document.createElement(tag);el.textContent=t;if(cls)el.className=cls;p.append(el);return el};
 function button(p,t,fn,cls='primary'){const b=add(p,'button',t,cls);b.type='button';b.onclick=fn;return b}
 async function api(path,body={}){const auth=token;if(!allowed())throw Error('Bitte anmelden.');const r=await fetch(url+'/pilot/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},body:JSON.stringify(body),signal:AbortSignal.timeout(155000)});const f=await r.json();if(!r.ok)throw Error(f.error||'Anfrage fehlgeschlagen.');if(auth!==token)throw Error('Sitzung geändert.');return f}

 function seenKey(){return 'coach-personal-seen:'+account.id+':'+observedDay}
 function seen(){try{return opened||localStorage.getItem(seenKey())==='1'}catch{return opened}}
 function remember(){opened=true;try{localStorage.setItem(seenKey(),'1')}catch{}}
 function render(message=''){
  root.replaceChildren();root.hidden=!allowed()||!result?.exercise;
  if(root.hidden){root.classList.remove('personalAttention');return}
  const e=result.exercise,isNew=!result.achieved&&!result.latest&&!seen();
  root.dataset.done=String(!!result.achieved);
  const card=button(root,'',()=>open(),'personalCard');card.setAttribute('aria-label',result.achieved?'Abgeschlossene Tagesaufgabe ansehen':isNew?'Neue persönliche Tagesaufgabe öffnen':'Persönliche Tagesaufgabe öffnen');
  const row=add(card,'span','','personalHead'),left=add(row,'span','','personalCardText');
  add(left,'span',result.achieved?'✓ HEUTE GESCHAFFT':isNew?'★ NEU FÜR DICH':'HEUTE NOCH OFFEN','personalEyebrow');
  const title=add(left,'span',isNew?'Neue persönliche Tagesaufgabe':'Individuelle Tagesaufgabe','personalCardTitle');title.id='personalDailyTitle';
  add(row,'span',result.achieved?'✓ 10 Münzen verdient':'+10 Münzen','personalCoins');
  add(card,'span',e.label+' · ca. '+e.minutes+' Min. · '+(result.latest?Math.round(100*result.latest.feedback.total/result.latest.feedback.max)+' % · ':'')+(result.achieved?'Ergebnis ansehen':result.latest?'Überarbeiten':'Jetzt lösen')+' →','personalCardMeta');
  root.classList.toggle('personalAttention',isNew);
  if(dialog.open)renderEditor(message);
 }
 function open(){
  if(!allowed()||checkDay()||!result?.exercise){active();return}
  remember();const nextMode=['text','photo','ink'].includes(inputMode)?inputMode:'text';if(mode!==nextMode)request=null;mode=nextMode;editing=!result.latest;
  if(!dialog.open)dialog.showModal();render();body.scrollTop=0;
 }
 function close(){for(const n of body.querySelectorAll('.writingCount'))writingCounts.dispose(n);editorSession++;if(dialog.open)dialog.close()}
 document.getElementById('personalClose').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 function renderEditor(message=''){
  for(const n of body.querySelectorAll('.writingCount'))writingCounts.dispose(n);const session=++editorSession;body.replaceChildren();
  if(!allowed()||!result?.exercise){close();return}
  const e=result.exercise;
  const task=add(body,'section','','personalPanel');add(task,'small',e.label+' · '+(e.stage?e.stage+' · ':'')+'ca. '+e.minutes+' Minuten · bis 24:00 Uhr','personalMuted');
  add(task,'h2',e.title);const goal=add(task,'p',e.goal,'personalGoal');if(typeof richTask==='function')richTask(goal,e.goal);
  const mat=add(task,'div','','personalMaterial');add(mat,'strong',e.topic);add(mat,'p',e.material);add(task,'h3','Dein Auftrag');const instruction=add(task,'p',e.task,'personalTask');if(typeof richTask==='function')richTask(instruction,e.task);
  if(result.latest&&!editing){
   const f=result.latest.feedback,box=add(body,'section','','personalPanel personalFeedback');body.insertBefore(box,task);if(f.language&&typeof redpen==='function'){const sheet=add(body,'section','','personalPanel');body.insertBefore(sheet,box);redpen({answer:result.latest.answer,feedback:f,imageId:f.imageId||null},sheet)}box.dataset.result=result.achieved?'passed':'retry';add(box,'h2',result.achieved?'✓ Geschafft!':'Noch nicht ganz geschafft');add(box,'strong',f.total+' / '+f.max+' Punkte · '+Math.round(100*f.total/f.max)+' %','personalResultScore');const bar=add(box,'div','','personalResultTrack'),fill=add(bar,'div','','personalResultFill');fill.style.width=Math.round(100*f.total/f.max)+'%';add(box,'h3','Das gelingt dir');const strength=add(box,'p',f.strength);if(typeof richTask==='function')richTask(strength,f.strength);
   if(!result.achieved){add(box,'h3','Verbessere noch:');const improve=add(box,'p',f.improvement);if(typeof richTask==='function')richTask(improve,f.improvement);button(box,'Antwort überarbeiten →',()=>{if(mode!==inputMode)request=null;mode=inputMode;editing=true;renderEditor()},'primary personalPrimary')}
   else add(box,'p','10 Münzen verdient.','personalDone');
   if(f.next_step){add(box,'h3','Dein nächster Schritt');const step=add(box,'p',f.next_step);if(typeof richTask==='function')richTask(step,f.next_step)}
   const d=add(box,'details');add(d,'summary','Bewertung im Detail');for(const c of f.criteria){add(d,'strong',c.label+' · '+c.points+'/'+c.max);const meter=add(d,'div','','personalResultTrack'),part=add(meter,'div','','personalResultFill');part.style.width=(100*c.points/c.max)+'%';part.dataset.tone=c.max>0&&c.points/c.max>=.75?'good':'focus';add(d,'p',c.reason);if(c.quote)add(d,'blockquote',c.quote)}
   const orig=add(box,'details');add(orig,'summary','Meine eingereichte Antwort');add(orig,'p',result.latest.answer);
   if(result.achieved&&e.planVersion==='2.0.0'){const tip=add(box,'details','','expertTip');add(tip,'summary','💡 Expertentipp');const content=add(tip,'div','','expertBody');let busyTip=false;tip.addEventListener('toggle',async()=>{if(!tip.open||busyTip)return;busyTip=true;try{if(!validExpertTip(f.expertTip)){content.textContent='Dein Lernhinweis wird erstellt …';const response=await accountApi('/expert',{adaptiveDay:result.day});if(session!==editorSession||!content.isConnected)return;if(!validExpertTip(response.expertTip))throw Error('Expertentipp konnte nicht geladen werden.');f.expertTip=response.expertTip}expertContent({feedback:f},content)}catch(err){if(content.isConnected)content.textContent=err.message}finally{busyTip=false}})}
   if(f.imageId){const info=add(orig,'p','Originalbild wird geladen …');const auth=token;imageGet(f.imageId).then(v=>{if(auth!==token||session!==editorSession||!orig.isConnected)return;info.textContent=v?'Originalbild':'Originalbild nicht verfügbar';if(v){const img=add(orig,'img','','personalPreview');img.src=v;img.alt='Eingereichte Handschrift'}})}
   return;
  }
  const p=add(body,'section','','personalPanel');add(p,'h3',mode==='photo'?'Handschrift auf Papier':mode==='ink'?'Digitales Schreibblatt':'Deine Antwort');
  const errors=add(p,'p',message,'personalError');errors.setAttribute('role','status');
  if(e.planVersion==='2.0.0'){
   if(e.stage==='Transfer')add(task,'small','Probiere es diesmal ohne Denkhilfe. So kannst du zeigen, was du schon selbst kannst.','personalMuted');
   else{
    const panel=add(task,'details','','personalPanel');add(panel,'summary','Ich brauche einen Denkanstoß');
    const helpText=add(panel,'div');for(const m of helpMessages){const line=add(helpText,'p',m.text);if(m.role==='assistant'&&typeof richTask==='function')richTask(line,m.text)}
    const q=add(panel,'input');q.type='text';q.maxLength=600;q.placeholder='Wo kommst du gerade nicht weiter?';q.setAttribute('aria-label','Deine Frage zur Aufgabe');
    const ask=button(panel,'Denkanstoß holen',async()=>{if(helping||sending||!allowed()||!result?.exercise)return;const question=q.value.trim()||'Wie kann ich anfangen?';const auth=token,g=generation,d=result.day;helping=true;ask.disabled=true;hintStatus.textContent='Deine Denkhilfe wird gesucht …';
     try{const response=await accountApi('/help',{adaptiveDay:d,answer:mode==='text'?draft:'',question,history:helpMessages.slice(-6)});if(auth!==token||g!==generation||!allowed())return;helpMessages.push({role:'user',text:question},{role:'assistant',text:response.hint});if(session===editorSession&&panel.isConnected){add(helpText,'p',question);const line=add(helpText,'p',response.hint);if(typeof richTask==='function')richTask(line,response.hint);q.value='';hintStatus.textContent=''}}
     catch(err){if(session===editorSession&&panel.isConnected)hintStatus.textContent=err.message}finally{helping=false;if(panel.isConnected)ask.disabled=false}
    },'');ask.disabled=helping||sending;const hintStatus=add(panel,'small','','personalMuted');hintStatus.setAttribute('role','status');
   }
  }
  if(mode==='text'){
   const label=add(p,'label','Deine Antwort');label.htmlFor='personalAnswer';const input=add(p,'textarea');input.id='personalAnswer';input.rows=8;input.maxLength=4000;input.value=draft;input.disabled=sending;input.placeholder='Schreibe hier deine Antwort …';const counter=add(p,'div','','writingCount');writingCounts.text(counter,draft);
   const submit=button(p,sending?'Antwort wird geprüft …':'Antwort einreichen',()=>send(),'primary personalPrimary');submit.disabled=draft.trim().length<5||sending;
   input.oninput=()=>{draft=input.value;writingCounts.text(counter,draft);request=null;submit.disabled=draft.trim().length<5||sending};
  }else if(mode==='photo'){
   const choices=add(p,'div','','personalTools'),preview=add(p,'img','','personalPreview');preview.alt='Vorschau deiner handschriftlichen Antwort';const counter=add(p,'div','','writingCount');let countedPhoto=undefined;
   const actions=add(p,'div','','personalTools'),remove=button(actions,'Foto löschen',()=>{photo=null;request=null;update()},'personalDelete'),submit=button(actions,sending?'Foto wird geprüft …':'Foto einreichen',()=>send(),'primary');
   const files=[];
   function update(){if(countedPhoto!==photo){countedPhoto=photo;writingCounts.setImage(counter,'photo',()=>photo,{empty:!photo,visible:()=>dialog.open&&mode==='photo'&&!sending&&session===editorSession})}preview.hidden=!photo;if(photo)preview.src=photo;else preview.removeAttribute('src');remove.hidden=!photo;remove.disabled=sending||photoBusy;submit.disabled=!photo||sending||photoBusy;for(const f of files)f.disabled=sending||photoBusy}
   for(const [label,camera] of [['Foto aufnehmen',true],['Bild auswählen',false]]){const l=add(choices,'label',label,'filebutton');const f=add(l,'input');f.type='file';f.accept='image/*';if(camera)f.setAttribute('capture','environment');files.push(f);f.onchange=async()=>{const file=f.files?.[0];f.value='';if(!file||sending||photoBusy)return;photoBusy=true;update();const g=generation,auth=token;let object;try{object=URL.createObjectURL(file);const im=await imageElement(object);if(g!==generation||auth!==token)return;const scale=Math.min(1,1800/im.width,2400/im.height),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);let v=c.toDataURL('image/jpeg',.85);if(v.length>1900000)v=c.toDataURL('image/jpeg',.65);if(v.length>1900000)throw Error('Das Bild ist zu groß. Bitte ein kleineres Foto auswählen.');photo=v;request=null;errors.textContent=''}catch(e){if(g===generation&&auth===token)errors.textContent=e.message}finally{if(object)URL.revokeObjectURL(object);if(g===generation&&auth===token){photoBusy=false;if(session===editorSession)update();else if(dialog.open)renderEditor()}}}}
   update();
  }else{
   const tools=add(p,'div','','personalTools'),viewport=add(p,'div','','personalInkViewport'),canvas=add(viewport,'canvas','','personalInk');canvas.width=A4_W;canvas.height=A4_H;canvas.style.backgroundImage='url("'+paperTemplate.toDataURL('image/png')+'")';const c=canvas.getContext('2d');if(inkDraft)c.putImageData(inkDraft,0,0);
   let pointer=null,last=null,eraser=false,zoom=1,history=[],touch=null;
   const has=()=>{const pixels=c.getImageData(0,0,A4_W,A4_H).data;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>20)return true;return false};
   const snapshot=()=>{inkDraft=c.getImageData(0,0,A4_W,A4_H);request=null;submit.disabled=sending||!has();refreshCount()};
   const saveUndo=()=>{history.push(c.getImageData(0,0,A4_W,A4_H));if(history.length>6)history.shift()};
   const layout=()=>{canvas.style.width=Math.max(100,Math.floor(Math.min(850,viewport.clientWidth-16)*zoom))+'px'};
   button(tools,'−',()=>{zoom=Math.max(.5,zoom/1.25);layout()},'');button(tools,'+',()=>{zoom=Math.min(4,zoom*1.25);layout()},'');button(tools,'Einpassen',()=>{zoom=1;layout()},'');
   button(tools,'Rückgängig',()=>{if(!sending&&history.length){c.putImageData(history.pop(),0,0);snapshot()}},'');
   const erase=button(tools,'Radierer',()=>{eraser=!eraser;erase.setAttribute('aria-pressed',String(eraser))},'');erase.setAttribute('aria-pressed','false');
   button(tools,'Leeren',()=>{if(!sending&&confirm('Schreibblatt wirklich leeren?')){saveUndo();c.clearRect(0,0,A4_W,A4_H);snapshot()}},'');
   const counter=add(p,'div','','writingCount');
   const jpeg=()=>{const out=document.createElement('canvas');out.width=A4_W;out.height=A4_H;const g=out.getContext('2d');g.drawImage(paperTemplate,0,0);g.drawImage(canvas,0,0);return out.toDataURL('image/jpeg',.88)};
   const refreshCount=()=>writingCounts.setImage(counter,'ink',jpeg,{empty:!has(),delay:12000,visible:()=>dialog.open&&mode==='ink'&&!sending&&session===editorSession});
   const submit=button(p,sending?'Schreibblatt wird geprüft …':'Antwort einreichen',()=>send(jpeg()),'primary personalPrimary');submit.disabled=sending||!has();refreshCount();
   const pt=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*A4_W/r.width,y:(e.clientY-r.top)*A4_H/r.height}};
   const stroke=(a,b)=>{c.save();c.globalCompositeOperation=eraser?'destination-out':'source-over';c.strokeStyle='#203348';c.lineWidth=eraser?23:3;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x+.01,b.y+.01);c.stroke();c.restore()};
   canvas.addEventListener('pointerdown',e=>{if(sending||pointer!==null)return;e.preventDefault();if(e.pointerType==='touch'){if(!touch){touch={id:e.pointerId,x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};canvas.setPointerCapture(e.pointerId)}return}touch=null;pointer=e.pointerId;canvas.setPointerCapture(pointer);saveUndo();last=pt(e);stroke(last,last)});
   canvas.addEventListener('pointermove',e=>{if(touch?.id===e.pointerId){e.preventDefault();viewport.scrollLeft=touch.left+touch.x-e.clientX;viewport.scrollTop=touch.top+touch.y-e.clientY;return}if(e.pointerId!==pointer)return;e.preventDefault();for(const ev of e.getCoalescedEvents?.()||[e]){const next=pt(ev);stroke(last,next);last=next}});
   for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(touch?.id===e.pointerId)touch=null;if(e.pointerId===pointer){pointer=null;snapshot()}});
   requestAnimationFrame(layout);
  }
 }
 // Expiration is local UI housekeeping only; no scheduled API request.
 function resetDay(day){
  observedDay=day;generation++;close();result=null;helpMessages=[];draft='';photo=null;inkDraft=null;photoBusy=false;opened=false;editing=false;askedDiagnosis=false;request=null;animated=false;refreshPending=false;needsLoad=true;
  root.classList.remove('personalAttention');render();
 }
 function checkDay(){
  if(!allowed()){root.hidden=true;close();return false}
  const day=today();if(day===observedDay)return false;
  resetDay(day);return true;
 }
 function active(){
  if(!allowed()||document.visibilityState!=='visible')return;
  checkDay();if(needsLoad)load(true);
 }
 function flush(){
  if(!refreshPending)return;refreshPending=false;
  if(allowed()&&document.visibilityState==='visible'&&(needsLoad||!result?.exercise))load(true);
 }
 async function load(force=false){
  if(!allowed()||document.visibilityState!=='visible')return;
  checkDay();
  if(loading||sending){if(force)refreshPending=true;return}
  if(result?.exercise&&!force)return;
  needsLoad=false;loading=true;if(!result?.exercise)render();
  const auth=token,g=generation;
  try{
   const f=await api('adaptive-student-today');
   checkDay();
   if(auth!==token||!allowed()||g!==generation)return;
   if(f.day!==observedDay)throw Error('Das Datum der Aufgabe stimmt nicht mit dem aktuellen Kalendertag überein. Bitte prüfe Datum und Uhrzeit deines Geräts.');
   result=f;if(!draft&&f.latest)draft=f.latest.answer;
   loading=false;render();
   
   if(!f.exercise&&f.planVersion!=='2.0.0'&&f.pending&&!askedDiagnosis){askedDiagnosis=true;window.dispatchEvent(new Event('coach:adaptive-needs-diagnosis'))}
  }catch(e){loading=false;if(auth===token&&g===generation&&allowed()){render(e.message);console.warn('Persönliche Tagesaufgabe:',e.message)}}
  finally{loading=false;flush()}
 }
 async function send(inkJpeg=null){
  if(!allowed())return;
  if(checkDay()||needsLoad){active();return}
  const image=mode==='photo'?photo:mode==='ink'?inkJpeg:null;if(helping){const notice=body.querySelector('.personalError');if(notice)notice.textContent='Bitte warte, bis deine Denkhilfe angezeigt wird.';return}if(sending||loading||photoBusy||!result?.exercise||result.achieved||(mode==='text'?draft.trim().length<5:!image))return;
  sending=true;request=request||crypto.randomUUID();render();const auth=token,g=generation;
  try{
   const f=await api('adaptive-student-submit',{day:result.day,mode,answer:mode==='text'?draft.trim():'',requestId:request,...(image?{image}:{})});
   checkDay();
   if(auth!==token||!allowed()||g!==generation)return;
   if(f.day!==observedDay)throw Error('Die Aufgabe ist abgelaufen. Bitte lade die heutige Aufgabe.');
   result=f;request=null;editing=false;draft=mode==='text'?(f.latest?.answer||draft):draft;sending=false;render();if(dialog.open)body.scrollTop=0;
  }catch(e){sending=false;if(auth===token&&g===generation&&allowed()){if(checkDay())active();else render(e.message)}}
  finally{sending=false;flush()}
 }
 window.addEventListener('coach:account-ready',()=>{resetDay(today());if(allowed())active();else root.hidden=true});
 window.addEventListener('coach:diagnosis-saved',()=>{if(!allowed())return;checkDay();if(!needsLoad&&!result?.exercise&&document.visibilityState==='visible')load(true)});
 // Returning from sleep, a background tab or the back-forward cache counts as active use.
 document.addEventListener('visibilitychange',()=>{checkDay();active()});
 window.addEventListener('focus',active);
 window.addEventListener('pageshow',active);
 document.addEventListener('pointerdown',active,{capture:true,passive:true});
 document.addEventListener('keydown',active,{capture:true,passive:true});
 // Even when the page remains open, yesterday's content disappears at midnight.
 // Background-tab throttling is covered by the activity and visibility checks above.
 setInterval(checkDay,1000);
})();