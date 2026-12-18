import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {accountPage} from './account.mjs';
import {pin} from './factor.mjs';
import {startSession} from './auth.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_accounts.sql','utf8'));
const env={RESUME_VAULT:Buffer.alloc(32,1).toString('base64'),DB:{prepare:q=>({bind:(...a)=>({first:async()=>db.prepare(q).get(...a)||null,run:async()=>({meta:{changes:db.prepare(q).run(...a).changes}}),all:async()=>({results:db.prepare(q).all(...a)})})}),batch:async a=>Promise.all(a.map(s=>s.run()))}};

import app from './dist/server/index.js';
import JSZip from 'jszip';
import {PDFDocument} from 'pdf-lib';
const origin='https://example.org';
let cookie='';
async function go(path,obj,json=false){
 const req=new Request(origin+path,{method:obj?'POST':'GET',headers:{origin,cookie,...(json?{'content-type':'application/json'}:{})},body:obj?(json?JSON.stringify(obj):new URLSearchParams(obj)):undefined});
 return app.fetch(req,env);
}
const fields={email:'rehearsal@example.org',password:crypto.randomUUID()};
const register=await go('/register',fields);
assert.equal(register.status,303);
cookie=register.headers.get('set-cookie').split(';')[0];
const balance=async()=>await(await go('/api/plan',{},true)).json();
assert.equal((await balance()).available,2);
assert.equal((await go('/admin')).status,303);
assert.equal((await go('/api/library',{action:'save',draft:'Sample\nAnalyst\n\nSKILLS\nSQL'},true)).status,200);
assert.equal((await balance()).available,1);
assert.equal((await go('/logout',{})).status,303);
assert.equal((await go('/api/plan',{},true)).status,401);
cookie='';
const repeat=await go('/register',fields);
assert(!repeat.headers.has('set-cookie'));
assert.equal((await go('/login',{...fields,password:crypto.randomUUID()})).status,401);
const login=await go('/login',fields);
assert.equal(login.status,303);
cookie=login.headers.get('set-cookie').split(';')[0];
assert.equal((await balance()).available,1);
assert.equal((await(await go('/api/library',{action:'list'},true)).json()).items.length,1);
console.log('Create account, initial credits, customer permissions, save, logout, duplicate, wrong password, sign-in and persistence passed');
const second=await go('/api/library',{action:'save',draft:'Second\nEngineer\n\nSKILLS\nTesting'},true);
assert.equal(second.status,200);
assert.equal((await balance()).available,0);
for(const [path,data] of [['/api/build',{role:'Tester',name:'Sample',skills:'Testing'}],['/api/analyze',{role:'Tester',resume:'Sample test work'}],['/api/library',{action:'save',draft:'Third'}]]){
 const stopped=await go(path,data,true);
 assert.equal(stopped.status,429);
 assert.equal((await stopped.json()).trial,true);
}
assert.equal((await go('/api/export',{format:'pdf',draft:'Third'},true)).status,403);
const items=(await(await go('/api/library',{action:'list'},true)).json()).items;
assert.equal(items.length,2);
for(const {id} of items){
 assert.equal((await go('/api/library',{action:'open',id},true)).status,200);
 for(const format of ['pdf','docx'])assert.equal((await go('/api/export',{format,id},true)).status,200);
}
assert.equal((await balance()).available,0);
console.log('Third creation, import, copy and unowned export blocked. Both owned resumes open and download in both formats.');
