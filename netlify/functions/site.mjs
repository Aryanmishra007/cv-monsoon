import app from '../../dist/server/index.js';
import {database} from '../../turso.mjs';
import {separateVault} from '../../netlify-vault.mjs';

const vaults=new WeakMap();
function vaultDB(db){if(!vaults.has(db))vaults.set(db,separateVault(db));return vaults.get(db)}
export const config={path:'/*',preferStatic:true};
export default async function site(req,context){
 const unavailable=()=>new Response('Service temporarily unavailable.',{status:503,headers:{'cache-control':'no-store'}});
 try{
  const {origin,pathname}=new URL(req.url);
  if(origin!=='https://cv-monsoon.netlify.app')return unavailable();
  const headers=new Headers(req.headers);
  headers.set('cf-connecting-ip',context.ip||'unknown');
  if(Number(headers.get('content-length'))>4400000)return new Response(null,{status:413});
  const body=req.body?await req.arrayBuffer():undefined;
  if(body?.byteLength>4400000)return new Response(null,{status:413});
  // Never open a new customer session with placeholder migration credentials.
  const vault=process.env.RESUME_VAULT_NEXT?.trim()||'';
  const configured=/^[A-Za-z0-9+/]{43}=$/.test(vault)&&Buffer.from(vault,'base64').length===32
    && /^(libsql|https):\/\//.test(process.env.TURSO_DATABASE_URL||'')&&!!process.env.TURSO_AUTH_TOKEN;
  if(!configured && pathname==='/login') console.warn('Account configuration invalid', {
   vaultValid:/^[A-Za-z0-9+/]{43}=$/.test(vault),
   databaseUrlValid:/^(libsql|https):\/\//.test(process.env.TURSO_DATABASE_URL||''),
   tokenPresent:Boolean(process.env.TURSO_AUTH_TOKEN?.trim())
  });
  const DB=configured?await database().catch(error=>{
   const code=String(error?.code);
   console.error('Account storage unavailable', ['ENOENT','SQLITE_ERROR','SERVER_ERROR','URL_INVALID','UNAUTHORIZED','FETCH_ERROR'].includes(code)?code:'OTHER');
   return null;
  }):null;

  if(!DB&&!['/','/password.js','/favicon.svg','/style.css','/support','/privacy','/terms','/about-us'].includes(pathname))return unavailable();
  const response=await app.fetch(new Request(req.url,{method:req.method,headers,body}),{...process.env,RESUME_VAULT:vault,DB:DB?vaultDB(DB):null});
  return response;
 }catch{return unavailable()}
}




