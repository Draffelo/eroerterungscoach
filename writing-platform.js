(() => {
 const report='bericht_by_gym',names={argument:'ErörterungsCoach',[report]:'BerichteCoach'};
 const node=(p,k,t='')=>{const x=document.createElement(k);x.textContent=t;p.append(x);return x};
 const button=(p,label,fn)=>{const b=node(p,'button',label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){status.textContent=e.message}finally{b.disabled=false}};return b};
 const dlg=node(document.body,'dialog');dlg.className='modDialog';const frame=node(dlg,'div'),head=node(frame,'header'),title=node(head,'h2'),status=node(frame,'p'),body=node(frame,'section');
 status.setAttribute('role','status');button(head,'Schließen',()=>dlg.close());
 const request=(path,p={})=>accountApi('/module/'+path,p);
 function page(label){title.textContent=label;body.replaceChildren();status.textContent='';if(!dlg.open)dlg.showModal()}
 function select(p,label,options){const l=node(p,'label',label);const s=node(l,'select');options.forEach(([v,t])=>s.add(new Option(t,v)));return s}
 function activate(){
  const m=$('moduleSwitch');m.replaceChildren();for(const id of writingProfile.modules)m.add(new Option(writingModules[id].name,id));
  m.value=activeModule;m.hidden=m.options.length<2;
  m.onchange=async()=>{const dest=m.value;m.value=activeModule;if(busy||helpBusy||inputLoading||(await flushInkDrafts())===false||!await syncNow())return;
   sessionStorage.setItem('writingCoachSwitch',JSON.stringify({token,module:dest}));location.reload()};
  document.querySelector('.brand h1').textContent='SchreibCoach';document.title='SchreibCoach';
  $('moduleCaption').textContent=(isReport()?'Reporter-Akademie · Berichte':'Erörterungen')+' · Version 1.9.2';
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
 const reportTerms=[
  {match:/beobacht|gesehen|gehört/i,title:'Beobachtung',explain:'Etwas, das jemand selbst gesehen oder gehört hat.',example:'„Auf dem Boden lag ein Rucksack.“'},
  {match:/vermut|ursach|warum|unbekannt|unsicher|sicher|fakt|tatsach|erfind/i,title:'Vermutung',explain:'Eine mögliche Erklärung. Du weißt aber nicht sicher, ob sie stimmt.',example:'„Vielleicht war der Boden nass.“'},
  {match:/sachlich|wertend|wertung|gefüh|neutral/i,title:'Sachlich',explain:'Du schreibst, was passiert ist, ohne deine persönliche Meinung dazuzuschreiben.',example:'„Das Glas zerbrach.“'},
  {match:/chronolog|reihenfolge|ablauf|zeitlich|hergang/i,title:'Zeitliche Reihenfolge',explain:'Du ordnest die Ereignisse so, wie sie nacheinander passiert sind.',example:'Zuerst klingelte es. Danach öffnete jemand die Tür.'},
  {match:/w-frag|wer\?|wann\?|wo\?|welche.*information/i,title:'W-Fragen',explain:'Fragen, die dir helfen, die wichtigen Informationen zu finden: Wer? Was? Wann? Wo? Wie? Warum? Welche Folgen?',example:'„Wann geschah es?“ Wenn du es nicht weißt, erfindest du keine Antwort.'},
  {match:/präteritum|zeitform|vergangenheit/i,title:'Präteritum',explain:'Eine Vergangenheitsform, die du oft in Berichten benutzt.',example:'Aus „sie läuft“ wird „sie lief“.'},
  {match:/zeuge|zeugenaussag|aussage|quelle/i,title:'Zeugenaussage',explain:'Das, was eine Person über ein Ereignis berichtet. Nicht alles davon muss sicher stimmen.',example:'„Laut einer Zeugin war das Tor offen.“'},
  {match:/einleitung|hauptteil|schluss|gliederung|aufbau/i,title:'Aufbau eines Berichts',explain:'Die Einleitung nennt das Ereignis. Im Hauptteil beschreibst du den Ablauf. Am Ende stehen die Folgen.',example:'Erst das Ereignis nennen, dann erklären, was geschah, und schließlich sagen, wie es ausging.'}
 ];
 function taskTerms(prompt){
  const b=$('taskTermsToggle'),panel=$('taskTermsPanel');if(!b||!panel)return;
  panel.replaceChildren();panel.hidden=true;b.setAttribute('aria-expanded','false');
  b.hidden=!isReport();
  if(b.hidden)return;
  const matches=reportTerms.filter(t=>t.match.test(prompt));
  const terms=matches.length?matches:[reportTerms[0],reportTerms[1],reportTerms[2]];
  for(const t of terms){const p=node(panel,'p');node(p,'strong',t.title+': ');p.append(document.createTextNode(t.explain+' Beispiel: '+t.example))}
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
  if(f.history.length){const h=node(body,'details');node(h,'summary','Meine Texte und Korrekturen');for(const r of f.history.slice().reverse()){node(h,'h3',r.task_id+' · '+(r.first_draft?'Erstfassung':'Überarbeitung')+(r.assisted?' · mit Hilfe':''));node(h,'p',r.answer);node(h,'p',r.feedback.strength+' '+r.feedback.improve)}}
 }
 async function camp(){
  page('Trainingslager');const [f,diagnosis]=await Promise.all([request('camp'),request('profile')]);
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
  button(body,'Rückmeldung holen',async()=>{const f=await request('submit',{taskId:t.id,answer:a.value,mode:'text'});out.replaceChildren();node(out,'h3',f.qualityScore===null?'Noch offen':f.qualityScore+' / 100');node(out,'p',f.strength);if(f.improve)node(out,'p',f.improve);for(const r of f.competencyRatings)node(out,'p',r.label+' · '+r.reason)});
  button(body,'Kleiner Tipp',async()=>{const f=await accountApi('/help',{taskId:t.id});node(out,'p',f.hint)});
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
 function skillLabel(id){const labels=['Für wen schreibe ich?','Wichtiges finden','Bei den Fakten bleiben','Die richtige Reihenfolge','Den Bericht aufbauen','Sachlich schreiben','Sagen, wer etwas sah','Sätze klar verbinden','Richtig schreiben','Den Text verbessern'];return /^BER-K(?:0[1-9]|10)$/.test(id||'')?labels[Number(id.slice(-2))-1]:null}
 function helpPresets(){const labels=isReport()?['Ich verstehe die Frage nicht.','Wie fange ich an?','Was soll ich als Nächstes tun?']:['Mir fällt kein weiteres Argument ein.','Ich verstehe die Aufgabe nicht.','Sind meine Argumente zu ähnlich?'];$('helpPresets').querySelectorAll('button').forEach((b,i)=>{b.dataset.q=labels[i];b.textContent=labels[i]})}
 window.writingUI={activate,profileFields,sketch,taskTerms,skillLabel,helpPresets};
 const resume=sessionStorage.getItem('writingCoachSwitch');sessionStorage.removeItem('writingCoachSwitch');
 if(resume)(async()=>{try{const info=JSON.parse(resume);if(!Object.hasOwn(names,info.module))return;url=apiBase+'/m/'+info.module;const f=await accountApi('/account/resume',{},info.token);await enterWritingSession({...f,token:info.token});}catch(e){url=apiBase;$('loginError').textContent=e.message}})();
})();
