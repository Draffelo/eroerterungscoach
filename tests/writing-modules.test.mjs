import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import worker from '../backend/worker.js';
import {platformProfile,moduleState,REPORT,ARGUMENT} from '../backend/writing-modules.js';
import {reportDoc,reportTask,reportContext,learningProfile,skillId} from '../backend/report-learning.js';
import {validateAssessment} from '../backend/didactic-assessment.js';
import {taskAvailable} from '../backend/report-route.js';
const root=new URL('../backend/migrations/',import.meta.url);
const migration=n=>readFileSync(new URL(n,root),'utf8');
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;');
 const mig=readdirSync(root).sort();
 for(const n of mig.filter(n=>n<"0007"))sql.exec(migration(n));
 sql.exec("INSERT INTO coach_users(id,username,display_name,role,salt,password_hash) VALUES ('old','older','A','student','x','x'),('new','junior','B','student','x','x'),('admin','admin','C','admin','x','x'); INSERT INTO coach_student_profiles(user_id,grade,difficulty) VALUES('old',10,'grade'); INSERT INTO coach_progress(user_id,state_json,revision,epoch) VALUES('old','{\"marker\":42}',9,3); INSERT INTO coach_images VALUES('old','attempt-1-0-a','original');");
 for(const n of mig.filter(n=>n>="0007"))sql.exec(migration(n));
 sql.exec("UPDATE coach_writing_profiles SET grade=5,modules='[\"bericht_by_gym\"]',default_module='bericht_by_gym' WHERE user_id='new'");
 for(const n of mig.filter(n=>n>="0007"))sql.exec(migration(n));
 const prepare=(query,args=[])=>({bind:(...v)=>prepare(query,v),first:async()=>sql.prepare(query).get(...args)||null,all:async()=>({results:sql.prepare(query).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(query).run(...args).changes)}})});
 const db={prepare,batch:async ops=>{sql.exec('BEGIN');try{const results=[];for(const op of ops)results.push(await op.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
 const tokens={old:'1'.repeat(64),new:'2'.repeat(64),admin:'3'.repeat(64)};
 for(const [id,t] of Object.entries(tokens))sql.prepare('INSERT INTO coach_sessions VALUES(?,?,?)').run(createHash('sha256').update(t).digest('hex'),id,Date.now()+3e6);
 const env={COACH_DB:db,OPENAI_API_KEY:'local-test-only',COACH_LIMIT:{limit:async()=>({success:true})}};
 const post=async(id,path,p={})=>{const res=await worker.fetch(new Request('https://local.invalid'+path,{method:'POST',headers:{Origin:'https://lernen.nexwatt.de',Authorization:'Bearer '+tokens[id]},body:JSON.stringify(p)}),env);return {status:res.status,body:await res.json()}};
 return {db,sql,post};
}
test('Migration preserves existing identifiers, profile, image, revision and epoch on replay',async()=>{
 const {sql,db,post}=fixture();assert.equal((await platformProfile(db,{id:'old'})).grade,10);assert.deepEqual((await platformProfile(db,{id:'new'})).modules,[REPORT]);
 assert.equal((await moduleState(db,'old',ARGUMENT)).state_json,'{"marker":42}');assert.equal((await moduleState(db,'old',ARGUMENT)).epoch,3);
 assert.equal(sql.prepare('SELECT image_data FROM coach_images').get().image_data,'original');
 for(const path of ['/coach','/help','/expert','/account/state','/account/image-get','/pilot/courses-progress','/pilot/school-list'])assert.equal((await post('new',path)).status,403,path);
 assert.equal((await post('old','/m/'+REPORT+'/module/profile')).status,403);
 assert.equal((await post('new','/m/'+REPORT+'/module/lab-catalog')).status,403);
 const prefix='/m/'+REPORT;const own=await post('new',prefix+'/account/state');assert.equal(own.status,200);assert.deepEqual(own.body.state,{});
 const payload={state:{data:{},curriculumDays:{},legacy:{}},revision:0,epoch:0};
 assert.equal((await post('new',prefix+'/account/save',payload)).status,200);assert.equal((await post('new',prefix+'/account/save',payload)).status,409);
 assert.equal(sql.prepare("SELECT revision FROM coach_progress WHERE user_id='old'").get().revision,9);
 assert.equal((await post('new',prefix+'/admin/student-profile',{userId:'old'})).status,403);
});
test('Wallet aggregates earned awards once per user/module and redemption is atomic',async()=>{
 const {sql,post}=fixture();sql.exec("INSERT INTO coach_module_awards VALUES('new','bericht_by_gym','camp','1',5); INSERT OR IGNORE INTO coach_module_awards VALUES('new','bericht_by_gym','camp','1',5); INSERT INTO coach_module_awards VALUES('old','argument','camp','1',10); INSERT INTO coach_reward_offers VALUES('p','Probe','',5,1)");
 const prefix='/m/'+REPORT+'/pilot/';
 assert.equal((await post('new',prefix+'rewards')).body.own.balance,5);
 const id=crypto.randomUUID();assert.equal((await post('new',prefix+'reward-redeem',{offerId:'p',requestId:id})).status,200);
 assert.equal((await post('new',prefix+'reward-redeem',{offerId:'p',requestId:id})).status,200);
 assert.equal((await post('new',prefix+'reward-redeem',{offerId:'p',requestId:crypto.randomUUID()})).status,409);
 assert.equal((await post('old','/pilot/rewards')).body.own.balance,10);
 assert.equal((await post('new',prefix+'rewards')).body.own.balance,0);
});
test('Only distinct regular unassisted first drafts contribute to profile and transfer',()=>{
 const h=(event,score,extra={})=>({kind:'regular',task_id:event,event_id:event,created_at:event,assisted:0,first_draft:1,feedback:{passed:true,focus:skillId(3),competencyRatings:[{competency_id:skillId(3),points:score,quote:'Text'}]},...extra});
 const p=learningProfile([h('01',30),h('02',40),h('03',100,{kind:'adaptive'}),h('04',100,{assisted:1}),h('05',100,{first_draft:0}),h('06',80),h('07',90)])[2];
 assert.equal(p.weakEvents,2);assert.equal(p.transfer,2);assert.equal(p.score,71);assert.equal(p.evidence.length,4);assert.equal(learningProfile([])[0].score,null);
 assert.equal(taskAvailable({kind:'camp',course:1,level:2},[],{}),false);
});
test('Private report archive: immutable import, 42 regular tasks, 160 camp exercises, evidence, assessment and exam workflows',{skip:!process.env.REPORT_SEED_SQL},async()=>{
 const {db,sql,post}=fixture();const seed=readFileSync(resolve(process.env.REPORT_SEED_SQL),'utf8');
 sql.exec(seed);sql.exec(seed);const cycle=await reportDoc(db,'cycle');assert.equal(cycle.length,42);
 const camp=await reportDoc(db,'camp-index');assert.equal(new Set(camp.map(x=>x.id)).size,160);
 for(const t of cycle){assert.deepEqual(t,await reportDoc(db,'task/'+t.id));assert.ok(t.prompt&&t.materials.length);}
 const ctx=await reportContext(db,reportTask(cycle[2]),5);assert.equal(Object.values(ctx.weights).reduce((a,b)=>a+b),100);
 const evalAt=(level,points)=>validateAssessment({criteria:Object.keys(ctx.weights).map(id=>({competency_id:id,status:'beobachtet',level,points,quote:'Mika',reason:'Materialabgleich',evidence_ids:[ctx.sources[0].id],next_action:null})),overall:'Test',expert_hint:null,language_errors:[],style_suggestions:[],revision_comparison:null},ctx,'Mika stürzte.',{daily:true});
 assert.ok(evalAt(5,95).total>evalAt(2,35).total);
 const pre='/m/'+REPORT;assert.equal((await post('new',pre+'/module/open',{taskId:cycle[1].id})).status,403);
 const list=(await post('new',pre+'/pilot/school-list')).body;assert.equal(list.grade,5);const id=crypto.randomUUID();
 const start=await post('new',pre+'/pilot/school-start',{id,mode:'free',input:'text',minutes:45,topicId:list.freeTopics[0].id});assert.equal(start.status,200,JSON.stringify(start.body));assert.ok(start.body.record.task.materials.length);
 assert.equal((await post('new',pre+'/pilot/school-save',{id,rev:0,answer:'Eigener Text',plan:'Eigener Plan'})).status,200);
 assert.equal((await post('new',pre+'/pilot/school-save',{id,rev:0,answer:'Alte Fassung',plan:''})).status,409);
 assert.equal((await post('old','/pilot/school-open',{id})).status,404);
 const state={data:{'0-0':{answer:'Eigener Bericht',attempts:[],done:false,planNotes:'Meine Notizen'}},curriculumDays:{},legacy:{}};
 assert.equal((await post('new',pre+'/account/save',{state,revision:0,epoch:0})).status,200);
 const catalog=(await post('new',pre+'/pilot/school-list')).body;
 const workshop=await post('new',pre+'/pilot/school-start',{id:crypto.randomUUID(),mode:'workshop',topicId:catalog.existing[0].id,minutes:0,input:'text'});
 assert.equal(workshop.body.record.pieces[0].text,'Eigener Bericht');assert.equal(workshop.body.record.plan,'Meine Notizen');
});
test('Report route grades only the original dossier, replays without a model call and records true revisions',{skip:!process.env.REPORT_SEED_SQL},async()=>{
 const {sql,db,post}=fixture();sql.exec(readFileSync(resolve(process.env.REPORT_SEED_SQL),'utf8'));
 const {reportRoute}=await import('../backend/report-route.js');
 const user={role:'student',id:'new'},profile=await platformProfile(db,user);
 let calls=0;
 const provider=async(_env,_route,_params,_system,input)=>{
  calls++;assert.equal(input.context.grade,5);assert.match(input.context.task.materials[0].text,/Sporthalle/);
  assert.doesNotMatch(JSON.stringify(input.context.task),/Manipulierter Auftrag/);
  const observed=input.answer.includes('Beobachtung');
  const points=observed?100:10;
  return {model:'simulated',value:{criteria:input.context.targets.map(t=>({competency_id:t.id,status:'beobachtet',level:observed?5:1,points,quote:input.answer,reason:'Testbeleg',evidence_ids:[input.context.sources[0].id],next_action:null})),overall:'Testauswertung',expert_hint:null,completion:{fulfilled:observed,standard:'Testmaßstab',strength:'Text geprüft.',improve:'',question:observed?'':'Was konntest du beobachten?'},language_errors:[],style_suggestions:[],revision_comparison:null}};
 };
 const grade=answer=>reportRoute('/coach',{key:'0-0',answer,task:'Manipulierter Auftrag'},user,profile,{COACH_DB:db},(body,status=200)=>({body,status}),()=>({model:'simulated',category:'text'}),()=>({}),provider);
 const a=await grade('Das war ein Drama.');assert.equal(a.body.passed,false);
 const b=await grade('A beschreibt eine Beobachtung.');assert.equal(b.body.qualityScore,100);assert.equal(b.body.passed,true);
 const replay=await grade('A beschreibt eine Beobachtung.');assert.deepEqual(replay,b);assert.equal(calls,2);
 const prefix='/m/'+REPORT;assert.equal((await post('new',prefix+'/module/open',{taskId:'d01-2'})).status,200);
 const diagnostic=(await post('admin','/admin/detail',{userId:'new'})).body;
 assert.equal(diagnostic.history.length,2);assert.equal(diagnostic.history[0].first_draft,1);assert.equal(diagnostic.history[1].first_draft,0);
 assert.ok(diagnostic.abilities.every(x=>x.score===null));assert.equal((await post('new',prefix+'/admin/detail',{userId:'old'})).status,403);
 assert.equal((await post('new',prefix+'/pilot/school-start',{id:crypto.randomUUID(),mode:'workshop',topicId:'exam-0',input:'text',minutes:0})).status,404);
});

test('External originals, jobs and grants are isolated even for identical IDs, retries and deletes',async()=>{
 const {sql,post}=fixture()
 const id=crypto.randomUUID()
 const api=(action,p={},user='old',module=ARGUMENT)=>post(user,'/m/'+module+'/pilot/external-'+action,{id,...p})
 const bytes=Buffer.from('%PDF-1.6 test')
 const document={genre:'Erörterung',title:'Klassenzimmer',topic:'',task:'',material:'',kind:'Probeaufsatz',teacherGrade:'',points:'',notes:[],confirmed:true,incomplete:false,answer:'Ein Text.',files:[{type:'application/pdf',size:bytes.length,hashes:[createHash('sha256').update(bytes).digest('hex')]}],pages:[{role:'Schülertext',text:'Ein Text.',selfEdits:'',unclear:'',raw:'',number:1,rotation:90,file:0}]}
 assert.equal((await api('create',{document:{...document,confirmed:false}})).status,400)
 assert.equal((await api('create',{document})).status,200)
 assert.equal((await api('create',{document})).status,200)
 assert.equal((await api('create',{document:{...document,title:'Andere'}})).status,409)
 assert.equal((await api('grade',{version:0})).status,409)
 const payload={file:0,part:0,content:bytes.toString('base64')}
 assert.equal((await api('upload',{...payload,content:'bad'})).status,400)
 for(let i=0;i<2;i++)assert.equal((await api('upload',payload)).status,200)
 assert.equal((await api('file',payload)).body.content,payload.content)
 assert.equal((await api('open')).body.ready,true)
 assert.equal((await api('open',{},'new')).status,403)
 assert.equal((await api('open',{},'admin')).status,404)
 assert.equal((await api('file',payload,'admin')).status,404)
 assert.equal((await api('open',{},'admin',REPORT)).status,404)
 assert.equal((await api('open',{userId:'old'},'admin')).status,403)
 await api('delete',{},'admin')
 assert.equal((await api('open')).status,200)
 await api('delete')
 assert.equal((await api('open')).status,404)
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM coach_external_files').get().n,0)
 assert.equal(sql.prepare("SELECT revision FROM coach_progress WHERE user_id='old'").get().revision,9)
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM coach_module_awards').get().n,0)
})

test('External grading and comparison are independent, retryable and never write training data',{skip:!process.env.REPORT_SEED_SQL},async()=>{
 const {sql,post}=fixture()
 sql.exec(readFileSync(process.env.REPORT_SEED_SQL,'utf8'))
 const id=crypto.randomUUID()
 const api=(action,p={})=>post('new','/m/'+REPORT+'/pilot/external-'+action,{id,version:0,...p})
 const answer='Dann fiel das Buch ins Wasser.'
 const document={genre:'Bericht',title:'Test',topic:'',task:'Berichte.',material:'Das Buch fiel ins Wasser.',kind:'Korrigiert',teacherGrade:'Lehrernote geheim',points:'nur für Vergleich',notes:[{kind:'Randbemerkung',comment:'Anmerkung geheim',quote:'Buch',page:0}],confirmed:true,incomplete:false,answer,files:[],pages:[{role:'Schülertext',text:answer,selfEdits:'',unclear:'',raw:'Original geheim',number:1,rotation:0,file:null}]}
 const originalFetch=globalThis.fetch
 let calls=0
 globalThis.fetch=async(_,options)=>{
  calls++
  const message=JSON.parse(options.body)
  const input=JSON.parse(message.messages[1].content)
  let result
  if(message.response_format.json_schema.name==='external_comparison'){
   assert.equal(input.teacherGrade,document.teacherGrade)
   result={summary:'Unklarer Schlüssel',items:[{index:0,category:'Zustimmung',basis:'Didaktische Empfehlung',view:'Test',reason:'Konkreter Bezug',gradeLink:'Klasse 5',taskLink:'Bericht',ruleId:'',confidence:'mittel',advice:'Prüfe den Ablauf.'}]}
  }else{
   assert.doesNotMatch(options.body,/geheim|nur für Vergleich/)
   assert.equal(input.context.learner_grade,5)
   assert.equal(input.answer,answer)
   result={criteria:input.context.targets.map(t=>({competency_id:t.id,status:'beobachtet',level:4,points:80,reason:'Textbeleg',quote:'Buch',evidence_ids:[input.context.sources[0].id],next_action:'Lies erneut.'})),overall:'Test',expert_hint:null,completion:{fulfilled:true,standard:'Erfüllt',strength:'Klar.',improve:'',question:''},language_errors:[],style_suggestions:[],revision_comparison:null}
  }
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}]})
 }
 try{
  assert.equal((await api('create',{document})).status,200)
  assert.equal((await api('compare',{batch:0})).status,409)
  const grades=await Promise.all([api('grade'),api('grade')])
  assert.ok(grades.some(r=>r.status===200))
  assert.equal((await api('grade')).body.feedback.qualityScore,80)
  for(let i=0;i<2;i++)assert.equal((await api('compare',{batch:0})).body.summary,'Unklarer Schlüssel')
  assert.equal(calls,2)
  assert.equal((await api('open')).body.jobs.length,2)
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM coach_module_attempts').get().n,0)
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM coach_module_awards').get().n,0)
  await api('delete')
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM coach_external_results').get().n,0)
 }finally{globalThis.fetch=originalFetch}
})

