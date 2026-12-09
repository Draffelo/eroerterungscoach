(()=>{
 const $=id=>document.getElementById(id),dialog=$('adaptiveDialog'),root=$('adaptiveContent');
 let generation=0,busy=false,result=null;
 const add=(p,tag,t='',cls='')=>{const el=document.createElement(tag);el.textContent=t;if(cls)el.className=cls;p.append(el);return el};
 const panel=(name)=>{const p=add(root,'section','','adaptivePanel');add(p,'h3',name);return p};
 const status=t=>$('adaptiveStatus').textContent=t;
 const controls=()=>{ $('adaptiveSource').disabled=busy;$('adaptiveRefresh').disabled=busy;$('adaptiveGenerate').disabled=busy||!result?.candidates?.length||!!result.exercise;$('adaptivePrivacy').hidden=$('adaptiveSource').value!=='student';$('adaptiveFixtureGradeField').hidden=$('adaptiveSource').value!=='fixture';$('adaptiveFixtureGrade').disabled=busy};
 async function api(action,source){if(!isAdmin()||!token)throw Error('Nur für Administratoren.');const r=await fetch(url+'/pilot/'+action,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({source,grade:Number($('adaptiveFixtureGrade').value)}),signal:AbortSignal.timeout(90000)});const f=await r.json();if(!r.ok)throw Error(f.error||'Anfrage fehlgeschlagen.');return f}
 function render(f){
  root.replaceChildren();
  const p=panel('Neues Kompetenzprofil');add(p,'strong','Gymnasium Bayern · Klasse '+f.grade+' · Wissensbasis '+f.knowledgeVersion);add(p,'p',f.analyzed+' / '+f.textCount+' Aufgaben ausgewertet'+(f.pendingCount?' · '+f.pendingCount+' ältere Texte noch nicht nachdiagnostiziert':''));
  for(const a of f.abilities){const row=add(p,'div','','adaptiveMeter');add(row,'span',window.coachCompetencyUI?.label(a.id)||a.label);const bar=add(row,'div','','adaptiveTrack');if(a.score!==null){const fill=add(bar,'div','','adaptiveFill');fill.style.width=a.score+'%';fill.dataset.tone=a.score<60?'focus':a.score<80?'mid':'good'}add(row,'strong',a.score===null?'–':a.score+' %');add(row,'small',a.count+' Aufgaben')}
  if(!f.candidates.length){add(p,'p','Noch keine ausreichend wiederholt belegte Schwäche. Keine künstlich personalisierte Aufgabe.','adaptiveMuted')}
  else {const c=panel('Mögliche Trainingsschwerpunkte');for(const x of f.candidates){const d=add(c,'details','','adaptiveEvidence');add(d,'summary',x.label+' · '+({rating:'Fähigkeitsbewertung',precision:'Präzise Wortwahl',starts:'Satzanfänge',syntax:'Satzbau',filler:'Füllwörter',repetition:'Wiederholungen',register:'Sachlichkeit',transitions:'Übergänge',reference:'Textbezüge'}[x.kind]||x.kind)+' · '+x.evidence.length+'/'+x.count+' Aufgaben');add(d,'small','Prioritätswert: '+x.priority+' / 100 · Nächste Stufe: '+x.requiredStage+(x===f.candidates[0]?' · Ausgewähltes Ziel':''));for(const e of x.evidence){add(d,'strong',e.topic+' · Tag '+(Number(e.key.split('-')[0])+1)+', Aufgabe '+(Number(e.key.split('-')[1])+1));if(e.quote)add(d,'blockquote',e.quote);add(d,'p',e.diagnosis);if(e.assistance==='unknown')add(d,'small','Frühere Hilfe nicht bekannt.','adaptiveMuted')}}}
  if(f.exercise){const e=f.exercise,q=panel('Gespeicherte Tagesaufgabe');q.classList.add('adaptiveExercise');add(q,'small',f.day+' · '+e.stage+' · '+e.minutes+' Min. · Klasse '+e.grade+' · Admin-Test','adaptiveMuted');add(q,'h2',e.title);add(q,'h4','Dein Trainingsziel');add(q,'p',e.goal);add(q,'h4','Warum diese Aufgabe?');add(q,'p',e.selectionReason);add(q,'small','Belegt durch '+e.evidence.length+' unterschiedliche Aufgaben · '+e.label);add(q,'h4',e.topic);add(q,'blockquote',e.material);add(q,'h4','Dein Auftrag');add(q,'p',e.task);const d=add(q,'details','','adaptiveEvidence');add(d,'summary','Bewertungskriterien ansehen');for(const k of e.criteria){add(d,'strong',k.label+(k.core?' · Kernkriterium':''));add(d,'p',k.expectation+' (0–4 Punkte)')}const ev=add(q,'details','','adaptiveEvidence');add(ev,'summary','Zugrunde liegende Diagnosebelege');for(const x of e.evidence){add(ev,'strong',x.topic);if(x.quote)add(ev,'blockquote',x.quote);add(ev,'p',x.diagnosis)}add(q,'p','Modell: '+f.model+' · '+(f.cached?'Gespeicherte Aufgabe geladen':'Aufgabe gespeichert'),'adaptiveMuted');add(q,'p','Wissensbasis '+e.knowledgeVersion+' · '+e.competencyId+' · '+e.sourceIds.length+' zugehörige Fundstellen. Die produktive Schüleraufgabe ist noch unverändert.','adaptiveMuted')}
 }
 async function load(action='adaptive-profile'){
  if(busy||!isAdmin())return;const g=generation,source=$('adaptiveSource').value,auth=token;busy=true;controls();status(action==='adaptive-generate'?'Die KI entwickelt eine individuelle Übung …':'Diagnosen werden geladen …');
  try{const f=await api(action,source);if(g!==generation||!dialog.open||auth!==token||!isAdmin())return;result=f;render(f);status(f.insufficient?'Noch keine ausreichend wiederholte Schwäche belegt.':f.exercise?'Tagesaufgabe verfügbar.':'Diagnoseprofil geladen.')}
  catch(e){if(g===generation&&dialog.open&&auth===token)status(e.message)}
  finally{busy=false;controls()}
 }
 $('adaptiveOpen').onclick=()=>{if(!isAdmin()||busy)return;generation++;result=null;root.replaceChildren();$('adaptiveSource').value='fixture';dialog.showModal();load()};
 $('adaptiveClose').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{generation++;result=null;root.replaceChildren();status('');controls()});
 $('adaptiveSource').onchange=()=>{generation++;result=null;root.replaceChildren();controls();load()};
 $('adaptiveFixtureGrade').onchange=()=>{generation++;result=null;root.replaceChildren();controls();load()};$('adaptiveRefresh').onclick=()=>load();
 $('adaptiveGenerate').onclick=()=>load('adaptive-generate');
})();