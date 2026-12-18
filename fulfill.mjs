import {deadline,ensureAccess,passUntil} from './access.mjs';
import {initProducts} from './services.mjs';
import {prices} from './plans.mjs';
import {nowSec,sql} from './activity.mjs';
// Server-only: receipt must be fetched from the provider, never taken from browser input.
export async function fulfill(env,order,receipt){
 const {owner,ref,amount,product,link}=order;
 if(!owner||!ref||!link||!prices.has(product)||prices.get(product)!==amount||receipt.status!=='paid'||receipt.currency!=='INR'||receipt.reference_id!==ref||receipt.id!==link||receipt.amount!==amount||receipt.amount_paid!==amount)throw Error('Unverified order');
 const now=nowSec(),q=(s,...args)=>sql(env,s,...args);
 await initProducts(env);
 await ensureAccess(env);
 const remaining=({'Resume Studio':2,'Cover letters':3,'Resume check':3})[product]??null;
 const full=product==='Full combo';
 const until=full?deadline(Math.max(now,Number(await passUntil(env,owner))),'month'):remaining===null?now+7*86400:253402300799;
 const valid=' FROM orders_cv WHERE ref=? AND owner=? AND amount=? AND link=? AND used IS NULL';
 const keys=[ref,owner,amount,link];
 const ops=[];
 if(full){
 await q('CREATE TABLE IF NOT EXISTS pass_window(owner TEXT PRIMARY KEY, start_sec INTEGER, end_sec INTEGER, term TEXT)').run();
 ops.push(q('INSERT INTO pass_window SELECT owner,?,?,?'+valid+' ON CONFLICT(owner) DO UPDATE SET start_sec=excluded.start_sec,end_sec=excluded.end_sec,term=excluded.term',now,until,'month',...keys),
 q('INSERT INTO access_passes SELECT owner,?'+valid+' ON CONFLICT(owner) DO UPDATE SET until_sec=max(until_sec,excluded.until_sec)',until,...keys));
 }else ops.push(q('INSERT INTO service_orders SELECT ref,owner,?,amount,?,?'+valid,product,until,remaining,...keys));
 ops.push(q('UPDATE orders_cv SET used=? WHERE ref=? AND owner=? AND amount=? AND link=? AND used IS NULL',now,...keys));
 await env.DB.batch(ops)
}
