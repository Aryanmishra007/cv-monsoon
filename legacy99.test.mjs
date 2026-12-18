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

import app from './dist/server/index.js';
const run=(cookie,path,data,key)=>app.fetch(new Request(origin+path,{method:data?'POST':'GET',headers:{origin,cookie,...key?{'idempotency-key':key}:{}},body:data?JSON.stringify(data):undefined}),env);

import {initProducts} from './services.mjs';
await initProducts(env);
db.exec("INSERT INTO orders_cv VALUES('paid','customer',6000,1,'link',2); INSERT INTO service_orders VALUES('paid','customer','Resume Studio',6000,253402300799,1)");
const plan=async()=>await(await run(c,'/api/plan',{})).json();
assert.equal((await plan()).available,3);
for(let i=0;i<3;i++)assert.equal((await run(c,'/api/library',{action:'save',draft:'Example'})).status,200);
assert.equal((await plan()).available,0);
