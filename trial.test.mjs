import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {billing} from './billing.mjs';
const accountPage=(req,env)=>billing(req,env,(title,role,msg,status)=>new Response(msg,{status}));
import {pin} from './factor.mjs';
import {startSession} from './auth.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_accounts.sql','utf8'));
const env={RESUME_VAULT:Buffer.alloc(32,1).toString('base64'),DB:{prepare:q=>({bind:(...a)=>({first:async()=>db.prepare(q).get(...a)||null,run:async()=>({meta:{changes:db.prepare(q).run(...a).changes}}),all:async()=>({results:db.prepare(q).all(...a)})})}),batch:async a=>Promise.all(a.map(s=>s.run()))}};
const origin='https://test.example',go=(path,cookie='',form,o=origin)=>accountPage(new Request(origin+path,{method:form?'POST':'GET',headers:{origin:o,cookie},body:form?new URLSearchParams(form):undefined}),env);
async function create(role){
 db.prepare("INSERT INTO accounts VALUES (?,?,?,'','',0)").run(role,role+'@example.org',role);
 return (await startSession(new Request(origin),env,role,role)).headers.get('set-cookie').split(';')[0];
}
const c=await create('customer'),a=await create('admin');

import {allowance} from './plan.mjs';
env.services={trial:true};env.accessUntil=253402300799;
const check=fn=>allowance(new Request(origin,{headers:{cookie:c}}),env,fn);
await check(()=>new Response('',{status:500}));
await check(()=>new Response('formatted',{headers:{'x-cv-fallback':'1'}}));
assert.equal((await (await check()).json()).used,0);
const runs=await Promise.all(Array.from({length:4},()=>check(()=>Response.json({draft:'Sample\nRole'}))));
assert.deepEqual(runs.map(r=>r.status).sort(),[200,200,429,429]);
assert.equal((await (await check()).json()).used,2);
assert.equal((await runs.find(r=>r.status===429).json()).trial,true);
console.log('2 free, failure rolled back, third blocked');
import {payu} from './payu.mjs';
const base='https://cv-monsoon.netlify.app';
const postPay=(path,fields)=>payu(new Request(base+'/payu/'+path,{method:'POST',headers:{origin:base},body:new URLSearchParams(fields)}),env,{id:'customer',email:'test@example.org'},{trial:true,limit:2,used:2});
assert.equal((await postPay('start',{})).status,403);
Object.assign(env,{PAYU_ENABLED:'live',PAYU_KEY:'mock',PAYU_SALT:'fake'});
const html=await(await postPay('start',{firstname:'Test',phone:'9000000000'})).text();
const txnid=html.match(/name="txnid" value="(.*?)"/)[1];
const txn={txnid,status:'success',unmappedstatus:'captured',mihpayid:'123',amt:'48.00'};
globalThis.fetch=async()=>Response.json({status:1,transaction_details:{[txnid]:txn}});
const verify=()=>postPay('result',{txnid});
await verify();
assert.equal((await check(()=>Response.json({draft:'Sample\nRole'}))).status,429);
txn.amt='99.00';txn.unmappedstatus='pending';await verify();
assert.equal((await check(()=>Response.json({draft:'Sample\nRole'}))).status,429);
txn.unmappedstatus='captured';
txn.currency='USD';await verify();
assert.equal((await(await check()).json()).available,0);
txn.currency='INR';
for(const state of ['usercancelled','failed']){
 txn.status='failure';txn.unmappedstatus=state;await verify();
 assert.equal((await(await check()).json()).available,0)
}
txn.status='success';txn.unmappedstatus='captured';
const callback={txnid,status:'success',amount:'99.00',email:'test@example.org',firstname:'Test',productinfo:'CV Monsoon Resume',key:'mock'};
assert.equal((await postPay('result',{...callback,hash:'wrong'})).status,403);
const {createHash}=await import('node:crypto');
callback.hash=createHash('sha512').update(['fake','success',...Array(10).fill(''),callback.email,callback.firstname,callback.productinfo,callback.amount,txnid,'mock'].join('|')).digest('hex');
await Promise.all([postPay('result',callback),postPay('result',callback)]);
assert.equal((await(await check()).json()).available,1);
assert.equal((await check(()=>Response.json({draft:'Sample\nRole'}))).status,200);
await verify();
assert.equal((await check(()=>Response.json({draft:'Sample\nRole'}))).status,429);
console.log('PayU mock: disabled, amount mismatch, pending, duplicate, single credit passed');
