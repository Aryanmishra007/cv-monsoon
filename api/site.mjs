import app from '../dist/server/index.js';
import {database} from '../turso.mjs';
export default async function handler(req,res){
 try{
 const url=new URL(req.url,'https://'+req.headers.host);
 if(url.host!==req.headers.host)throw Error();
 const path=url.searchParams.get('_route');
 if(path!==null&&url.pathname.startsWith('/api/site'))url.pathname='/'+path;
 url.searchParams.delete('_route');
 const headers=new Headers(req.headers);
 headers.set('cf-connecting-ip',String(req.headers['x-vercel-forwarded-for']||'unknown').split(',')[0]);
 const parts=[];let size=0;
 for await(const ch of req){size+=ch.length;if(size>4400000){res.writeHead(413).end();return}parts.push(ch)}
 const request=new Request(url,{method:req.method,headers,body:parts.length?Buffer.concat(parts):undefined});
 const DB=await database();
 if(!DB && !["/","/app.js","/password.js","/style.css","/favicon.svg","/pdf.worker.mjs"].includes(url.pathname)){res.writeHead(503,{"content-type":"text/html;charset=utf-8","cache-control":"no-store"}).end('<h1>CV Monsoon</h1><p>Account services are being set up.</p><a href="/">Try the guest editor</a>');return}
 const response=await app.fetch(request,{...process.env,DB});
 for(const [k,v] of response.headers)if(k!=='set-cookie')res.setHeader(k,v);
 const cookies=response.headers.getSetCookie();if(cookies.length)res.setHeader('set-cookie',cookies);
 res.statusCode=response.status;res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(503,{'cache-control':'no-store'}).end('Service temporarily unavailable.')}
}
