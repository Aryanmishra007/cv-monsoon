import {prices} from './plans.mjs';
import {ready} from './payu.mjs';
import {sql,nowSec} from './activity.mjs';
import {studioUser} from './auth.mjs';
import {library} from './library.mjs';
export const month=()=>new Date((nowSec()+19800)*1000).toISOString().slice(0,7);
const setup=new WeakMap();
export function ledger(env){
 if(!setup.has(env.DB))setup.set(env.DB,env.DB.batch([
 'CREATE TABLE IF NOT EXISTS generations(owner TEXT, period TEXT, ticket TEXT PRIMARY KEY, created INTEGER)',
 'CREATE INDEX IF NOT EXISTS credit_owner ON generations(owner,period,created)',
 'CREATE TABLE IF NOT EXISTS payu_orders(tx TEXT PRIMARY KEY, owner TEXT NOT NULL, payment TEXT UNIQUE)',
 'CREATE INDEX IF NOT EXISTS order_owner ON payu_orders(owner)',
 'CREATE TABLE IF NOT EXISTS pre99_generations AS SELECT * FROM generations',
 'CREATE TABLE IF NOT EXISTS pre99_orders AS SELECT * FROM payu_orders',
 'CREATE TABLE IF NOT EXISTS order_details(tx TEXT PRIMARY KEY, amount INTEGER, state TEXT, created INTEGER)',
 'CREATE TABLE IF NOT EXISTS orders_cv(ref TEXT PRIMARY KEY,owner TEXT,amount INTEGER,created INTEGER,link TEXT UNIQUE,used INTEGER)',
 'CREATE TABLE IF NOT EXISTS service_orders(ref TEXT PRIMARY KEY,owner TEXT,product TEXT,amount INTEGER,expires INTEGER,remaining INTEGER)',
 'CREATE TABLE IF NOT EXISTS pass_window(owner TEXT PRIMARY KEY,start_sec INTEGER,end_sec INTEGER,term TEXT)',
 `CREATE TABLE IF NOT EXISTS pre99_balance AS
 SELECT s.owner, s.remaining units FROM service_orders s JOIN orders_cv o ON s.ref=o.ref AND s.owner=o.owner AND s.amount=o.amount
 WHERE s.product='Resume Studio' AND s.amount=${prices.get('Resume Studio')} AND s.remaining BETWEEN 1 AND 2 AND s.expires>unixepoch() AND o.used>0 AND o.link IS NOT NULL
 UNION ALL SELECT w.owner,max(0,10-(SELECT count(*) FROM generations g WHERE g.owner=w.owner AND g.created>=w.start_sec))
 FROM pass_window w WHERE w.term='month' AND w.end_sec>unixepoch() AND EXISTS(SELECT 1 FROM orders_cv o WHERE o.owner=w.owner AND o.used=w.start_sec AND o.link IS NOT NULL AND o.amount=${prices.get('Full combo')})`,
 'CREATE INDEX IF NOT EXISTS legacy_owner ON pre99_balance(owner)',
 'CREATE TABLE IF NOT EXISTS studio_events(kind TEXT, stamp INTEGER)'
 ].map(q=>sql(env,q))).catch(e=>{setup.delete(env.DB);throw e}));
 return setup.get(env.DB);
}
// The third legacy free creation was a gift, never a debt against new purchases.
const purchaseSQL="(SELECT count(payment) FROM payu_orders WHERE owner=?)+(SELECT coalesce(sum(units),0) FROM pre99_balance WHERE owner=?)";
const usage="SELECT count(*)-CASE WHEN sum(period='free-lifetime')>=3 THEN 1 ELSE 0 END FROM generations WHERE owner=? AND period IN ('free-lifetime','credit99','holding')";
const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private,no-store'}});
export async function allowance(request,env,build,copy){
 const user=await studioUser(request,env);
 if(!user)return reply({error:'Sign in again.'},401);
 await ledger(env);
 const owner=user.id,admin=user.role==='admin',now=nowSec();
 const q=(s,...a)=>sql(env,s,...a);
 await q("DELETE FROM generations WHERE owner=? AND period='holding' AND created<?",owner,now-180).run();
 if(!build&&!copy){
 if(admin)return reply({admin:true});
 const [totals,orders]=await Promise.all([
 q("SELECT ("+usage+") used,"+purchaseSQL+" purchased,(SELECT count(*) FROM generations WHERE owner=? AND period='holding') reserved",owner,owner,owner,owner).first(),
 q("SELECT p.tx,d.created,d.amount,CASE WHEN p.payment IS NOT NULL THEN 'Verified' ELSE coalesce(d.state,'Pending') END state FROM payu_orders p LEFT JOIN order_details d ON p.tx=d.tx WHERE p.owner=? ORDER BY d.created DESC LIMIT 30",owner).all()]);
 const {used,purchased,reserved}=totals,limit=2+purchased;
 return reply({trial:true,payEnabled:ready(env),used,limit,purchased,reserved,available:Math.max(0,limit-used),freeUsed:Math.min(2,used-reserved),history:orders.results});
 }
 const id=request.headers.get('idempotency-key')||crypto.randomUUID();
 if(!/^[a-f0-9-]{36}$/.test(id))return reply({error:'Invalid request ID.'},400);
 const ticket=owner+':'+id,period=admin?'admin99':'credit99';
 const row=await q("INSERT OR IGNORE INTO generations SELECT ?,'holding',?,? WHERE ?=1 OR ("+usage+")<2+"+purchaseSQL+" RETURNING ticket",owner,ticket,now,Number(admin),owner,owner,owner).first();
 if(!row){
 const prev=await q("SELECT period FROM generations WHERE ticket=?",ticket).first();
 if(prev)return reply({completed:prev.period!=='holding',error:prev.period==='holding'?'Already processing.':'Already created. Open My resumes.'},409);
 return reply({trial:true,error:'Unlock another resume for ₹99. Edits and downloads remain free.'},429);
 }
 try{
 const output=copy?null:await build();
 if(output)await q("INSERT INTO studio_events VALUES(?,?)",output.ok&&!output.headers.has('x-cv-fallback')?'success':'error',now).run().catch(()=>{});
 if(output&&(!output.ok||output.headers.get('x-cv-fallback')==='1'))return output;
 const result=copy||await output.json();
 const saved=await library(request,{...env,studioActor:user},{...result,action:'save',id:null,title:result.title||result.draft?.split('\n')[1]}, {id,ticket,period});
 if(!saved.ok||copy)return saved;
 return reply({...result,...await saved.json()});
 }finally{await q("DELETE FROM generations WHERE ticket=? AND period='holding'",ticket).run()}
}
