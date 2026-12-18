export const sql=(env,q,...args)=>env.DB.prepare(q).bind(...args);
const ready=new WeakMap();
export function init(env){
  if(!ready.has(env.DB))ready.set(env.DB,env.DB.batch([
    "CREATE TABLE IF NOT EXISTS paused(id TEXT PRIMARY KEY)",
    "CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY, actor TEXT, action TEXT, target TEXT, stamp INTEGER)",
    "CREATE INDEX IF NOT EXISTS event_time ON audit(stamp)",
    "CREATE TABLE IF NOT EXISTS authenticator(id TEXT PRIMARY KEY, sealed TEXT, enabled INTEGER, until_sec INTEGER,last_step INTEGER)"
  ].map(q=>sql(env,q))).catch(e=>{ready.delete(env.DB);throw e}));
  return ready.get(env.DB);
}
export const nowSec=()=>Math.floor(Date.now()/1000);
export function logRow(env,id,event,target=null){
  return sql(env,'INSERT INTO audit(actor,action,target,stamp) VALUES(?,?,?,?)',id,event,target,nowSec());
}
export async function track(env,id,event){
  if(!id)return;
  await init(env);
  await logRow(env,id,event).run();
  if(event==='Sign in')await sql(env,'DELETE FROM audit WHERE stamp<?',nowSec()-2592000).run();
}
export async function withActivity(req,env,identity,run){
  const res=await run();
  if(res.ok&&identity?.id){
    const path=new URL(req.url).pathname;
    let event={'/api/feedback':'Feedback submitted','/api/coach':'Career coach used','/api/letter':'Cover letter written','/api/build':'Resume created','/api/analyze':'Resume reviewed','/api/export':'Resume exported','/api/transcribe':'Voice transcribed'}[path];
    if(path==='/api/library'){
      const obj=await res.clone().json();
      event=obj.items?'Library viewed':obj.draft?'Draft opened':obj.rev?'Draft saved':'Draft removed';
    }
    if(event)await track(env,identity.id,event).catch(()=>console.warn('Activity log unavailable'));
  }
  return res;
}
