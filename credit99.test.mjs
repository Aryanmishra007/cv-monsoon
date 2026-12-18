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
const copy={action:'save',title:'Test',draft:'Example\nOperations'};
const key=crypto.randomUUID();
const doc=await(await run(c,'/api/library',copy,key)).json();
assert.equal(doc.rev,1);
assert.equal((await run(c,'/api/library',copy,key)).status,409);
assert.equal((await run(c,'/api/library',{...doc,action:'delete'})).status,200);
const fresh=(await startSession(new Request(origin),env,'customer','customer')).headers.get('set-cookie').split(';')[0];
assert.equal((await(await run(fresh,'/api/plan',{})).json()).available,1);
assert.equal((await run(fresh,'/api/library',copy)).status,200);
assert.equal((await run(fresh,'/api/library',{...copy,admin:true})).status,429);
assert.equal((await run(fresh,'/api/export',{id:doc.id,draft:copy.draft,format:'pdf'})).status,409);
assert.equal((await(await run(a,'/api/plan',{})).json()).admin,true);
assert.doesNotMatch(await(await run(a,'/')).text(),/id="trialEnd"/);
for(let i=0;i<4;i++)assert.equal((await run(a,'/api/library',copy)).status,200);
assert.match(await(await run(a,'/admin')).text(),/Admin resumes 4/);
assert.equal((await run(c,'/admin')).status,303);
