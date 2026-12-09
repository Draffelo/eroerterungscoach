import {ARGUMENT,REPORT,platformProfile,targetGrade,moduleCatalog,moduleState,moduleAccount,configOk} from './writing-modules.js';
import {attempts,learningProfile} from './report-learning.js';
const encoder=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const randomHex=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
async function digest(s){return hex(await crypto.subtle.digest('SHA-256',encoder.encode(s)))}
async function passwordHash(password,salt){
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),iterations:100000,hash:'SHA-256'},key,256));
}
function equal(a,b){const x=encoder.encode(a),y=encoder.encode(b);return x.length===y.length&&crypto.subtle.timingSafeEqual(x,y)}
const validUser=v=>typeof v==='string'&&/^[a-z0-9._-]{3,32}$/.test(v);
const validPassword=v=>typeof v==='string'&&v.length>=12&&v.length<=128;
const validImageId=v=>typeof v==='string'&&(/^(?:draft|attempt)-\d{1,2}-[0-2]-[a-zA-Z0-9-]{1,80}$/.test(v)||/^personal-\d{4}-\d{2}-\d{2}-[a-f0-9-]{36}$/i.test(v));
const safeUser=u=>({id:u.id,username:u.username,displayName:u.display_name,role:u.role});
async function makeUser(db,p,role){
 const username=String(p.username||'').trim().toLowerCase(),name=String(p.displayName||'').trim();
 if(!validUser(username)||!validPassword(p.password)||!name||name.length>60)throw Error('Benutzername 3–32 Zeichen (a-z, Ziffern, ._-), Anzeigename und Passwort mit mindestens 12 Zeichen erforderlich.');
 const id=crypto.randomUUID(),salt=randomHex(24),hash=await passwordHash(p.password,salt);
 const insert=role==='admin'?"INSERT INTO coach_users(id,username,display_name,role,salt,password_hash) SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM coach_users WHERE role='admin')":"INSERT INTO coach_users(id,username,display_name,role,salt,password_hash) VALUES(?,?,?,?,?,?)";
 const result=await db.prepare(insert).bind(id,username,name,role,salt,hash).run();
 if(!result.meta.changes)throw Error('Ein Admin ist bereits eingerichtet.');
 await db.prepare('INSERT OR IGNORE INTO coach_progress(user_id) VALUES(?)').bind(id).run();
 return {id,username,displayName:name,role};
}
export async function sessionUser(req,env){
 const auth=req.headers.get('Authorization')||'';if(!/^Bearer [a-f0-9]{64}$/.test(auth)||!env.COACH_DB)return null;
 return env.COACH_DB.prepare('SELECT u.id,u.username,u.display_name,u.role FROM coach_sessions s JOIN coach_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(await digest(auth.slice(7)),Date.now()).first();
}
async function stateRow(db,id){await db.prepare('INSERT OR IGNORE INTO coach_progress(user_id) VALUES(?)').bind(id).run();return db.prepare('SELECT state_json,revision,epoch,updated_at FROM coach_progress WHERE user_id=?').bind(id).first()}
function parseState(row){return {state:JSON.parse(row.state_json),revision:row.revision,epoch:row.epoch,updatedAt:row.updated_at}}
function validState(s){
 if(!s||typeof s!=='object'||Array.isArray(s)||!s.data||typeof s.data!=='object'||Array.isArray(s.data)||!s.curriculumDays||typeof s.curriculumDays!=='object')return false;
 if(Object.keys(s.data).length>42||Object.keys(s.curriculumDays).length>14)return false;
 return Object.entries(s.data).every(([k,v])=>/^(?:[0-9]|1[0-3])-[0-2]$/.test(k)&&v&&typeof v.answer==='string'&&v.answer.length<=6000&&(v.planNotes===undefined||typeof v.planNotes==='string'&&v.planNotes.length<=10000)&&(v.helpUsed===undefined||typeof v.helpUsed==='boolean')&&(v.helpUsedAt===undefined||typeof v.helpUsedAt==='string'&&v.helpUsedAt.length<=40&&Number.isFinite(Date.parse(v.helpUsedAt)))&&(v.revisionDraft===undefined||typeof v.revisionDraft==='string'&&v.revisionDraft.length<=6000)&&(v.revisionOutcome===undefined||v.revisionOutcome&&typeof v.revisionOutcome.accepted==='boolean'&&typeof v.revisionOutcome.message==='string'&&v.revisionOutcome.message.length<=1000)&&Array.isArray(v.attempts)&&v.attempts.length<=30&&(v.archivedAttempts===undefined||Array.isArray(v.archivedAttempts)&&v.archivedAttempts.length<=300)&&typeof v.done==='boolean')&&Object.entries(s.curriculumDays).every(([k,v])=>/^(?:[0-9]|1[0-3])$/.test(k)&&['legacy','new'].includes(v));
}
export async function accountRoute(req,env,path,reply,activeModule=ARGUMENT){
 if(!env.COACH_DB)return reply({error:'Nutzerverwaltung noch nicht eingerichtet. D1-Bindung COACH_DB fehlt.'},503);
 const db=env.COACH_DB;
 try{
 if(path==='/account/status'){const admin=await db.prepare("SELECT id FROM coach_users WHERE role='admin' LIMIT 1").first();return reply({setupRequired:!admin})}
 const cap=path==='/account/image-put'?1950000:['/account/save','/account/admin-training-save'].includes(path)?1800000:20000;
 if(Number(req.headers.get('Content-Length'))>cap)return reply({error:'Anfrage zu groß.'},413);
 const raw=await req.text();if(raw.length>cap)return reply({error:'Anfrage zu groß.'},413);
 let p;try{p=JSON.parse(raw||'{}')}catch{return reply({error:'Ungültige Anfrage.'},400)}
 if(!p||typeof p!=='object'||Array.isArray(p))return reply({error:'Ungültige Anfrage.'},400);
 if(path==='/account/setup'||path==='/account/login'){
  if(!env.COACH_LIMIT)return reply({error:'Anmeldeschutz fehlt.'},503);
  const limit=await env.COACH_LIMIT.limit({key:'login:'+String(req.headers.get('CF-Connecting-IP')||'unknown')});if(!limit.success)return reply({error:'Zu viele Anmeldeversuche.'},429);
  if(path==='/account/setup'){
   if(!env.COACH_ADMIN_SETUP||env.COACH_ADMIN_SETUP.length<24||typeof p.setupCode!=='string'||!equal(p.setupCode,env.COACH_ADMIN_SETUP))return reply({error:'Einrichtungscode falsch.'},403);
   const admin=await db.prepare("SELECT id FROM coach_users WHERE role='admin' LIMIT 1").first();if(admin)return reply({error:'Admin bereits eingerichtet.'},409);
   await makeUser(db,p,'admin');return reply({ok:true});
  }
  const username=String(p.username||'').trim().toLowerCase();if(!validUser(username)||!validPassword(p.password))return reply({error:'Benutzername oder Passwort falsch.'},401);
  const user=await db.prepare('SELECT * FROM coach_users WHERE username=?').bind(username).first();
  const hash=await passwordHash(p.password,user?.salt||'dummy-salt-for-missing-user');if(!user||!equal(hash,user.password_hash))return reply({error:'Benutzername oder Passwort falsch.'},401);
  const token=randomHex(32);
  await db.batch([db.prepare('DELETE FROM coach_sessions WHERE expires_at<=?').bind(Date.now()),db.prepare('INSERT INTO coach_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(await digest(token),user.id,Date.now()+12*3600*1000)]);
  const profile=await platformProfile(db,user);
  const active=profile.modules.includes(p.moduleId)?p.moduleId:profile.defaultModule;
  return reply({token,user:safeUser(user),profile,moduleCatalog:moduleCatalog(profile.modules),activeModule:active,...parseState(await moduleState(db,user.id,active))});
 }
 const user=await sessionUser(req,env);if(!user)return reply({error:'Bitte erneut anmelden.'},401);
 if(path==='/account/logout'){await db.prepare('DELETE FROM coach_sessions WHERE token_hash=?').bind(await digest(req.headers.get('Authorization').slice(7))).run();return reply({ok:true})}
 if(path==='/account/resume'){
  const profile=await platformProfile(db,user);
  if(!profile.modules.includes(activeModule))return reply({error:'Modul nicht freigegeben.'},403);
  return reply({user:safeUser(user),profile,moduleCatalog:moduleCatalog(profile.modules),activeModule,...parseState(await moduleState(db,user.id,activeModule))});
 }
 if(path==='/account/student-profile')return reply({profile:await platformProfile(db,user)});
 if(['/account/state','/account/save','/account/admin-training-save','/account/image-get','/account/image-put'].includes(path)){
   const active=activeModule;
   const prof=await platformProfile(db,user);
   if(!prof.modules.includes(active))return reply({error:'Schreibmodul nicht freigegeben.'},403);
   if(active!==ARGUMENT)return moduleAccount(db,user,active,path,p,reply,validState,validImageId);
 }
 if(path==='/account/state')return reply(parseState(await stateRow(db,user.id)));
 if(path==='/account/save'||path==='/account/admin-training-save'){
  if(path==='/account/admin-training-save'&&user.role!=='admin')return reply({error:'Kein Zugriff.'},403);
  if(!validState(p.state)||!Number.isInteger(p.revision)||!Number.isInteger(p.epoch))return reply({error:'Ungültiger Lernstand.'},400);
  let next=p.state;
  if(user.role==='admin'){const row=await stateRow(db,user.id);const stored=JSON.parse(row.state_json||'{}');next={...stored,data:p.state.data,curriculumDays:p.state.curriculumDays,legacy:p.state.legacy||{}};}
  const serialized=JSON.stringify(next);if(encoder.encode(serialized).length>1700000)return reply({error:'Lernstand zu groß. Bitte exportieren.'},413);
  const res=await db.prepare('UPDATE coach_progress SET state_json=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND revision=? AND epoch=?').bind(serialized,user.id,p.revision,p.epoch).run();
  if(!res.meta.changes)return reply({error:'Lernstand wurde auf einem anderen Gerät geändert oder zurückgesetzt. Bitte neu anmelden.'},409);
  return reply({revision:p.revision+1,epoch:p.epoch});
 }
 if(path==='/account/image-get'){
  if(!validImageId(p.id))return reply({error:'Ungültige Bild-ID.'},400);
  const row=await db.prepare('SELECT image_data FROM coach_images WHERE user_id=? AND image_id=?').bind(user.id,p.id).first();return reply({image:row?.image_data||null});
 }
 if(path==='/account/image-put'){
  if(!validImageId(p.id)||!Number.isInteger(p.epoch)||(p.image!==null&&(typeof p.image!=='string'||p.image.length>1900000||!/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.image))))return reply({error:'Ungültiges Bild.'},400);
  const q=p.image===null?db.prepare('DELETE FROM coach_images WHERE user_id=? AND image_id=? AND EXISTS (SELECT 1 FROM coach_progress WHERE user_id=? AND epoch=?)').bind(user.id,p.id,user.id,p.epoch):db.prepare('INSERT INTO coach_images(user_id,image_id,image_data) SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM coach_progress WHERE user_id=? AND epoch=?) ON CONFLICT(user_id,image_id) DO UPDATE SET image_data=excluded.image_data').bind(user.id,p.id,p.image,user.id,p.epoch);
  await q.run();const row=await stateRow(db,user.id);if(row.epoch!==p.epoch)return reply({error:'Lernstand wurde zurückgesetzt. Bitte neu anmelden.'},409);return reply({ok:true});
 }
 if(!path.startsWith('/admin/')||user.role!=='admin')return reply({error:'Kein Zugriff.'},403);
 if(path==='/admin/models'){
  const keys=['help','planning','text','photo','ink','essay','test'];
  const allowed=new Set(['gpt-6-luna','gpt-6.1-terra','gpt-6.2-sol','gpt-6.2-astra','gpt-4.1-mini']);
  const row=await stateRow(db,user.id);
  if(p.models===undefined)return reply({models:JSON.parse(row.state_json||'{}').modelSettings||null});
  if(!p.models||typeof p.models!=='object'||Object.keys(p.models).length!==keys.length||keys.some(k=>!Object.hasOwn(p.models,k)||!allowed.has(p.models[k])))return reply({error:'Ungültige Modellauswahl.'},400);
  const state=JSON.parse(row.state_json||'{}');state.modelSettings=Object.fromEntries(keys.map(k=>[k,p.models[k]]));
  const result=await db.prepare('UPDATE coach_progress SET state_json=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND revision=?').bind(JSON.stringify(state),user.id,row.revision).run();
  if(!result.meta.changes)return reply({error:'Einstellungen wurden gleichzeitig geändert. Bitte erneut öffnen.'},409);
  return reply({models:state.modelSettings,revision:row.revision+1});
 }
 if(path==='/admin/users'){
  const rows=await db.prepare("SELECT u.id,u.username,u.display_name,u.role,w.modules,CASE WHEN w.default_module='bericht_by_gym' THEN r.state_json ELSE p.state_json END AS state_json,CASE WHEN w.default_module='bericht_by_gym' THEN r.updated_at ELSE p.updated_at END AS updated_at FROM coach_users u LEFT JOIN coach_progress p ON p.user_id=u.id LEFT JOIN coach_writing_profiles w ON w.user_id=u.id LEFT JOIN coach_module_progress r ON r.user_id=u.id AND r.module=w.default_module WHERE u.role='student' ORDER BY u.username").all();
  return reply({users:rows.results.map(u=>{const s=JSON.parse(u.state_json||'{}'),entries=Object.values(s.data||{});return {...safeUser(u),modules:JSON.parse(u.modules||'[]'),completed:entries.filter(e=>e.done&&e.attempts?.at(-1)?.feedback?.passed===true).length,attempts:entries.reduce((n,e)=>n+(e.attempts?.length||0)+(e.archivedAttempts?.length||0),0),updatedAt:u.updated_at}})});
 }
 if(path==='/admin/create'){const u=await makeUser(db,p,'student');return reply({user:u})}
 const ownHistory=['/admin/detail','/admin/image-get'].includes(path)&&p.userId===user.id;
 const target=await db.prepare(ownHistory?"SELECT id,username,display_name,role FROM coach_users WHERE id=? AND role='admin'":"SELECT id,username,display_name,role FROM coach_users WHERE id=? AND role='student'").bind(String(p.userId||'')).first();if(!target)return reply({error:'Nutzer nicht gefunden.'},404);
 if(path==='/admin/image-get'){
  if(!validImageId(p.id)||!p.id.startsWith('attempt-'))return reply({error:'Ungültige Bild-ID.'},400);
  const state=JSON.parse((await stateRow(db,target.id)).state_json||'{}');
  if(!Object.values(state.data||{}).some(e=>[...(e.archivedAttempts||[]),...(e.attempts||[])].some(a=>a.imageId===p.id)))return reply({error:'Einsendung nicht gefunden.'},404);
  const row=await db.prepare('SELECT image_data FROM coach_images WHERE user_id=? AND image_id=?').bind(target.id,p.id).first();return reply({image:row?.image_data||null});
 }
 if(path==='/admin/student-profile'){
  const old=await platformProfile(db,target);
  if(p.profile===undefined)return reply({profile:old});
  const v={...old,...p.profile};
  if(!configOk(v))return reply({error:'Klassenstufe, Module, Start und Anzahl prüfen.'},400);
  const ops=[db.prepare('UPDATE coach_writing_profiles SET grade=?,difficulty=?,modules=?,default_module=?,starts_on=?,daily_count=? WHERE user_id=?').bind(v.grade,v.difficulty,JSON.stringify(v.modules),v.defaultModule,v.startsOn,v.dailyCount,target.id)];
  if(v.modules.includes(ARGUMENT))ops.push(db.prepare('INSERT INTO coach_student_profiles(user_id,grade,difficulty) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET grade=excluded.grade,difficulty=excluded.difficulty').bind(target.id,targetGrade(ARGUMENT,v.grade),v.difficulty));
  await db.batch(ops);return reply({profile:v});
 }
 if(path==='/admin/detail'){
  const profile=await platformProfile(db,target);
  const scope=p.moduleId||profile.defaultModule;
  if(!profile.modules.includes(scope))return reply({error:'Modul nicht freigeschaltet.'},403);
  const state=parseState(await moduleState(db,target.id,scope));
  const history=scope===REPORT?await attempts(db,target.id):[];
  return reply({user:safeUser(target),module:scope,available:profile.modules,...state,...(scope===REPORT?{abilities:learningProfile(history),history}:{})});
 }
 if(path==='/admin/reset'){
  if(p.confirm!==target.username)return reply({error:'Bestätigung fehlt.'},400);
  const row=await stateRow(db,target.id),state=JSON.parse(row.state_json||'{}');
  if(p.scope==='all'){const res=await db.batch([db.prepare("UPDATE coach_progress SET state_json='{}',revision=revision+1,epoch=epoch+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=?").bind(target.id),db.prepare('DELETE FROM coach_images WHERE user_id=?').bind(target.id),db.prepare("DELETE FROM coach_language_course_attempts WHERE user_id=? AND course_id IN ('bayern-historical-v1','school-essay-v1')").bind(target.id),db.prepare('DELETE FROM coach_sessions WHERE user_id=?').bind(target.id)]);return reply({ok:true})}
  if(!Number.isInteger(p.day)||p.day<0||p.day>13)return reply({error:'Ungültiger Tag.'},400);
  const day=p.day;for(const k of Object.keys(state.data||{}))if(Number(k.split('-')[0])>=day)delete state.data[k];for(const k of Object.keys(state.curriculumDays||{}))if(Number(k)>=day)delete state.curriculumDays[k];
  const next=JSON.stringify(state);const ops=[db.prepare('UPDATE coach_progress SET state_json=?,revision=revision+1,epoch=epoch+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND revision=?').bind(next,target.id,row.revision)];
  for(let d=day;d<14;d++)ops.push(db.prepare('DELETE FROM coach_images WHERE user_id=? AND (image_id LIKE ? OR image_id LIKE ?) AND EXISTS (SELECT 1 FROM coach_progress WHERE user_id=? AND revision=? AND epoch=?)').bind(target.id,'draft-'+d+'-%','attempt-'+d+'-%',target.id,row.revision+1,row.epoch+1));
  for(let d=day;d<14;d++)ops.push(db.prepare("DELETE FROM coach_language_course_attempts WHERE user_id=? AND course_id='bayern-historical-v1' AND stage_id LIKE ? AND EXISTS (SELECT 1 FROM coach_progress WHERE user_id=? AND revision=? AND epoch=?)").bind(target.id,d+'-%',target.id,row.revision+1,row.epoch+1));
  ops.push(db.prepare('DELETE FROM coach_sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM coach_progress WHERE user_id=? AND epoch=?)').bind(target.id,target.id,row.epoch+1));
  const result=await db.batch(ops);if(!result[0].meta.changes)return reply({error:'Lernstand wurde gerade geändert. Bitte erneut versuchen.'},409);return reply({ok:true});
 }
 if(path==='/admin/password'){
  if(p.confirm!==target.username||!validPassword(p.password))return reply({error:'Bestätigung und Passwort mit mindestens 12 Zeichen erforderlich.'},400);
  const salt=randomHex(24),hash=await passwordHash(p.password,salt);
  await db.batch([db.prepare('UPDATE coach_users SET salt=?,password_hash=? WHERE id=?').bind(salt,hash,target.id),db.prepare('DELETE FROM coach_sessions WHERE user_id=?').bind(target.id)]);return reply({ok:true});
 }
 return reply({error:'Unbekannte Aktion.'},404);
 }catch(e){if(String(e.message).includes('UNIQUE'))return reply({error:'Benutzername bereits vergeben.'},409);return reply({error:'Aktion fehlgeschlagen. Datenbank und Eingaben prüfen.'},500)}
}