test('Missing assignment can be supplied later, with isolated chat, file and teacher comparison', {skip:!process.env.REPORT_SEED_SQL}, async()=>{
 const {sql,post}=fixture()
 sql.exec(readFileSync(process.env.REPORT_SEED_SQL,'utf8'))
 const id=crypto.randomUUID()
 const api=(action,p={},account='new')=>post(account,'/m/'+REPORT+'/pilot/external-'+action,{id,version:0,...p})
 const answer='Der Ball rollte weiter.'
 const document={genre:'Bericht',title:'Test',topic:'',task:'',material:'',kind:'Korrigiert',teacherGrade:'Lehrernote geheim',points:'',notes:[],confirmed:true,incomplete:true,answer,files:[],pages:[{role:'Schülertext',text:answer,selfEdits:'',unclear:'',raw:answer,number:1,rotation:0,file:null}]}
 const originalFetch=globalThis.fetch
 let calls=0
 globalThis.fetch=async(_,options)=>{
  calls++
  const message=JSON.parse(options.body)
  const input=JSON.parse(message.messages[1].content)
  assert.equal(input.answer,answer)
  let result
  switch(message.response_format.json_schema.name){
   case 'external_discussion':
    assert.equal(input.quote,'Ball')
    if(input.question==='Und warum?')assert.equal(input.history[0].response,'Hinweis geheim')
    result={response:'Hinweis geheim',passage:'Erfundenes Zitat'}
    break
   case 'external_comparison':
    assert.equal(input.rubric,'Raster geheim')
    assert.equal(input.task.materials[0].text,'Ein Ball rollte.')
    result={summary:'Vergleich',items:[]}
    break
   default:
    assert.doesNotMatch(options.body,/geheim/)
    assert.equal(input.context.learner_grade,5)
    result={criteria:input.context.targets.map(t=>({competency_id:t.id,status:'beobachtet',level:4,points:80,reason:'Textbeleg',quote:'Ball',evidence_ids:[input.context.sources[0].id],next_action:'Lies erneut.'})),overall:'Test',expert_hint:null,completion:{fulfilled:true,standard:'Erfüllt',strength:'Klar.',improve:'',question:''},language_errors:[],style_suggestions:[],revision_comparison:null}
  }
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}]})
 }
 try{
  assert.equal((await api('create',{document})).status,200)
  const first=(await api('grade')).body
  assert.equal(first.feedback.qualityScore,null)
  const chat={turn:0,question:'Prüfe das bitte geheim',quote:'Ball'}
  assert.equal((await api('chat',{...chat,quote:'Fremder Text'})).status,400)
  for(let i=0;i<2;i++)assert.equal((await api('chat',chat)).body.passage,'')
  assert.equal(calls,2)
  assert.equal((await api('chat',{...chat,turn:1,question:'Und warum?'})).status,200)
  assert.equal((await api('messages')).body.messages.length,2)
  assert.equal((await api('messages',{},'admin')).status,404)
  const data=Buffer.from('%PDF-1.6 test')
  const file={type:'application/pdf',size:data.length,hashes:[createHash('sha256').update(data).digest('hex')]}
  const {slot}=(await api('attachment',{file})).body
  assert.ok(slot>=100)
  assert.equal((await api('attachment',{file})).body.slot,slot)
  const supplement={source:0,genre:'Bericht',confirmed:true,task:'Berichte.',material:'Ein Ball rollte.',rubric:'Raster geheim',complete:true,embedded:false,attachments:[slot],anchorGrade:13}
  const grade={version:1,supplement,answer}
  assert.equal((await api('grade',grade)).status,409)
  assert.equal((await api('open')).body.ready,true)
  const upload={file:slot,part:0,content:data.toString('base64')}
  assert.equal((await api('upload',upload)).status,200)
  assert.equal((await api('file',upload,'admin')).status,404)
  for(let i=0;i<2;i++)assert.equal((await api('grade',grade)).body.feedback.qualityScore,80)
  assert.equal(calls,4)
  assert.equal((await api('compare',{version:1,batch:0})).body.summary,'Vergleich')
  assert.equal((await api('messages',{version:1})).body.messages.length,0)
  assert.deepEqual((await api('result',{job:'grade-0'})).body,first)
  assert.equal((await api('delete')).status,200)
  for(const name of ['coach_external_files','coach_external_results','coach_module_awards','coach_module_attempts'])assert.equal(sql.prepare('SELECT COUNT(*) n FROM '+name).get().n,0)
 }finally{globalThis.fetch=originalFetch}
})

