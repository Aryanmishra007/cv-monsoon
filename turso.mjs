import {createClient} from '@libsql/client/web';

import {readFileSync} from 'node:fs';
let ready;
async function connect(){
 const client=createClient({url:process.env.TURSO_DATABASE_URL.replace(/^libsql:/,'https:'),authToken:process.env.TURSO_AUTH_TOKEN});
 const schema=readFileSync('drizzle/0000_accounts.sql','utf8').replaceAll('CREATE TABLE ','CREATE TABLE IF NOT EXISTS ').replaceAll('CREATE INDEX ','CREATE INDEX IF NOT EXISTS ');
 await client.batch(schema.split('--> statement-breakpoint').map(s=>s.trim()),'write');
 const result=r=>({results:r.rows,meta:{changes:r.rowsAffected}});
 return {prepare:sql=>({bind:(...args)=>{
  const stmt={sql,args};
  return {stmt,first:async()=> (await client.execute(stmt)).rows[0]||null,all:async()=>result(await client.execute(stmt)),run:async()=>result(await client.execute(stmt))};
 }}),batch:async list=>(await client.batch(list.map(s=>s.stmt),'write')).map(result)};
}

export function database(){
 return process.env.TURSO_DATABASE_URL ? (ready??=connect().catch(e=>{ready=null;throw e})) : undefined;
}


