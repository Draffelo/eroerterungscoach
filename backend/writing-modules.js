export const ARGUMENT = 'argument';
export const REPORT = 'bericht_by_gym';
export const modules = Object.freeze({
  [ARGUMENT]: {name:'ErörterungsCoach',grades:[8,9,10,11,12,13],knowledge:'2.0.0',assessment:'bayern-2.0.0-pilot2',plan:'gliederung',curriculum:'daily-curriculum',courses:'language-course',training:{days:14,perDay:3},interfaceTitle:'ErörterungsCoach'},
  [REPORT]: {name:'BerichteCoach',grades:[5,6,7],knowledge:'1.0.0',assessment:'bayern-bericht-1.0.0',plan:'reporter',curriculum:'report-cycle-v1',courses:'report-camp-v1',training:{days:14,perDay:3},interfaceTitle:'Reporter-Akademie'}
});
// A grant can span school stages. Keep the actual grade on the account.
export function targetGrade(module,grade){
 const supported=modules[module].grades;
 return Number.isInteger(grade)?Math.min(supported.at(-1),Math.max(supported[0],grade)):null;
}
export async function platformProfile(db,user) {
  if(user.role==='admin')return {modules:Object.keys(modules),defaultModule:ARGUMENT,grade:5,difficulty:'grade',startsOn:null,dailyCount:3};
  const r=await db.prepare('SELECT * FROM coach_writing_profiles WHERE user_id=?').bind(user.id).first();
  if(!r)throw Error('Modulprofil fehlt. Migration 0007 prüfen.');
  return {modules:JSON.parse(r.modules),defaultModule:r.default_module,grade:r.grade,difficulty:r.difficulty,startsOn:r.starts_on,dailyCount:r.daily_count};
}
export function moduleCatalog(grants){
 return Object.fromEntries(grants.map(id=>[id,modules[id]]));
}
export function configOk(v) {
  return v && Number.isInteger(v.grade) && v.grade>=5 && v.grade<=13 && ['grade','advanced','adaptive'].includes(v.difficulty) &&
    Array.isArray(v.modules) && v.modules.length>0 && new Set(v.modules).size===v.modules.length &&
    v.modules.every(m=>Object.hasOwn(modules,m)) && v.modules.includes(v.defaultModule) &&
    (v.startsOn===null || typeof v.startsOn==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v.startsOn) && Number.isFinite(Date.parse(v.startsOn)) && new Date(v.startsOn).toISOString().slice(0,10)===v.startsOn) &&
    Number.isInteger(v.dailyCount) && v.dailyCount>=1 && v.dailyCount<=3;
}
export async function moduleState(db,id,module){
  if(module===ARGUMENT)return db.prepare('SELECT state_json,revision,epoch,updated_at FROM coach_progress WHERE user_id=?').bind(id).first();
  await db.prepare('INSERT OR IGNORE INTO coach_module_progress(user_id,module) VALUES(?,?)').bind(id,module).run();
  return db.prepare('SELECT state_json,revision,epoch,updated_at FROM coach_module_progress WHERE user_id=? AND module=?').bind(id,module).first();
}
export async function moduleAccount(db,user,module,path,p,reply,validState,validImageId){
  const row=await moduleState(db,user.id,module);
  if(path==='/account/state')return reply({state:JSON.parse(row.state_json),revision:row.revision,epoch:row.epoch});
  if(['/account/save','/account/admin-training-save'].includes(path)){
    if(path.endsWith('admin-training-save')&&user.role!=='admin')return reply({error:'Kein Zugriff.'},403);
    if(!validState(p.state)||JSON.stringify(p.state).length>1700000)return reply({error:'Ungültiger Lernstand.'},400);
    const r=await db.prepare('UPDATE coach_module_progress SET state_json=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND module=? AND revision=? AND epoch=?').bind(JSON.stringify(p.state),user.id,module,p.revision,p.epoch).run();
    return r.meta.changes?reply({revision:p.revision+1,epoch:p.epoch}):reply({error:'Der Entwurf wurde inzwischen geändert.'},409);
  }
  if(!validImageId(p.id))return reply({error:'Ungültige Bild-ID.'},400);
  if(path==='/account/image-get'){
    const r=await db.prepare('SELECT image_data FROM coach_module_images WHERE user_id=? AND module=? AND image_id=?').bind(user.id,module,p.id).first();
    return reply({image:r?.image_data||null});
  }
  if(p.epoch!==row.epoch)return reply({error:'Schreibblatt neu öffnen.'},409);
  if(p.image===null)await db.prepare('DELETE FROM coach_module_images WHERE user_id=? AND module=? AND image_id=?').bind(user.id,module,p.id).run();
  else{
    if(typeof p.image!=='string'||p.image.length>1900000||!/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.image))return reply({error:'Ungültiges Bild.'},400);
    await db.prepare('INSERT INTO coach_module_images VALUES(?,?,?,?) ON CONFLICT(user_id,module,image_id) DO UPDATE SET image_data=excluded.image_data').bind(user.id,module,p.id,p.image).run();
  }
  return reply({ok:true});
}