test('One scan for original and optional red-attenuated copy, images restricted to student input',async()=>{
 const {post}=fixture()
 const request=(p)=>post('new','/m/'+REPORT+'/pilot/external-scan',{role:'Schülertext',text:'',...p})
 const image='data:image/jpeg;base64,/9j/AA==',aid='data:image/jpeg;base64,/9j/Ag=='
 const originalFetch=globalThis.fetch
 const requests=[]
 globalThis.fetch=async(_,options)=>{
  requests.push(JSON.parse(options.body))
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({kind:'Korrigiert',text:'Lesbarer Text.',notes:[]})}}]})
 }
 try{
  assert.equal((await request({image,aid})).status,200)
  assert.equal(requests.length,1)
  assert.deepEqual(requests[0].messages[1].content.slice(1).map(entry=>entry.image_url.url),[image,aid])
  assert.match(requests[0].messages[0].content,/ursprüngliche Wort in text BEHALTEN/)
  assert.equal((await request({image})).status,200)
  assert.equal(requests[1].messages[1].content.length,2)
  assert.equal((await request({image,aid:'https://invalid.example'})).status,400)
  assert.equal((await request({image,aid,role:'Material'})).status,400)
  assert.equal((await request({text:'Ein Text.',aid})).status,400)
  assert.equal(requests.length,2)
 }finally{globalThis.fetch=originalFetch}
})

