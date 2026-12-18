import {parseSections} from './sections.mjs';
import {studioUser} from './auth.mjs';
const utf=new TextEncoder();
const encode=bytes=>btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(''));
const decode=str=>Uint8Array.from(atob(str),x=>x.charCodeAt(0));
export async function library(req,env,data,reservation){
  const user=await studioUser(req,env);
  const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'private,no-store'}});
  if(!user)return reply({error:'Sign in again.'},401);
  if(!env.RESUME_VAULT)return reply({error:'Encrypted storage unavailable.'},503);
  const owner=user.email;
  const sql=(q,...args)=>env.DB.prepare(q).bind(...args);
  await sql('CREATE TABLE IF NOT EXISTS resume_library(owner TEXT,id TEXT,payload TEXT,rev INTEGER,updated INTEGER,PRIMARY KEY(owner,id))').run();
  const key=await crypto.subtle.importKey('raw',decode(env.RESUME_VAULT),'AES-GCM',false,['encrypt','decrypt']);
  const params=(id,iv)=>({name:'AES-GCM',iv,additionalData:utf.encode(JSON.stringify(['resume',owner,id]))});
  async function unpack(row){
    const raw=decode(row.payload);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(params(row.id,raw.slice(0,12)),key,raw.slice(12))));
  }
  if(data.action==='list'){
    const items=[];
    const query=sql('SELECT id,payload,rev,updated FROM resume_library WHERE owner=? ORDER BY updated DESC,id ',owner);
    for(const row of (await query.all()).results){
      const {id,rev,updated}=row;
      items.push({id,rev,updated,title:(await unpack(row)).title});
    }
    return reply({items});
  }
  const id=String(data.id||reservation?.id||crypto.randomUUID());
  if(!/^[a-f0-9-]{36}$/.test(id))return reply({error:'Invalid document.'},400);
  const conflict=()=>reply({error:'This copy has changed. Reopen it or save a new copy.'},409);
  if(data.action==='open'){
    const row=await sql('SELECT * FROM resume_library WHERE owner=? AND id=?',owner,id).first();
    return row?reply({...await unpack(row),id,rev:row.rev}):conflict();
  }
  if(data.action==='delete'){
    const row=await sql('DELETE FROM resume_library WHERE owner=? AND id=? AND rev=? RETURNING id',owner,id,data.rev).first();
    return row?reply({id}):conflict();
  }
  if(data.action!=='save'||typeof data.draft!=='string'||!data.draft.trim()||data.draft.length>42000)return reply({error:'Enter a resume of up to 42,000 characters.'},400);
  const doc={sections:parseSections(data.draft),template:["classic","executive","brief","tech","campus","advisory","research","impact","ledger","portfolio","graduate","specialist"].includes(data.template)?data.template:'classic',title:String(data.title||'My resume').trim().slice(0,90)||'My resume',draft:data.draft,keywords:Array.isArray(data.keywords)?data.keywords.filter(x=>typeof x==='string'&&x.length<=100).slice(0,40):[],compact:!!data.compact};
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=new Uint8Array(await crypto.subtle.encrypt(params(id,iv),key,utf.encode(JSON.stringify(doc))));
  const payload=encode(new Uint8Array([...iv,...bytes]));
  if(!data.id){
    if(!reservation)return reply({error:'Create a resume through the studio.'},403);
    const {ticket,period}=reservation;
    const [insert]=await env.DB.batch([
      sql("INSERT INTO resume_library SELECT ?,?,?,1,? WHERE EXISTS(SELECT 1 FROM generations WHERE owner=? AND ticket=? AND period='holding')",owner,id,payload,Date.now(),user.id,ticket),
      sql("UPDATE generations SET period=? WHERE ticket=? AND owner=? AND period='holding'",period,ticket,user.id)
    ]);
    return insert.meta.changes?reply({id,rev:1}):conflict();
  }
  const result=await sql('UPDATE resume_library SET payload=?,rev=rev+1,updated=? WHERE owner=? AND id=? AND rev=? RETURNING rev',payload,Date.now(),owner,id,data.rev).first();
  return result?reply({id,rev:result.rev}):conflict();
}
