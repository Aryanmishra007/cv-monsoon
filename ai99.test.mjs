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

db.exec('CREATE TABLE resume_provider(id INTEGER PRIMARY KEY,cipher TEXT)');
const iv=crypto.getRandomValues(new Uint8Array(12));
const k=await crypto.subtle.importKey('raw',Buffer.alloc(32,1),'AES-GCM',false,['encrypt']);
const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,Buffer.from(JSON.stringify({account:'sample',token:'mock'})));
db.prepare('INSERT INTO resume_provider VALUES(1,?)').run(Buffer.concat([iv,Buffer.from(cipher)]).toString('base64'));
let attempts=0;
globalThis.fetch=async()=>++attempts===1?new Response('',{status:502}):Response.json({result:{response:JSON.stringify({name:'Sample',summary:'Reviewed quarterly revenue with SQL.',skills:'SQL'})}});
const payload={role:'Data Analyst',resume:'Sample\\nSQL quarterly revenue analysis',jd:'SQL reporting'};
const res=await run(c,'/api/analyze',payload);
const doc=await res.json();
assert.equal(res.status,200);
assert.equal(doc.aiFallback,false);
assert.match(doc.draft,/SQL/);
assert.equal(attempts,2);
assert.equal(doc.rev,1);
globalThis.fetch=async()=>Response.json({result:{response:'broken'}});
assert.equal((await(await run(c,'/api/analyze',payload)).json()).aiFallback,true);
assert.equal((await(await run(c,'/api/plan',{})).json()).available,1);