test('Uncertain teacher annotations stay out of grading, genuine gaps get feedback without an invented correction', {skip:!process.env.REPORT_SEED_SQL}, async()=>{
 const {sql,post}=fixture()
 sql.exec(readFileSync(process.env.REPORT_SEED_SQL,'utf8'))
 const doc=answer=>({genre:'Bericht',title:'Test',topic:'',task:'Berichte. Ein Ball rollte weiter.',material:'',embedded:true,kind:'Korrigiert',teacherGrade:'privat',points:'',notes:Array.from({length:96},(_,i)=>({kind:'Unklar',comment:'privat '+i,quote:'Ball',page:0})),confirmed:true,incomplete:false,answer,files:[],pages:[{role:'Schülertext',text:answer,selfEdits:'',unclear:'privat',raw:'Original privat',number:1,rotation:0,file:null}]})
 const originalFetch=globalThis.fetch
 let calls=0
 globalThis.fetch=async(_,options)=>{
  calls++
  const {context,answer}=JSON.parse(JSON.parse(options.body).messages[1].content)
  assert.doesNotMatch(options.body,/privat/)
  assert.equal(context.task.materials.length,1)
  const gap=answer.includes('[unklar]')
  const result={criteria:context.targets.map((t,i)=>({competency_id:t.id,status:'beobachtet',level:4,points:80,reason:'Textbeleg',quote:gap&&!i?'[unklar]':'Ball',evidence_ids:[context.sources[0].id],next_action:'Lies erneut.'})),overall:'Test',expert_hint:null,completion:{fulfilled:!gap,standard:'Teil',strength:'Klar.',improve:'',question:''},language_errors:gap?[{quote:'[unklar]',correction:'gerade',category:'spelling',explanation:'Test'}]:[],style_suggestions:[],revision_comparison:null}
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}]})
 }
 try{
  for(const answer of ['[unklar]','Der Ball [unklar] weiter.','Der Ball rollte weiter.']){
   const id=crypto.randomUUID()
   const api=(action,p={})=>post('new','/m/'+REPORT+'/pilot/external-'+action,{id,version:0,...p})
   const created=await api('create',{document:doc(answer)})
   if(answer==='[unklar]'){assert.equal(created.status,400);continue}
   assert.equal(created.status,200)
   const {feedback}= (await api('grade')).body
   assert.equal(feedback.qualityScore,answer.includes('[unklar]')?null:80)
   assert.equal(feedback.question,'')
   assert.equal(feedback.language.edits.length,0)
   if(answer.includes('[unklar]'))assert.equal(feedback.competencyRatings[0].status,'nicht_beurteilbar')
   assert.equal((await api('open')).body.document.notes.length,96)
  }
  assert.equal(calls,2)
 }finally{globalThis.fetch=originalFetch}
})

