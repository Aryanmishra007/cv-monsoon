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
assert.equal(landing.match(/class="exampleLink"/g)?.length,12);assert.match(landing,/Preview template/);assert.doesNotMatch(landing,/roleAI|askCoach|jobPanel|letterPanel/);
assert.equal((await go('/jobs-feed')).status,401);
const reg=await go('/register',{email:'test@example.org',password:crypto.randomUUID()});
cookie=reg.headers.get('set-cookie').split(';')[0];
assert.match(await(await go('/support')).text(),/supportForm/);
assert.equal((await go('/support',{message:'Example request'})).status,303);
assert.equal(db.prepare('SELECT body FROM feedback WHERE rating IS NULL').get().body,'Example request');
assert.equal((await go('/support',{message:'Repeat'})).status,429);
const trial=await(await go('/')).text();
assert.equal((trial.match(/class="sampleCard"/g)||[]).length,12);
assert.doesNotMatch(trial,/askCoach|jobPanel|id="builder"|roleAI|.docx/);
for(const path of ['/api/letter','/api/job-roles','/api/coach','/api/feedback','/api/plan','/api/transcribe','/jobs-feed','/app.js'])assert.equal((await go(path,path.startsWith('/api/')?{}:undefined,true)).status,403,path);
const userId=db.prepare("SELECT id FROM accounts WHERE role='customer' LIMIT 1").get().id;
db.prepare("INSERT INTO service_orders VALUES(?,?,?,?,?,?)").run('sample',userId,'Resume check',2900,Math.floor(Date.now()/1000)+600,3);
assert.equal((await go('/api/check',{},true)).status,403);
const purchase=db.prepare('INSERT INTO orders_cv VALUES(?,?,?,?,?,?)');
purchase.run('sample',userId,2900,1,'test_reference',null);
assert.equal((await go('/api/check',{},true)).status,403);
db.exec("UPDATE orders_cv SET used=1 WHERE ref='sample'");
assert.equal((await go('/api/directory',{},true)).status,403);
assert.equal((await go('/api/build',{},true)).status,403);
assert.equal((await go('/api/check',{},true)).status,400);
for(let i=0;i<3;i++){
 const check=await go('/api/check',{resume:'My skills: SQL Excel',role:'Data Analyst',jd:'SQL Excel Python'},true);
 assert.equal(check.status,200);assert.equal((await check.json()).score,67)
}
assert.equal((await go('/api/check',{role:'Developer',resume:'SQL'},true)).status,429);
db.exec("DELETE FROM service_orders WHERE ref='sample'");
const setup=await go('/account/authenticator',{action:'setup'});
const qr=await setup.text();
assert.ok(qr.includes('<svg')&&qr.includes('<path')&&qr.includes('Manual setup key'));
console.log('QR returned');assert.match(await(await go('/')).text(),/Engineering Portfolio/);
for(const path of ['/api/build','/api/analyze','/api/export','/api/library'])assert.equal((await go(path,{action:'save'},true)).status,403);
const customerCookie=cookie;
db.prepare("INSERT INTO accounts VALUES ('admin','admin@example.org','admin','','',0)").run();
const adminCookie=(await startSession(new Request(origin),env,'admin','admin')).headers.get('set-cookie').split(';')[0];
for(const action of ['day','endpass','month']){
 cookie=adminCookie;
 const view=await(await go('/admin')).text();
 const form=view.match(/<form action="\/admin" method="post">.*?<\/form>/g).find(f=>f.includes('value="'+action+'"'));
 const params=Object.fromEntries([...form.matchAll(/name="(.*?)" value="(.*?)"/g)].map(m=>[m[1],m[2]]));
 assert.equal((await go('/admin',params)).status,303);
 cookie=customerCookie;
 const active=action!=='endpass';
 assert.equal((await(await go('/workspace-access')).json()).active,active);
 assert.equal((await go('/app.js')).status,active?200:403);
 assert.equal((await(await go('/')).text()).includes('askCoach'),active);
 if(active)assert.equal((await(await go('/api/plan',{},true)).json()).limit,action==='month'?10:2);
 console.log(action,'existing customer session passed');
}
assert.match(await(await go('/')).text(),/askCoach/);
const apply=async data=>(await go('/api/applications',data,true)).json();
const job={company:'Sample',position:'Analyst'};
assert.equal((await apply({...job,action:'add'})).items.length,1);
assert.equal((await apply({...job,action:'add'})).items.length,1);
assert.equal((await apply({...job,action:'update',stage:'Interview'})).items[0].stage,'Interview');
assert.equal((await apply({action:'list'})).items[0].stage,'Interview');
assert.equal((await apply({...job,action:'remove'})).items.length,0);
const data={name:'Ananya Rao',role:'Data Analyst',level:'fresher',skills:'Tools: SQL, Power BI',email:'student@example.org',links:'https://example.org/portfolio',experience:'Analyst Intern | 2025\nExample | Mumbai\nCut turnaround by 40% with SQL',education:'B.Com 2025'};
assert.equal((await go('/api/build',{},true)).status,502);
const result=await(await go('/api/build',data,true)).json();
assert.ok(result.draft);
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
console.log('Saved resume list, reopen, edit and stale save passed');
assert.equal((await go('/api/analyze',{resume:result.draft,role:data.role},true)).status,200);
for(let i=2;i<10;i++)assert.equal((await go('/api/build',data,true)).status,200);
assert.equal((await go('/api/build',data,true)).status,429);
for(const template of ["classic","executive","brief","tech","campus","advisory","research","impact","ledger","portfolio","graduate","specialist"]){
 for(const format of ['pdf','docx']){
 const res=await go('/api/export',{draft:result.draft,keywords:['SQL'],template,format,compact:true},true);
 assert.equal(res.status,200);
 const buf=await res.arrayBuffer();
 if(format==='docx'){
 const zip=await JSZip.loadAsync(buf);const xml=await zip.file('word/document.xml').async('string');
 for(const v of ['w:hyperlink','w:pBdr','w:tab','40%',['brief','advisory','research'].includes(template)?'Times New Roman':'Arial'])assert.ok(xml.includes(v),v);
 }else{
 const pdf=await PDFDocument.load(buf);assert.equal(pdf.getPageCount(),1);assert.ok(pdf.getPage(0).node.Annots().size()>=2)
 }
 console.log(template,format,buf.byteLength)
 }
}
assert.equal((await(await go('/api/plan',{},true)).json()).used,10);
console.log('Quota and download checks passed')

