import {canUseLearning,courses} from './language-course.js';
export const COINS_PER_EXERCISE=5;
export const COLLECTIBLES=Object.freeze([{"id":"feather","title":"Schreibfeder","icon":"🪶","cost":10,"set":"Schreibatelier","description":"Der Beginn deiner Sammlung."},{"id":"scroll","title":"Schriftrolle","icon":"📜","cost":20,"set":"Schreibatelier","description":"Für deine besten Geschichten."},{"id":"ink","title":"Tintenfass","icon":"🖋️","cost":35,"set":"Schreibatelier","description":"Ein Klassiker des Schreibens."},{"id":"book","title":"Goldenes Buch","icon":"📚","cost":60,"set":"Schreibatelier","description":"Das Schmuckstück des Ateliers."},{"id":"compass","title":"Kompass","icon":"🧭","cost":10,"set":"Entdecker","description":"Für neue Ideen."},{"id":"lens","title":"Detektivlupe","icon":"🔎","cost":20,"set":"Entdecker","description":"Für genaue Beobachtungen."},{"id":"crystal","title":"Kristall","icon":"💎","cost":40,"set":"Entdecker","description":"Ein besonderer Fund."},{"id":"dragon","title":"Schreibdrache","icon":"🐉","cost":75,"set":"Entdecker","description":"Ein Begleiter für deine Schreibabenteuer."}]);
const collectiblePrefix='digital-v1:';
const earnedSql="SELECT COALESCE(SUM(CASE WHEN course_id='adaptive-attempt-v1' THEN 10 ELSE 5 END),0) + (SELECT COALESCE(SUM(coins),0) FROM coach_module_awards WHERE user_id=?) AS earned FROM (SELECT DISTINCT course_id,stage_id FROM coach_language_course_attempts WHERE user_id=? AND course_id IN ("+[...Object.keys(courses),'adaptive-attempt-v1'].map(id=>"'"+id+"'").join(',')+") AND json_extract(feedback_json,'$.achieved')=1)";
const spentSql="SELECT COALESCE(SUM(cost),0) AS spent FROM coach_reward_requests WHERE user_id=? AND status IN ('pending','fulfilled')";
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
async function wallet(db,id){const [e,s]=await Promise.all([db.prepare(earnedSql).bind(id,id).first(),db.prepare(spentSql).bind(id).first()]);return {earned:e?.earned||0,spent:s?.spent||0,balance:(e?.earned||0)-(s?.spent||0)}}
export async function rewardRoute(path,p,user,env,reply){
 if(!canUseLearning(user))return reply({error:'Lernbereich nicht freigegeben.'},403);
 const db=env.COACH_DB,admin=user.role==='admin';
 try{
  if(path==='/pilot/rewards'){
   const own=await wallet(db,user.id);
   const offers=(await db.prepare('SELECT id,title,description,cost,active FROM coach_reward_offers WHERE active=1 OR ?=1 ORDER BY cost,title').bind(admin?1:0).all()).results;
   const target=admin?await db.prepare("SELECT id FROM coach_users WHERE role='student' AND (? IS NULL OR id=?) ORDER BY created_at,id LIMIT 1").bind(p.userId||null,p.userId||null).first():user;
   const requests=target?(await db.prepare('SELECT id,title,cost,status,created_at FROM coach_reward_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(target.id).all()).results:[];
   const students=admin?(await db.prepare("SELECT id,display_name FROM coach_users WHERE role='student' ORDER BY created_at,id").all()).results:[];
   const owned=target?(await db.prepare("SELECT offer_id FROM coach_reward_requests WHERE user_id=? AND status='fulfilled' AND offer_id LIKE 'digital-v1:%'").bind(target.id).all()).results.map(x=>x.offer_id.slice(collectiblePrefix.length)):[];
   return reply({own,offers,requests:requests.filter(q=>!q.id.startsWith(collectiblePrefix)),students,studentId:target?.id,studentWallet:admin&&target?await wallet(db,target.id):null,coinsPerExercise:COINS_PER_EXERCISE,collectibles:COLLECTIBLES,owned});
  }
  if(path==='/pilot/reward-collectible'&&!admin){
   const item=COLLECTIBLES.find(x=>x.id===p.itemId);
   if(!item)return reply({error:'Sammelgegenstand nicht verfügbar.'},400);
   const id=collectiblePrefix+user.id+':'+item.id,offerId=collectiblePrefix+item.id;
   const old=await db.prepare("SELECT id FROM coach_reward_requests WHERE id=? AND user_id=? AND status='fulfilled'").bind(id,user.id).first();
   if(old)return reply({ok:true,...await wallet(db,user.id)});
   // Existing ledger; fixed server price and one unique purchase per user and item.
   const sql="INSERT OR IGNORE INTO coach_reward_requests(id,user_id,offer_id,title,cost,status,created_at) SELECT ?,?,?,?,?,'fulfilled',? WHERE ?<=("+earnedSql+")-("+spentSql+")";
   const result=await db.prepare(sql).bind(id,user.id,offerId,item.title,item.cost,new Date().toISOString(),item.cost,user.id,user.id,user.id).run();
   if(!result.meta.changes){
    const duplicate=await db.prepare("SELECT id FROM coach_reward_requests WHERE id=? AND user_id=? AND status='fulfilled'").bind(id,user.id).first();
    if(!duplicate)return reply({error:'Nicht genügend Münzen.'},409);
   }
   return reply({ok:true,...await wallet(db,user.id)});
  }
  if(path==='/pilot/reward-add'&&admin){
   if(!text(p.title,100)||typeof p.description!=='string'||p.description.length>300||!Number.isInteger(p.cost)||p.cost<1||p.cost>10000)return reply({error:'Bitte Titel und ganzzahligen Münzpreis angeben.'},400);
   await db.prepare('INSERT INTO coach_reward_offers(id,title,description,cost,active) VALUES(?,?,?,?,1)').bind(crypto.randomUUID(),p.title.trim(),p.description.trim(),p.cost).run();return reply({ok:true});
  }
  if(path==='/pilot/reward-disable'&&admin){await db.prepare('UPDATE coach_reward_offers SET active=0 WHERE id=?').bind(String(p.offerId||'')).run();return reply({ok:true})}
  if(path==='/pilot/reward-decide'&&admin){
   if(!['fulfilled','cancelled'].includes(p.status))return reply({error:'Ungültige Entscheidung.'},400);
   const r=await db.prepare("UPDATE coach_reward_requests SET status=? WHERE id=? AND status='pending' AND user_id IN (SELECT id FROM coach_users WHERE role='student')").bind(p.status,String(p.requestId||'')).run();
   return r.meta.changes?reply({ok:true}):reply({error:'Anfrage bereits bearbeitet oder nicht gefunden.'},409);
  }
  if(path==='/pilot/reward-redeem'&&!admin){
   if(!text(p.offerId,80)||typeof p.requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(p.requestId))return reply({error:'Ungültige Einlösung.'},400);
   const old=await db.prepare('SELECT offer_id FROM coach_reward_requests WHERE id=? AND user_id=?').bind(p.requestId,user.id).first();
   if(old)return old.offer_id===p.offerId?reply({ok:true,...await wallet(db,user.id)}):reply({error:'Anfrage-ID bereits verwendet.'},409);
   // One atomic statement, so concurrent redemptions cannot overspend.
   const sql="INSERT OR IGNORE INTO coach_reward_requests(id,user_id,offer_id,title,cost,status,created_at) SELECT ?,?,o.id,o.title,o.cost,'pending',? FROM coach_reward_offers o WHERE o.id=? AND o.active=1 AND o.cost<=("+earnedSql+")-("+spentSql+")";
   const r=await db.prepare(sql).bind(p.requestId,user.id,new Date().toISOString(),p.offerId,user.id,user.id,user.id).run();
   if(!r.meta.changes)return reply({error:'Nicht genügend Münzen oder Belohnung nicht verfügbar.'},409);
   return reply({ok:true,...await wallet(db,user.id)});
  }
  return reply({error:'Keine Berechtigung für diese Aktion.'},403);
 }catch(e){if(/no such table/i.test(String(e.message)))return reply({error:'Münzshop noch nicht eingerichtet (Migration 0004 fehlt).'},503);return reply({error:'Münzkonto: '+String(e.message).slice(0,200)},502)}
}
