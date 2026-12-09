// Shared presentation vocabulary for Bayern 2.0. IDs and scoring stay unchanged.
(()=>{
 const skills={
 K01:['Aufgabe richtig verstehen','Erkenne, worüber du schreiben und was du dabei tun sollst.','Bei „Soll die Bibliothek länger öffnen?“ geht es um die Öffnungszeiten, nicht darum, ob Lesen allgemein gut ist.','Lies die Frage genau und prüfe, ob deine Antwort wirklich dazu passt.'],
 K02:['Unterschiedliche Gründe finden','Sammle passende Gründe, die verschiedene Seiten oder betroffene Personen berücksichtigen.','Beim Thema Bibliothek sind Zugang für Berufstätige und zusätzliche Personalkosten zwei unterschiedliche Gründe.','Finde mehrere Gründe, die nicht bloß denselben Gedanken anders ausdrücken.'],
 K03:['Gründe verständlich erklären','Zeige, warum ein Grund deine Aussage stützt und wann er zutrifft.','Mehr Bäume spenden Schatten. Deshalb kann sich ein Schulhof an heißen Tagen weniger aufheizen.','Erkläre Schritt für Schritt, warum dein Grund zu deiner Aussage passt.'],
 K04:['Gute Beispiele und Belege nutzen','Ein Beispiel macht deinen Gedanken anschaulich. Ein Beleg stützt eine Aussage mit nachprüfbaren Informationen.','Ein konkreter schattiger Sitzplatz veranschaulicht den Nutzen eines Baums. Eine Temperaturmessung könnte die Kühlwirkung belegen.','Wähle Beispiele und Belege, die genau zu deinem Grund passen.'],
 K05:['Auf Gegenargumente eingehen','Stelle den Einwand der anderen Seite fair dar und zeige, wie du damit umgehst.','Mehr Bäume kosten Pflege. Trotzdem kann der Schatten den Aufwand rechtfertigen, wenn viele Menschen den Platz nutzen.','Nenne einen starken Einwand und erkläre, warum er deine Meinung verändert oder nicht.'],
 K06:['Wichtige und weniger wichtige Gründe vergleichen','Erkläre, welcher Grund mehr zählt und warum. Frage zum Beispiel: Wie viele Menschen betrifft er? Wie groß ist die Wirkung?','Wenn ein Schulhof im Sommer sehr heiß wird, kann der Schutz vor Hitze wichtiger sein als der zusätzliche Pflegeaufwand.','Vergleiche deine Gründe und erkläre, welcher für deine Entscheidung wichtiger ist und warum.'],
 K07:['Eine eigene Meinung begründen','Entscheide dich am Ende auf der Grundlage deiner Argumente. Formuliere nur so sicher, wie deine Gründe es erlauben.','Nach dem Vergleich der Kosten und des Nutzens kannst du erklären, warum du für mehr Bäume bist, sofern die Pflege gesichert ist.','Begründe deine Entscheidung mit den wichtigsten Gründen aus deinem Text.'],
 K08:['Den Text sinnvoll aufbauen','Ordne deine Gedanken vor dem Schreiben so, dass die Leser deinem Text gut folgen können.','Einleitung, Gründe dagegen, Gründe dafür, begründete Entscheidung: Das ist ein möglicher Aufbau einer Erörterung.','Plane die Reihenfolge deiner Gedanken, bevor du den Text schreibst.'],
 K09:['Gedanken gut verbinden','Mache deutlich, wie Sätze und Absätze zusammenhängen.','„Neben den Kosten spielt auch die Erreichbarkeit eine Rolle“ verbindet zwei verschiedene Gesichtspunkte.','Zeige bei jedem neuen Gedanken, wie er zum vorherigen passt.'],
 K10:['Klar und passend schreiben','Wähle genaue Wörter und verständliche Sätze, die zur Textsorte und zu den Lesern passen.','Statt „Das ist voll gut“ erklärst du konkret, welcher Vorteil entsteht.','Verwende genaue Wörter und gut verständliche Sätze.'],
 K11:['Richtig schreiben','Achte auf Rechtschreibung, Grammatik und Satzzeichen.','„Mit den Geräten“ braucht die richtige Wortendung. In „Ich glaube, dass …“ steht ein Komma.','Lies deinen Text noch einmal gezielt auf Rechtschreibung, Grammatik und Satzzeichen durch.'],
 K12:['Material und Quellen richtig nutzen','Wähle passende Informationen aus Texten, Tabellen oder Grafiken aus. Gib sie richtig wieder und unterscheide sie von deiner Meinung.','Wenn 28 von 40 Befragten für etwas sind, gilt das zunächst nur für diese Befragten, nicht automatisch für alle.','Prüfe, was die Quelle wirklich zeigt, und mache deutlich, woher die Information stammt.'],
 K13:['Argumente in fremden Texten verstehen','Erkenne die Meinung eines Autors, seine Gründe und wie seine Wortwahl die Leser beeinflusst.','Wer „unnötige Kosten“ schreibt, wertet die Kosten bereits negativ. Prüfe, wie das seine Meinung stützt.','Erkläre die Meinung des Autors, seine Gründe und die Wirkung wichtiger Formulierungen.'],
 K14:['Texte verbessern und Gelerntes anwenden','Verbessere gezielt eine Schwäche und nutze dieselbe Strategie später in einer anderen Aufgabe.','Du ergänzt bei einem Grund das fehlende Warum. Bei einer neuen Aufgabe erklärst du das Warum von selbst.','Verbessere eine konkrete Stelle und probiere dieselbe Strategie bei einer neuen Aufgabe aus.'],
 K15:['Fachwissen für die eigene Meinung nutzen','Nutze passendes Wissen über Sprache, Literatur oder Medien, um deine Gründe zu erklären.','Wenn du über Werbung schreibst, kannst du erklären, wie gefühlsbetonte Wörter die Wirkung einer Werbung verändern.','Nutze passendes Fachwissen und erkläre, was es für deine Streitfrage bedeutet.']
 };
 const groups=[
 {title:'Ideen finden und begründen',ids:['K01','K02','K03','K04'],symbol:'💡'},
 {title:'Beide Seiten betrachten und entscheiden',ids:['K05','K06','K07'],symbol:'⚖️'},
 {title:'Aufbau und Sprache',ids:['K08','K09','K10','K11'],symbol:'✍️'},
 {title:'Mit Texten und Wissen arbeiten',ids:['K12','K13','K15'],symbol:'📚'},
 {title:'Aus Korrekturen lernen',ids:['K14'],symbol:'🌱'}
 ];
 const add=(p,tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;p.append(e);return e};
 let serial=0;
 function info(p,label,definition,example){
  const wrap=add(p,'span','','cpInfo'),b=add(wrap,'button','?','cpInfoButton'),panel=add(wrap,'span','','cpInfoPanel');
  const id='cp-help-'+(++serial);panel.id=id;panel.hidden=true;b.type='button';b.setAttribute('aria-label',label+' erklären');b.setAttribute('aria-controls',id);b.setAttribute('aria-expanded','false');
  add(panel,'strong',label);add(panel,'span',definition);add(panel,'strong','Beispiel');add(panel,'span',example);
  let pinned=false,hover=false;
  const show=visible=>{panel.hidden=!visible;b.setAttribute('aria-expanded',String(visible))};
  wrap.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;show(true)}});
  wrap.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hover=false;if(!pinned)show(false)}});
  b.onclick=()=>{pinned=!pinned;show(pinned)};
  wrap.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopPropagation();pinned=false;show(false);b.focus()}});
  wrap.addEventListener('focusout',e=>{if(!wrap.contains(e.relatedTarget)&&!hover){pinned=false;show(false)}});
  return wrap;
 }
 function validateProfile(v){return v?.version==='competency-profile-v1'&&Number.isInteger(v.grade)&&v.grade>=8&&v.grade<=13&&Array.isArray(v.competencies)&&v.competencies.length===15&&new Set(v.competencies.map(x=>x.id)).size===15&&v.competencies.every(x=>Object.hasOwn(skills,x.id)&&(x.score===null||Number.isInteger(x.score)&&x.score>=0&&x.score<=100)&&Number.isInteger(x.count)&&x.count>=0&&x.count<=5&&Array.isArray(x.evidence))&&Array.isArray(v.trainingGoals)}
 const label=id=>skills[id]?.[0];
 function meter(p,c){
  const row=add(p,'div','','cpMeterRow'),bar=add(row,'div','','cpTrack'),n=c.score;
  if(n!==null){bar.setAttribute('role','meter');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow',String(n));bar.setAttribute('aria-label',label(c.id)||c.label);const f=add(bar,'span','','cpFill');f.style.width=n+'%';f.dataset.tone=n>=90?'strong':n>=75?'good':'practice'}
  else bar.classList.add('cpUnknown');
  add(row,'strong',n===null?'Noch offen':n+' %','cpValue');
 }
 function note(c){return c.score===null?'Noch nicht bewertet':c.count===1?'Erste Einschätzung · 1 Aufgabe':c.count+' Aufgaben'+(c.count<5?' · erste Einschätzung':'')}
 function explainText(p,t){if(typeof t!=='string'||!t.trim())return;const el=add(p,'p');if(typeof richTask==='function')richTask(el,t);else el.textContent=t}
 // A point is one distinct task, not a calendar day. Separate series never share a mean.
 const validScore=n=>Number.isInteger(n)&&n>=0&&n<=100;
 const seriesRows=series=>(Array.isArray(series?.history)?series.history:[]).filter(x=>x&&validScore(x.points)&&validScore(x.average)&&typeof x.at==='string'&&Number.isFinite(Date.parse(x.at))).slice().sort((a,b)=>a.at.localeCompare(b.at)||a.day-b.day||a.part-b.part);
 const dateLabel=at=>new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:'Europe/Berlin'}).format(new Date(at));
 const seriesTypes=[
  {id:'first',label:'Erste Fassungen',desc:'Die erste Antwort pro Aufgabe zählt zu deinem Fähigkeitsstand. Antworten mit bekannter App-Hilfe werden hier nicht mitgerechnet.'},
  {id:'help',label:'Mit App-Hilfe',desc:'Erste Antworten, bei denen du vorher die Hilfefunktion genutzt hast. Diese Werte zählen nicht zum Fähigkeitsstand.'},
  {id:'revision',label:'Überarbeitungen',desc:'Pro Aufgabe zählt die zuletzt bewertete Überarbeitung dieser Fähigkeit, auch wenn sie nicht übernommen wurde. Diese Werte zählen nicht zum Fähigkeitsstand.'}
 ];
 function seriesFor(c,type){return type==='help'?c.assistedFirst:type==='revision'?c.revisions:c}
 function trendText(series,rows){
  if(rows.length<4||!Number.isInteger(series?.trend))return 'Mit mindestens vier Aufgaben kannst du hier eine erste Entwicklung erkennen.';
  const n=series.trend;return 'Die letzten zwei Aufgaben im Vergleich zu den zwei davor: '+(n>0?'+':'')+n+' Prozentpunkte. '+(n>0?'Die neueren Bewertungen liegen höher.':n<0?'Die neueren Bewertungen liegen niedriger. Das ist normal beim Üben.':'Die Bewertungen liegen gleichauf.')+' Unterschiedliche Aufgaben können unterschiedlich schwer sein.';
 }
 function drawProgress(p,rows,label){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),W=520,H=220,L=38,R=504,T=18,B=182;
  const x=i=>rows.length===1?(L+R)/2:L+(R-L)*i/(rows.length-1),y=n=>B-(B-T)*n/100;
  const node=(tag,attrs,t)=>{const a=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,String(v));if(t!==undefined)a.textContent=t;svg.append(a);return a};
  svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label',label+': '+rows.map((r,i)=>'Aufgabe '+(i+1)+', '+r.points+' Prozent, Durchschnitt '+r.average+' Prozent').join('; '));
  p.append(svg);
  for(const n of [0,25,50,75,100]){node('line',{x1:L,x2:R,y1:y(n),y2:y(n),stroke:'#ddd8e9','stroke-width':1});node('text',{x:L-6,y:y(n)+4,'text-anchor':'end',fill:'#625a73','font-size':11},n)}
  if(rows.length>1)node('polyline',{points:rows.map((r,i)=>x(i)+','+y(r.average)).join(' '),fill:'none',stroke:'#6450a6','stroke-width':2.8,'stroke-linecap':'round','stroke-linejoin':'round'});
  rows.forEach((r,i)=>{
   const a=node('circle',{cx:x(i),cy:y(r.points),r:4.5,fill:'#fffdf8',stroke:'#7d708f','stroke-width':1.8});
   const tip=document.createElementNS(ns,'title');tip.textContent=dateLabel(r.at)+' · Tag '+r.day+', Aufgabe '+r.part+' · '+r.points+' %';a.append(tip);
   const b=node('circle',{cx:x(i),cy:y(r.average),r:3,fill:'#6450a6'});const bt=document.createElementNS(ns,'title');bt.textContent='Gewichteter Durchschnitt: '+r.average+' %';b.append(bt);
  });
  const ticks=rows.length<=5?rows.map((_,i)=>i):[0,Math.round((rows.length-1)/2),rows.length-1];
  for(const i of new Set(ticks)){node('text',{x:x(i),y:B+17,'text-anchor':rows.length===1?'middle':i===0?'start':i===rows.length-1?'end':'middle',fill:'#625a73','font-size':11},dateLabel(rows[i].at));node('text',{x:x(i),y:B+31,'text-anchor':rows.length===1?'middle':i===0?'start':i===rows.length-1?'end':'middle',fill:'#625a73','font-size':10},'Nr. '+(i+1))}
 }
 function progressPanel(card,c,{admin=false}={}){
  const d=add(card,'details','','cpProgress');add(d,'summary','Mein Lernverlauf');
  const content=add(d,'div','','cpProgressBody');
  let initialized=false;
  d.addEventListener('toggle',()=>{
   if(!d.open||initialized)return;initialized=true;
   const nav=add(content,'div','','cpSeriesNav'),body=add(content,'div');
   const buttons=[];
   function renderSeries(type){
    for(const [id,b] of buttons){b.setAttribute('aria-pressed',String(id===type));b.classList.toggle('selected',id===type)}
    body.replaceChildren();const meta=seriesTypes.find(s=>s.id===type),series=seriesFor(c,type),rows=seriesRows(series);
    add(body,'p',meta.desc,'cpMuted');
    if(!rows.length){add(body,'p','Hier gibt es noch keine bewerteten Aufgaben.');return}
    const stats=add(body,'div','','cpProgressStats');
    for(const [v,t] of [[series.score+' %','Aktueller Wert'],[String(rows.length),'Bewertete Aufgaben']]){const k=add(stats,'div');add(k,'strong',v);add(k,'small',t)}
    if(rows.length===1)add(body,'p','Das ist deine erste Bewertung. Mit weiteren Aufgaben entsteht eine Kurve.','cpMuted');
    const chart=add(body,'div','','cpChart');drawProgress(chart,rows,meta.label);
    const legend=add(body,'div','','cpChartLegend');add(legend,'span','○ Einzelne Aufgabe');add(legend,'span','● Gewichteter Durchschnitt','cpAverageLegend');
    add(body,'small','Jeder Punkt steht für eine Aufgabe. Die Abstände zeigen die Reihenfolge, nicht die verstrichene Zeit. Der Durchschnitt berücksichtigt bis zu fünf Aufgaben; neuere zählen stärker.','cpMuted');
    if(type==='first')add(body,'p',trendText(series,rows),'cpTrend');
    if(type==='first'&&rows.some(r=>r.assistance==='unknown'))add(body,'small','Bei älteren Aufgaben ist nicht bekannt, ob Hilfe genutzt wurde.','cpMuted');
    const numbers=add(body,'details','','cpMore');add(numbers,'summary','Punkte im Überblick');
    for(const r of rows.slice().reverse()){
     const line=add(numbers,'div','','cpHistoryRow'),left=add(line,'div');add(left,'strong','Tag '+r.day+' · Aufgabe '+r.part);add(left,'small',dateLabel(r.at)+(r.source==='historical'?' · nachdiagnostiziert':'')+(r.assistance==='unknown'?' · Hilfe unbekannt':'')+(r.rejected&&type==='revision'?' · nicht übernommen':''),'cpMuted');add(line,'strong',r.points+' %');
     if(admin){if(r.quote)add(left,'blockquote',r.quote);explainText(left,r.reason)}
    }
   }
   for(const meta of seriesTypes){const b=add(nav,'button',meta.label,'cpSeriesButton');b.type='button';b.onclick=()=>renderSeries(meta.id);buttons.push([meta.id,b])}
   renderSeries('first');
  });
  return d;
 }
 function render(root,profile,{admin=false}={}){
  if(!validateProfile(profile))throw Error('Das neue Fähigkeitsprofil ist noch nicht verfügbar. Bitte lade die Seite erneut.');
  root.replaceChildren();
  const top=add(root,'section','','cpHero');
  add(top,'h2',admin?'Kompetenzprofil':'Was kannst du schon?');
  add(top,'p','Gymnasium Bayern · Klasse '+profile.grade+(profile.gradeSource==='default'?' (vorläufig)':''));
  const assessed=profile.competencies.filter(c=>c.score!==null).length;
  const stats=add(top,'div','','cpStats');
  for(const [n,t] of [[assessed+'/15','Bereiche bewertet'],[profile.firstDraftTasks||0,'Erste Fassungen']]){const k=add(stats,'div');add(k,'strong',String(n));add(k,'small',t)}
  add(top,'p','Deine Werte entstehen aus den letzten bis zu fünf ersten Fassungen je Fähigkeit. Neuere Aufgaben zählen stärker. Das sind keine Schulnoten.','cpMuted');
  if(!assessed)add(top,'p','Hier wächst dein Profil, sobald du Aufgaben mit der neuen Bewertung bearbeitest. Fehlende Werte sind keine schlechten Ergebnisse.','cpEmpty');
  if(profile.historicalTasks)add(top,'p',profile.historicalTasks+' ältere Aufgaben wurden nachträglich für diesen Fähigkeitsstand bewertet. Dabei gilt die hier angezeigte Klasse; deine alten Korrekturen und Sterne bleiben gleich.','cpMuted');
  if(profile.legacyFirstKeys?.length)add(top,'p','Ältere Aufgaben ('+profile.legacyFirstKeys.length+') sind noch nicht in diesen Werten enthalten. Deine Sterne bleiben erhalten.','cpMuted');
  if(profile.otherGrades?.length)add(top,'p','Bewertungen aus anderen Klassenstufen werden getrennt gehalten.','cpMuted');
  if(profile.competencies.some(c=>c.unknownAssistanceCount>0))add(top,'p','Bei einigen älteren ersten Fassungen ist nicht bekannt, ob du Hilfe genutzt hast.','cpMuted');
  const goals=add(root,'section','','cpGoals');add(goals,'h2',profile.trainingGoals.length?'Dein nächstes Trainingsziel':'Dein nächster Schritt');
  if(profile.trainingGoals.length){
   const g=profile.trainingGoals[0],s=skills[g.id];
   if(s){const line=add(goals,'div','','cpTitle');add(line,'strong',s[0]);info(line,s[0],s[1],s[2]);add(goals,'p',s[3]);add(goals,'small','In '+g.weakCount+' von '+g.count+' Aufgaben gibt es hier noch Übungsbedarf.','cpMuted');
   if(g.nextAction){const d=add(goals,'details','','cpMore');add(d,'summary','Hinweis aus deiner Korrektur');explainText(d,g.nextAction)}
   if(profile.trainingGoals.length>1){const d=add(goals,'details','','cpMore');add(d,'summary','Weitere mögliche Trainingsziele');for(const x of profile.trainingGoals.slice(1)){if(!skills[x.id])continue;const line=add(d,'div','','cpTitle');add(line,'strong',skills[x.id][0]);info(line,skills[x.id][0],skills[x.id][1],skills[x.id][2]);add(d,'p',skills[x.id][3])}}
   }
  }else add(goals,'p',assessed?'Übe weiter. Ein gezieltes Trainingsziel erscheint, wenn dir etwas in mehreren Aufgaben schwerfällt.':'Bearbeite eine Schreibaufgabe, damit wir sehen, was du schon kannst.');
  for(const group of groups){
   const block=add(root,'section','','cpGroup');add(block,'h2',group.symbol+' '+group.title);
   for(const id of group.ids){const c=profile.competencies.find(x=>x.id===id),s=skills[id],card=add(block,'div','','cpSkill');
    const head=add(card,'div','','cpTitle');add(head,'strong',s[0]);info(head,s[0],s[1],s[2]);
    meter(card,c);add(card,'small',note(c),'cpMuted');
    const d=add(card,'details','','cpMore');add(d,'summary','Was bedeutet das?');
    add(d,'p',s[1]);add(d,'strong','Beispiel');add(d,'p',s[2]);if(admin)add(d,'small',id+' · '+c.label,'cpMuted');
    if(c.assistedFirst?.count)add(d,'p','Erste Fassungen mit App-Hilfe: '+c.assistedFirst.score+' % aus '+c.assistedFirst.count+' Aufgaben. Dieser Wert zählt nicht zum Fähigkeitsstand.');
    if(c.revisions?.count)add(d,'p','Überarbeitungen: '+c.revisions.score+' % aus '+c.revisions.count+' Aufgaben. Auch nicht übernommene Fassungen können hier einfließen. Dieser Wert zählt nicht zum Fähigkeitsstand.');
    progressPanel(card,c,{admin});
    if(admin&&c.evidence.length){const ev=add(d,'details','','cpMore');add(ev,'summary','Bewertungsbelege');for(const x of c.evidence){add(ev,'strong','Tag '+x.day+', Aufgabe '+x.part+' · '+x.points+' %');if(x.quote)add(ev,'blockquote',x.quote);explainText(ev,x.reason)}}
   }
  }
 }
 window.coachCompetencyUI={render,validateProfile,label,info,skills,groups,seriesRows,trendText,progressPanel};
})();
