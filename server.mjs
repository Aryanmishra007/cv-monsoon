import {passUntil} from './access.mjs';
import {withActivity} from './activity.mjs';
import {guestView} from './guest.mjs';
import {DatabaseSync} from 'node:sqlite';
import {session,redirect} from './auth.mjs';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {accountPage} from './account.mjs';
import {api} from './api.mjs';

const database=new DatabaseSync('.cv-monsoon.sqlite');
database.exec('PRAGMA foreign_keys=ON');
if(!database.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='accounts'").get()){
  database.exec('BEGIN');
  try {
    database.exec(await readFile(new URL('drizzle/0000_accounts.sql',import.meta.url),'utf8'));
    database.exec('COMMIT');
  } catch(error) {
    database.exec('ROLLBACK');
    throw error;
  }
}
const localDb={...process.env,DB:{prepare:sql=>({bind:(...params)=>({
  all:async()=>({results:database.prepare(sql).all(...params)}),
  first:async()=>database.prepare(sql).get(...params)||null,
  run:async()=>({meta:{changes:database.prepare(sql).run(...params).changes}})
})}),async batch(statements){
  database.exec('BEGIN');
  try {
    const results=[];
    for(const statement of statements) results.push(await statement.run());
    database.exec('COMMIT');
    return results;
  } catch(error) {
    database.exec('ROLLBACK');
    throw error;
  }
}}};
const env=localDb;
const run=promisify(execFile);
const localHost='127.0.0.1';
const port=Number(process.env.PORT || 4173);
const origin='http://'+localHost+':'+port;
const types={'password.js':'text/javascript; charset=utf-8','favicon.svg':'image/svg+xml','index.html':'text/html; charset=utf-8','style.css':'text/css; charset=utf-8','app.js':'text/javascript; charset=utf-8','pdf.worker.mjs':'text/javascript; charset=utf-8'};
async function libreOffice(doc) {
  const dir=await mkdtemp(join(tmpdir(),'cv-monsoon-'));
  try {
    const path=join(dir,'resume.docx');
    await writeFile(path,doc);
    await run(process.env.SOFFICE_PATH,['-env:UserInstallation='+pathToFileURL(join(dir,'profile')).href,'--headless','--convert-to','pdf','--outdir',dir,path],{timeout:45000});
    return await readFile(join(dir,'resume.pdf'));
  } finally {
    await rm(dir,{recursive:true,force:true});
  }
}
const server=createServer(async (incoming,outgoing)=>{
  try {
    const url=new URL(incoming.url,origin);
    const method=incoming.method;
    if(url.origin!==origin || !incoming.url.startsWith('/')) {outgoing.writeHead(400).end();return;}
    const chunks=[];
    let size=0;
    for await (const part of incoming) {
      size+=part.length;
      if(size>6_000_000){outgoing.writeHead(413).end('Input too large');return;}
      chunks.push(part);
    }
    const headers=new Headers(incoming.headers);
    if(!headers.has('origin')&&method==='POST'&&headers.get('sec-fetch-site')==='same-origin') headers.set('origin',origin);
    const request=new Request(url,{method,headers,body:['GET','HEAD'].includes(method)?undefined:Buffer.concat(chunks)});
    const send=async result=>{
      outgoing.writeHead(result.status,Object.fromEntries(result.headers));
      outgoing.end(method==='HEAD'?undefined:Buffer.from(await result.arrayBuffer()));
    };
    if(url.pathname.startsWith('/api/')){
      const actor=await session(request,env,'customer');if(!actor){
        await send(Response.json({error:'Sign in to use the studio.'},{status:401}));
        return;
      }
      const until=await passUntil(env,actor.id);
      if(!until){await send(Response.json({error:'Access required.'},{status:403}));return}
      await send(await withActivity(request,env,actor,()=>api(request,{...env,customerId:actor.id,accessUntil:until},process.env.SOFFICE_PATH?libreOffice:undefined)));
      return;
    }
    const account=await accountPage(request,env);
    if(account){await send(account);return;}
    const file=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(!Object.hasOwn(types,file)){outgoing.writeHead(404).end('Not found');return;}
    if(!['GET','HEAD'].includes(method)){outgoing.writeHead(405).end();return;}
    const guest=file==='index.html'&&!await session(request,env,'customer');
    const content=await readFile(new URL('.local-site/'+file,import.meta.url));
    outgoing.writeHead(200,{'content-type':types[file],'x-content-type-options':'nosniff'});
    outgoing.end(method==='HEAD'?undefined:guest?guestView(content.toString()):content);
  } catch(error) {
    outgoing.writeHead(500).end('Server error');
    console.error(error.message);
  }
});
server.listen(port,localHost,()=>console.log('CV Monsoon is available at '+origin));
