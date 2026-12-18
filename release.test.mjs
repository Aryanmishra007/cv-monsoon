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
assert.match(await(await go('/about-us')).text(),/Aryan Mishra/);
const landing=await(await go('/')).text();

assert.match(landing,/Show improved resume/);
assert.doesNotMatch(landing,/₹49|exampleGrid/);
assert.equal((await go('/api/build',{},true)).status,401);
const reg=await go('/register',{email:'test@example.org',password:crypto.randomUUID()});
cookie=reg.headers.get('set-cookie').split(';')[0];
assert.match(await(await go('/support')).text(),/supportForm/);
assert.equal((await go('/support',{message:'Example request'})).status,303);
assert.equal(db.prepare('SELECT body FROM feedback WHERE rating IS NULL').get().body,'Example request');
assert.equal((await go('/support',{message:'Repeat'})).status,429);
const trial=await(await go('/')).text();

assert.match(trial,/id="lastDraft"/);
assert.match(trial,/id="trialEnd"/);
assert.match(trial,/id="builder"/);
assert.doesNotMatch(trial,/compareCV/);
assert.equal((trial.match(/<select id="template">.*?<\/select>/)[0].match(/<option/g)||[]).length,1);
for(const path of ['/api/coach','/api/directory','/api/letter','/api/applications'])assert.equal((await go(path,{},true)).status,404);
const result=await (await go('/api/build',{name:'Sample Candidate',role:'ai engineer',skills:'SQL',email:'user@example.org',links:'https://linkedin.com/in/demo'},true)).json();
assert(result.draft&&result.aiFallback);
assert.equal((await(await go('/api/plan',{},true)).json()).used,0);
const library=async data=>(await go('/api/library',data,true)).json();
const original={action:'save',title:'Sample resume',draft:result.draft,template:'research'};
const saved=await library(original);
assert.ok(saved.id);
assert.equal((await library({action:'list'})).items[0].id,saved.id);
const opened=await library({action:'open',id:saved.id});
assert.equal(opened.draft,original.draft);
assert.equal(opened.template,'research');
const edited=await library({...original,...saved,title:'Updated'});
assert.equal(edited.rev,2);
assert.equal((await go('/api/library',{...original,...saved},true)).status,409);

assert.equal((await library({action:'open',id:saved.id})).title,'Updated');
for(const format of ['pdf','docx']){
 const res=await go('/api/export',{id:saved.id,draft:result.draft,keywords:['SQL'],format,compact:true},true);
 assert.equal(res.status,200);
 const b=await res.arrayBuffer();
 if(format==='pdf')assert.equal((await PDFDocument.load(b)).getPageCount(),1);
 else assert((await JSZip.loadAsync(b)).file('word/document.xml'));
}
assert.equal((await(await go('/api/plan',{},true)).json()).used,1);
console.log('Builder workspace, save, edit, reopen and exports passed');
