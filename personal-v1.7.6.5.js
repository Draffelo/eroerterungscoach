(()=>{
 const root=document.getElementById('personalDaily');
 const allowed=()=>account?.role==='student'&&account.username==='lotta'&&!!token;
 const dayFormatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'});
 const today=()=>dayFormatter.format(new Date());
 let result=null,loading=false,sending=false,draft='',editing=false,askedDiagnosis=false,request=null,refreshPending=false,animated=false,observedDay=today(),needsLoad=true,generation=0;
 const add=(p,tag,t='',cls='')=>{const el=document.createElement(tag);el.textContent=t;if(cls)el.className=cls;p.append(el);return el};
 function button(p,t,fn,cls='primary'){const b=add(p,'button',t,cls);b.type='button';b.onclick=fn;return b}
 async function api(path,body={}){const auth=token;if(!allowed())throw Error('Bitte anmelden.');const r=await fetch(url+'/pilot/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});const f=await r.json();if(!r.ok)throw Error(f.error||'Anfrage fehlgeschlagen.');if(auth!==token)throw Error('Sitzung geändert.');return f}
 function header(p,done=false){const row=add(p,'div','','personalHead');const left=add(row,'div');add(left,'div',done?'✓ HEUTE GESCHAFFT':'★ DEIN PERSÖNLICHES EXTRA','personalEyebrow');const h=add(left,'h2','Individuelle Tagesaufgabe');h.id='personalDailyTitle';add(row,'span',done?'✓ 10 Münzen verdient':'+10 Münzen','personalCoins')}
 function render(message=''){
  root.replaceChildren();root.hidden=!allowed();if(root.hidden)return;
  root.dataset.done=String(!!result?.achieved);header(root,!!result?.achieved);
  if(!result?.exercise){add(root,'p',message||(needsLoad?'Ein neuer Tag! Deine neue Aufgabe erscheint, sobald du weiterarbeitest.':loading?'Deine Übung wird vorbereitet …':result?.pending?'Deine Texte werden noch ausgewertet.':'Sobald genügend deiner Texte ausgewertet sind, erhältst du hier eine passende Übung.'),'personalMuted');if(message||needsLoad)button(root,message?'Erneut versuchen':'Neue Tagesaufgabe laden',()=>load(true),'');return}
  const e=result.exercise;
  add(root,'p',e.label+' · ca. '+e.minutes+' Minuten · freiwillig','personalMuted');
  add(root,'p',result.achieved?'Heute abgeschlossen':'Heute bis 24:00 Uhr verfügbar','personalDeadline');
  add(root,'h3',e.title);
  add(root,'p',e.goal,'personalGoal');
  const mat=add(root,'div','','personalMaterial');add(mat,'strong',e.topic);add(mat,'p',e.material);
  add(root,'h4','Dein Auftrag');add(root,'p',e.task,'personalTask');
  if(result.latest){const f=result.latest.feedback;const box=add(root,'div','','personalFeedback');add(box,'strong',(result.achieved?'✓ Geschafft!':'Noch nicht ganz geschafft')+' · '+f.total+'/'+f.max+' Punkte');add(box,'p',f.strength);if(!result.achieved){add(box,'h4','Verbessere noch:');add(box,'p',f.improvement)}const d=add(box,'details');add(d,'summary','Bewertung im Detail');for(const c of f.criteria){add(d,'strong',c.label+' · '+c.points+'/'+c.max);add(d,'p',c.reason);if(c.quote)add(d,'blockquote',c.quote)}const orig=add(box,'details');add(orig,'summary','Meine eingereichte Antwort');add(orig,'p',result.latest.answer)}
  if(result.achieved){add(root,'p','Die 10 Münzen wurden deinem Münzkonto gutgeschrieben.','personalDone');return}
  if(!editing){button(root,result.latest?'Antwort überarbeiten →':'Jetzt lösen →',()=>{editing=true;render();root.querySelector('textarea')?.focus()},'primary personalPrimary')}
  else{const label=add(root,'label','Deine Antwort');label.htmlFor='personalAnswer';const input=add(root,'textarea');input.id='personalAnswer';input.rows=5;input.maxLength=4000;input.value=draft;input.disabled=sending;input.placeholder='Schreibe hier deine Antwort …';input.oninput=()=>{draft=input.value;request=null;submit.disabled=draft.trim().length<5||sending};const submit=button(root,sending?'Antwort wird geprüft …':'Antwort einreichen',()=>send(),'primary personalPrimary');submit.disabled=draft.trim().length<5||sending;}
  if(message)add(root,'p',message,'personalError');
 }

 // Expiration is local UI housekeeping only; no scheduled API request.
 function resetDay(day){
  observedDay=day;generation++;result=null;draft='';editing=false;askedDiagnosis=false;request=null;animated=false;refreshPending=false;needsLoad=true;
  root.classList.remove('personalAttention');render();
 }
 function checkDay(){
  if(!allowed()){root.hidden=true;return false}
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
   if(f.exercise&&!f.achieved&&!animated){animated=true;root.classList.remove('personalAttention');void root.offsetWidth;root.classList.add('personalAttention')}
   if(!f.exercise&&f.pending&&!askedDiagnosis){askedDiagnosis=true;window.dispatchEvent(new Event('coach:adaptive-needs-diagnosis'))}
  }catch(e){loading=false;if(auth===token&&g===generation&&allowed())render(e.message)}
  finally{loading=false;flush()}
 }
 async function send(){
  if(!allowed())return;
  if(checkDay()||needsLoad){active();return}
  if(sending||loading||!result?.exercise||result.achieved||draft.trim().length<5)return;
  sending=true;request=request||crypto.randomUUID();render();const auth=token,g=generation;
  try{
   const f=await api('adaptive-student-submit',{day:result.day,answer:draft.trim(),requestId:request});
   checkDay();
   if(auth!==token||!allowed()||g!==generation)return;
   if(f.day!==observedDay)throw Error('Die Aufgabe ist abgelaufen. Bitte lade die heutige Aufgabe.');
   result=f;request=null;editing=false;draft=f.latest?.answer||draft;sending=false;render();root.scrollIntoView({block:'start',behavior:'smooth'});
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