test('Saved reports survive cross-page quotes, isolated bad feedback and missing source material', {skip:!process.env.REPORT_SEED_SQL},async()=>{
 const {sql,post}=fixture()
 sql.exec(readFileSync(process.env.REPORT_SEED_SQL,'utf8'))
 const id=crypto.randomUUID()
 const api=(action,p={})=>post('new','/m/'+REPORT+'/pilot/external-'+action,{id,version:0,...p})
 const texts=['Der Ball fiel in den','Fluss. Dann kam das Boot.']
 const answer=texts.join('\n\n')
 const document={genre:'Bericht',title:'Probe',topic:'',task:'',material:'',kind:'Korrigiert',teacherGrade:'privat',points:'',notes:[{page:0,kind:'Zeichen',comment:'Smiley privat',quote:''}],confirmed:true,incomplete:false,answer,files:[],pages:texts.map((text,i)=>({role:'Schülertext',text,selfEdits:'',unclear:'',raw:text,number:i+1,rotation:0,file:null}))}
 const originalFetch=globalThis.fetch
 let calls=0
 globalThis.fetch=async(_,options)=>{
  calls++
  const {context}=JSON.parse(JSON.parse(options.body).messages[1].content)
  assert.doesNotMatch(options.body,/privat/)
  const result={criteria:context.targets.map(t=>({competency_id:t.id,status:'beobachtet',level:4,points:80,reason:'Textbeleg',quote:'in den Fluss.',evidence_ids:[context.sources[0].id],next_action:'Lies erneut.'})),overall:'Test',expert_hint:null,completion:{fulfilled:false,standard:'Teil',strength:'Klar.',improve:'',question:''},language_errors:[{quote:'Dann kam',correction:'Dann kam auch',category:'expression',explanation:'Test'},{quote:'ausgedacht',correction:'X',category:'grammar',explanation:'Test'}],style_suggestions:[],revision_comparison:null}
  result.criteria[5].quote='nicht enthalten'
  result.criteria[6].evidence_ids=[]
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}]})
 }
 try{
  assert.equal((await api('create',{document})).status,200)
  const r=await api('grade')
  assert.equal(r.status,200,r.body.error)
  const f=r.body.feedback
  assert.equal(f.qualityScore,null)
  assert.equal(f.competencyRatings[3].quote,'in den\n\nFluss.')
  assert.equal(f.competencyRatings[5].points,null)
  assert.equal(f.competencyRatings[6].points,null)
  assert.equal(f.language.edits.length,1)
  assert.ok(f.reviewNotice)
  assert.equal((await api('grade')).status,200)
  assert.equal(calls,1)
 }finally{globalThis.fetch=originalFetch}
})

