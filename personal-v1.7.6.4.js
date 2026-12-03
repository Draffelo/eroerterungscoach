(()=>{
 const root=document.getElementById('personalDaily');
 const allowed=()=>account?.role==='student'&&account.username==='lotta'&&!!token;
 let result=null,loading=false,sending=false,draft='',editing=false,askedDiagnosis=false,request=null,refreshPending=false,animated=false;
 const add=(p,tag,t='',cls='')=>{const el=document.createElement(tag);el.textContent=t;if(cls)el.className=cls;p.append(el);return el};
 function button(p,t,fn,cls='primary'){const b=add(p,'button',t,cls);b.type='button';b.onclick=fn;return b}
 async function api(path,body={}){const auth=token;if(!allowed())throw Error('Bitte anmelden.');const r=await fetch(url+'/pilot/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});const f=await r.json();if(!r.ok)throw Error(f.error||'Anfrage fehlgeschlagen.');if(auth!==token)throw Error('Sitzung geändert.');return f}
 function header(p,done=false){const row=add(p,'div','','personalHead');const left=add(row,'div');add(left,'div',done?'✓ HEUTE GESCHAFFT':'★ DEIN PERSÖNLICHES EXTRA','personalEyebrow');const h=add(left,'h2','Individuelle Tagesaufgabe');h.id='personalDailyTitle';add(row,'span',done?'✓ 10 Münzen verdient':'+10 Münzen','personalCoins')}
 function render(message=''){
  root.replaceChildren();root.hidden=!allowed();if(root.hidden)return;
  root.dataset.done=String(!!result?.achieved);header(root,!!result?.achieved);
  if(!result?.exercise){add(root,'p',message||(loading?'Deine Übung wird vorbereitet …':result?.pending?'Deine Texte werden noch ausgewertet.': 'Sobald genügend deiner Texte ausgewertet sind, erhältst du hier eine passende Übung.'),'personalMuted');if(!loading&&message)button(root,'Erneut versuchen',()=>load(true),'');return}
  const e=result.exercise;
  add(root,'p',e.label+' · ca. '+e.minutes+' Minuten · freiwillig','personalMuted');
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
 async function load(force=false){
  if(!allowed()||sending)return;
  if(loading){if(force)refreshPending=true;return}
  if(result?.exercise&&!force)return;
  loading=true;if(!result?.exercise)render();const auth=token;
  try{const f=await api('adaptive-student-today');if(auth!==token||!allowed())return;const changed=result?.day!==f.day;result=f;if(changed){draft=f.latest?.answer||'';editing=false;request=null;animated=false}else if(!draft&&f.latest)draft=f.latest.answer;
   render();
   if(f.exercise&&!f.achieved&&!animated){animated=true;root.classList.remove('personalAttention');void root.offsetWidth;root.classList.add('personalAttention')}
   if(!f.exercise&&f.pending&&!askedDiagnosis){askedDiagnosis=true;window.dispatchEvent(new Event('coach:adaptive-needs-diagnosis'))}
  }catch(e){loading=false;if(auth===token)render(e.message)}finally{loading=false;if(!result?.exercise&&!root.hidden&&!root.querySelector('button')&&root.querySelector('.personalMuted')?.textContent?.includes('vorbereitet'))render();if(refreshPending){refreshPending=false;if(!result?.exercise)load()}}
 }
 async function send(){if(!allowed()||sending||!result?.exercise||result.achieved||draft.trim().length<5)return;sending=true;request=request||crypto.randomUUID();render();const auth=token;
  try{const f=await api('adaptive-student-submit',{day:result.day,answer:draft.trim(),requestId:request});if(auth!==token||!allowed())return;result=f;request=null;editing=false;draft=f.latest?.answer||draft;sending=false;render();root.scrollIntoView({block:'start',behavior:'smooth'})}
  catch(e){if(auth===token){sending=false;render(e.message)}}finally{sending=false}
 }
 window.addEventListener('coach:account-ready',()=>{result=null;draft='';editing=false;askedDiagnosis=false;request=null;animated=false;if(allowed())load();else root.hidden=true});
 window.addEventListener('coach:diagnosis-saved',()=>{if(allowed()&&!result?.exercise)load(true)});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&allowed()&&!sending){const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());if(result?.day!==today){askedDiagnosis=false;load(true)}}});
})();