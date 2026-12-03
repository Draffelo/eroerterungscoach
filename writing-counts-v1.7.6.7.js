/* Shared character/sentence counters for typed and handwritten work. */
const writingCounts=(()=>{
 const jobs=new WeakMap(),cache=new Map();let cacheToken=null,lastInkRequest=0;
 function count(text){
  const value=String(text||'').replace(/\r\n?/g,'\n');
  // Count completed sentences only. Protect common German abbreviations and decimal/ordinal dots.
  const protectedText=value.replace(/\b(?:z\.\s*B\.|d\.\s*h\.|u\.\s*a\.|u\.\s*U\.|i\.\s*d\.\s*R\.|bzw\.|ca\.|etc\.|usw\.|vgl\.|Nr\.|Dr\.|Prof\.|St\.|Abb\.|S\.)(?=\s|$|[,;:])/gi,m=>m.replace(/\./g,'\uE000')).replace(/(\d)\.(?=\d)/g,'$1\uE000').replace(/(\d{1,2})\.(?=\s+(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b)/gi,'$1\uE000').replace(/(^|\n)([ \t]*\d{1,2})\.(?=[ \t])/g,'$1$2\uE000');
  let sentences=0,from=0;
  const ends=/[.!?]+(?:["“”„»«'’)\]]*)/g;
  for(const m of protectedText.matchAll(ends)){const before=protectedText.slice(from,m.index);if(/[\p{L}\p{N}]/u.test(before))sentences++;from=m.index+m[0].length}
  return {characters:Array.from(value).length,sentences};
 }
 function format(v,estimated=false){return (estimated?'≈ ':'')+v.characters+' Zeichen · '+v.sentences+(v.sentences===1?' Satz':' Sätze')}
 function text(node,value){if(node)node.textContent=format(count(value))}
 function dispose(node){const old=jobs.get(node);if(old){clearTimeout(old.timer);old.version++;jobs.delete(node)}}
 function setImage(node,mode,getImage,{delay=0,visible=()=>true,empty=false}={}){
  if(!node)return;
  dispose(node);node.replaceChildren();
  const status=document.createElement('span');node.append(status);
  if(empty||!getImage){status.textContent=format(count(''));return}
  const refresh=document.createElement('button');refresh.type='button';refresh.className='countRefresh';refresh.textContent='Aktualisieren';node.append(refresh);
  const j={version:0,timer:null,started:false};jobs.set(node,j);
  const auth=token;
  if(cacheToken!==auth){cacheToken=auth;cache.clear();lastInkRequest=0}
  const valid=()=>jobs.get(node)===j&&auth===token&&!!auth&&node.isConnected&&visible()&&document.visibilityState==='visible';
  const display=v=>{status.textContent=v.readable?format(count(v.transcript),true):'Handschrift nicht sicher lesbar';refresh.disabled=false};
  async function run(manual=false){
   clearTimeout(j.timer);if(!valid()||j.started){if(jobs.get(node)===j&&!j.started){status.textContent='Zähler noch nicht aktuell';refresh.disabled=false}return;}
   if(mode==='ink'&&!manual&&Date.now()-lastInkRequest<30000){status.textContent='Zähler noch nicht aktuell';j.timer=setTimeout(()=>run(),30000-(Date.now()-lastInkRequest));return}
   let image;try{image=getImage()}catch{status.textContent='Zähler nicht verfügbar';return}
   if(!image){status.textContent=format(count(''));return}
   const key=mode+':'+image;
   if(cache.has(key)){display(cache.get(key));return}
   j.started=true;refresh.disabled=true;status.textContent='Handschrift wird gezählt …';
   if(mode==='ink')lastInkRequest=Date.now();
   try{const res=await fetch(url+'/count-handwriting',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},body:JSON.stringify({mode,image}),signal:AbortSignal.timeout(70000)});const f=await res.json();if(!res.ok)throw Error(f.error||'Texterkennung fehlgeschlagen');if(auth===token&&cacheToken===auth){cache.set(key,f);while(cache.size>4)cache.delete(cache.keys().next().value)}if(valid())display(f)}
   catch{if(valid())status.textContent='Zähler nicht verfügbar – erneut versuchen'}
   finally{j.started=false;if(valid())refresh.disabled=false}
  }
  refresh.onclick=()=>run(true);
  status.textContent=mode==='ink'?'Zähler wird nach Schreibpause aktualisiert …':'Handschrift wird gezählt …';
  j.timer=setTimeout(()=>run(),delay);
 }
 return {count,format,text,setImage,dispose};
})();