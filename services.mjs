import {sql,nowSec} from './activity.mjs';
import {passUntil} from './access.mjs';
import {prices} from './plans.mjs';
const products={
 'Resume Studio':['studio','templates','library'],
 'Job search':['career','contacts','tracker'],
 'AI writing':['coach','practice','letter'],
 'Recruiter outreach':['contacts'],
 'Cover letters':['letter'],
 'AI coach':['coach','practice'],
 'Resume check':['checker']
};
export async function initProducts(env){
 await sql(env,'CREATE TABLE IF NOT EXISTS orders_cv(ref TEXT PRIMARY KEY,owner TEXT,amount INTEGER,created INTEGER,link TEXT UNIQUE,used INTEGER)').run();
 await sql(env,'CREATE TABLE IF NOT EXISTS service_orders(ref TEXT PRIMARY KEY,owner TEXT,product TEXT,amount INTEGER,expires INTEGER,remaining INTEGER)').run()
}
export async function accessFor(env,id){
 const full=await passUntil(env,id);
 if(full)return {until:full,panes:'*'};
 await initProducts(env);
 const rows=(await sql(env,'SELECT s.* FROM service_orders s JOIN orders_cv o ON s.ref=o.ref AND s.owner=o.owner AND s.amount=o.amount WHERE s.owner=? AND s.expires>? AND o.used>0 AND o.link IS NOT NULL',id,nowSec()).all()).results.filter(r=>Object.hasOwn(products,r.product)&&prices.get(r.product)===r.amount);
 return {until:Math.max(0,...rows.map(r=>r.expires)),panes:[...new Set(rows.flatMap(r=>products[r.product]))].join(','),rows}
}
export function needs(path,data){
 switch(path){
 case '/api/build':case '/api/analyze':case '/api/export':case '/api/library':return 'studio';
 case '/api/check':case '/api/external-score':return 'checker';
 case '/api/job-roles':case '/api/applications':return 'career';
 case '/api/directory':return 'contacts';
 case '/api/search-intent':return data.kind==='company'?'contacts':'career';
 case '/api/coach':return 'coach';
 case '/api/letter':return data.outreach===true?'contacts':'letter';
 case '/api/transcribe':return ['contacts','coach','career','studio','letter'];
 case '/api/feedback':case '/api/plan':return null;
 default:return 'blocked'
 }
}
export async function enforce(env,req,path,run){
 const access=env.services;
 if(!access?.rows)return run();
 const data=await req.clone().json().catch(()=>null);
 if(!data)return new Response(null,{status:400});
 const pane=needs(path,data);
 if(!pane)return run();
 const rows=access.rows.filter(r=>products[r.product].some(p=>[pane].flat().includes(p)));
 const deny=(error,status)=>Response.json({error},{status,headers:{'cache-control':'no-store'}});
 if(!rows.length)return deny('This tool is not included in your plan.',403);
 if(!['/api/build','/api/analyze','/api/check','/api/external-score','/api/letter'].includes(path)||rows.some(r=>r.remaining===null))return run();
 for(const row of rows){
 const take=await sql(env,'UPDATE service_orders SET remaining=remaining-1 WHERE ref=? AND owner=? AND expires>? AND remaining>0 RETURNING ref',row.ref,env.customerId,nowSec()).first();
 if(!take)continue;
 let res;
 try{res=await run();return res}finally{if(!res?.ok||res.headers?.get("x-cv-fallback")==="1")await sql(env,'UPDATE service_orders SET remaining=remaining+1 WHERE ref=?',row.ref).run()}
 }
 return deny('This pack has no remaining uses.',429)
}