test('A failed grade leaves the saved essay retryable without another scan or teacher data', {skip:!process.env.REPORT_SEED_SQL},async()=>{
 const {sql,post}=fixture()
 sql.exec(readFileSync(process.env.REPORT_SEED_SQL,'utf8'))
 const id=crypto.randomUUID()
 const api=(action,p={})=>post('new','/m/'+REPORT+'/pilot/external-'+action,{id,version:0,...p})
 const answer='Der Ball rollte weiter.'
 const page=(role,text)=>({role,text,raw:text,number:1,rotation:0,file:null,selfEdits:'',unclear:''})
 const document={genre:'Bericht',title:'Test',topic:'',task:'',material:'',kind:'Korrigiert',teacherGrade:'privat',points:'',notes:[],confirmed:true,incomplete:false,answer,files:[],pages:[page('Schreibplan','Vorarbeit privat'),page('Schülertext',answer)]}
 const originalFetch=globalThis.fetch
 let calls=0
 globalThis.fetch=async(_,options)=>{
  calls++
  const {context,answer:text}=JSON.parse(JSON.parse(options.body).messages[1].content)
  assert.equal(text,answer)
  assert.doesNotMatch(options.body,/privat/)
  if(calls===1)return new Response('private response body',{status:429})
  const result={criteria:context.targets.map(t=>({competency_id:t.id,status:'beobachtet',level:4,points:80,reason:'Textbeleg',quote:'Ball',evidence_ids:[context.sources[0].id],next_action:null})),overall:'Test',expert_hint:null,completion:{fulfilled:false,standard:'',strength:'',improve:'',question:''},language_errors:[],style_suggestions:[],revision_comparison:null}
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(result)}}]})
 }
 try{
  assert.equal((await api('create',{document})).status,200)
  const failed=await api('grade')
  assert.equal(failed.body.code,'KI-LIMIT')
  assert.doesNotMatch(failed.body.error,/Einrichtung|privat/)
  const saved=(await api('open')).body
  assert.equal(saved.jobs.length,0)
  assert.deepEqual(saved.document,document)
  const again=await api('grade')
  assert.equal(again.status,200)
  assert.equal(again.body.feedback.qualityScore,null)
  assert.equal(again.body.feedback.overall,'Test')
  assert.equal((await api('open')).body.jobs.length,1)
  assert.equal(calls,2)
 }finally{globalThis.fetch=originalFetch}
})
