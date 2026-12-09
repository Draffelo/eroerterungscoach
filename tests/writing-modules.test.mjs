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
 for(const n of mig.slice(0,-1))sql.exec(migration(n));
 sql.exec("INSERT INTO coach_users(id,username,display_name,role,salt,password_hash) VALUES ('old','older','A','student','x','x'),('new','junior','B','student','x','x'),('admin','admin','C','admin','x','x'); INSERT INTO coach_student_profiles(user_id,grade,difficulty) VALUES('old',10,'grade'); INSERT INTO coach_progress(user_id,state_json,revision,epoch) VALUES('old','{\"marker\":42}',9,3); INSERT INTO coach_images VALUES('old','attempt-1-0-a','original');");
 sql.exec(migration(mig.at(-1)));
 sql.exec("UPDATE coach_writing_profiles SET grade=5,modules='[\"bericht_by_gym\"]',default_module='bericht_by_gym' WHERE user_id='new'");
 sql.exec(migration(mig.at(-1)));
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
