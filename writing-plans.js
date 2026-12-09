/* Shared plan editor. The saved representation is readable plain text for old clients. */
(() => {
 const header='[Schreibplan 1.9]', fields=['Wer?','Was?','Wann?','Wo?','Wie?','Warum, sofern bekannt?','Welche Folgen?','Weitere Informationen','Quellen und Zeugenaussagen'];
 const certainty=['Sicher bekannt','Aussage eines Beteiligten','Vermutung','Unbekannt'];
 const el=(p,tag,text='')=>{const x=document.createElement(tag);x.textContent=text;p.append(x);return x};
 function button(p,label,fn){const b=el(p,'button',label);b.type='button';b.onclick=fn;return b}
 function read(value){
  const pos=value.indexOf(header+'\n');
  const data={notes:pos<0?value:value.slice(0,pos).trimEnd(),fields:{},events:[],outline:[]};
  if(pos<0)return data;
  for(const s of value.slice(pos+header.length+1).split('\n')){
   const f=fields.find(k=>s.startsWith(k+' | '));
   if(f)data.fields[f]=s.slice(f.length+3);
   else if(s.startsWith('Zeit | ')){const [time,status,...rest]=s.slice(7).split(' | ');data.events.push({time,status,text:rest.join(' | ')})}
   else{const match=s.match(/^(\d+(?:\.\d+)*)\. (.*)$/);if(match)data.outline.push({depth:match[1].split('.').length-1,text:match[2]})}
  }
  return data;
 }
 function numbers(rows){const counts=[];return rows.map(r=>{const depth=Math.min(r.depth,counts.length);counts.length=depth+1;counts[depth]=(counts[depth]||0)+1;return counts.join('.')+'.'})}
 function serialize(data){
  const nums=numbers(data.outline);
  return [data.notes,header,...fields.filter(k=>data.fields[k]).map(k=>k+' | '+data.fields[k]),...data.events.map(e=>'Zeit | '+e.time+' | '+e.status+' | '+e.text),...data.outline.map((r,i)=>nums[i]+' '+r.text)].filter(Boolean).join('\n');
 }
 function mount(parent,target,report){
  if(target.readOnly)return;
  const panel=el(parent,'details');panel.className='modPlan';el(panel,'summary',report?'Reporter-Notizbuch und Gliederung bearbeiten':'Nummerierte Gliederung bearbeiten');
  const body=el(panel,'div');let data;
  function save(){const value=serialize(data);if(value.length>target.maxLength){alert('Der Schreibplan ist zu lang. Bitte kürzen.');return false}target.value=value;target.dispatchEvent(new Event('input',{bubbles:true}));return true}
  function input(parent,value,label,changed){const w=el(parent,'label',label);const x=el(w,'input');x.value=value||'';x.maxLength=500;x.oninput=()=>{changed(x.value);save()};return x}
  function redraw(){body.replaceChildren();
   const note=el(body,'label','Freie Notizen');const area=el(note,'textarea');area.value=data.notes;area.oninput=()=>{data.notes=area.value;save()};
   if(report){
    for(const f of fields)input(body,data.fields[f],f,v=>data.fields[f]=v);
    el(body,'h3','Was geschah zuerst?');
    data.events.forEach((e,i)=>{const row=el(body,'div');row.className='modRow';input(row,e.time,'Zeit',v=>e.time=v);input(row,e.text,'Ereignis',v=>e.text=v);
     const st=el(row,'select');st.setAttribute('aria-label','Wie sicher ist das?');for(const c of certainty)st.add(new Option(c,c));st.value=e.status;st.onchange=()=>{e.status=st.value;save()};
     controls(row,data.events,i,false);
    });button(body,'Ereignis hinzufügen',()=>{data.events.push({time:'',status:certainty[0],text:''});save();redraw()});
   }
   el(body,'h3','Meine Gliederung');const nums=numbers(data.outline);
   data.outline.forEach((r,i)=>{const row=el(body,'div');row.className='modRow';input(row,r.text,nums[i],v=>r.text=v);controls(row,data.outline,i,true)});
   button(body,'Gliederungspunkt hinzufügen',()=>{data.outline.push({depth:0,text:''});save();redraw()});
  }
  function controls(row,list,i,tree){
   const depth=tree?list[i].depth:0;
   let end=i+1;while(tree&&end<list.length&&list[end].depth>depth)end++;
   const mutate=fn=>()=>{fn();save();redraw()};
   let prev=i-1;while(tree&&prev>=0&&list[prev].depth>depth)prev--;
   button(row,'↑',mutate(()=>{const block=list.splice(i,end-i);list.splice(prev,0,...block)})).disabled=prev<0||tree&&list[prev]?.depth!==depth;
   let next=end+1;while(tree&&next<list.length&&list[next].depth>depth)next++;
   button(row,'↓',mutate(()=>{const block=list.splice(i,end-i);list.splice(next-block.length,0,...block)})).disabled=end>=list.length||tree&&list[end]?.depth!==depth;
   if(tree){
    button(row,'Einrücken',mutate(()=>{for(let n=i;n<end;n++)list[n].depth++})).disabled=i===0||prev<0||list[prev]?.depth!==depth||depth>=5;
    button(row,'Ausrücken',mutate(()=>{const block=list.splice(i,end-i);for(const r of block)r.depth--;let at=i;while(at<list.length&&list[at].depth>=depth)at++;list.splice(at,0,...block)})).disabled=depth===0;
   }
   button(row,'Entfernen',mutate(()=>{list.splice(i,1);if(tree)for(let n=i;n<end-1;n++)list[n].depth--}));
  }
  panel.ontoggle=()=>{if(panel.open){data=read(target.value);redraw()}};
 }
 window.coachPlans={mount};
})();
