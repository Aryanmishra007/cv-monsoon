import {payu} from './payu.mjs';
import {allowance} from './plan.mjs';
import {builderOnly,single,studio} from './solo.mjs';
import {addInbox} from './inbox.mjs';
import {accessFor,enforce} from './services.mjs';
import {planCards} from './plans.mjs';
import {contact} from './contact.mjs';
import {infoPage} from './info.mjs';
import {passUntil,preview} from './access.mjs';
import {jobs} from './jobs.mjs';
import {withActivity} from './activity.mjs';
import {guestView} from './guest.mjs';
import assets from 'virtual:assets';
import {accountPage} from './account.mjs';
import {studioUser,session,redirect} from './auth.mjs';
import {api} from './api.mjs';
const types={'password.js':'text/javascript; charset=utf-8','favicon.svg':'image/svg+xml','index.html':'text/html; charset=utf-8','style.css':'text/css; charset=utf-8','app.js':'text/javascript; charset=utf-8','pdf.worker.mjs':'text/javascript; charset=utf-8'};
async function workspace(env,id){
 const rights=builderOnly?null:await accessFor(env,id);
 if(builderOnly)return {trial:true,until:253402300799,panes:"studio,library"};
 if(!rights.until||(rights.rows&&!rights.panes.split(',').includes('studio')))return {trial:true,until:253402300799,panes:'studio,library'};
 return rights
}
export default {async fetch(request,env) {
  const path=new URL(request.url).pathname;
  if(path==='/payu/result')return payu(request,env);
  if(path==='/payu/start'){
    const u=await studioUser(request,env);
    const rights=u&&await workspace(env,u.id);
    const plan=rights?.trial&&await (await allowance(request,{...env,services:rights,accessUntil:rights.until})).json();
    return payu(request,env,u,plan)
  }
  if(path==='/workspace-access'&&request.method==='GET'){
    const customer=await studioUser(request,env);
    return Response.json({active:Boolean(customer&&(await accessFor(env,customer.id)).until)},{headers:{'cache-control':'private, no-store'}});
  }
  if(builderOnly&&(path==='/jobs-feed'||path.startsWith('/api/')&&!['/api/plan','/api/library','/api/export','/api/build','/api/analyze','/api/transcribe','/api/feedback'].includes(path)))return new Response('Unavailable',{status:404});
  if(path==='/jobs-feed'&&request.method==='GET'){const viewer=await studioUser(request,env);if(!viewer)return Response.json({error:'Sign in first.'},{status:401,headers:{'cache-control':'no-store'}});const rights=await accessFor(env,viewer.id);if(!rights.until||rights.rows&&!rights.panes.split(',').includes('career'))return Response.json({error:'Preview only.'},{status:403,headers:{'cache-control':'no-store'}});try{return await jobs()}catch{return Response.json([],{status:503})}}
  if(path.startsWith('/api/')){
    const actor=await studioUser(request,env);if(!actor) return Response.json({error:'Sign in as a customer to use the studio.'},{status:401,headers:{'cache-control':'no-store'}});
    const services=await workspace(env,actor.id),until=services.until;
    if(!until)return Response.json({error:'Workspace access required. Reload to see your current plan.'},{status:403,headers:{'cache-control':'no-store'}});
    const scoped={...env,studioActor:actor,customerId:actor.id,accessUntil:until,services};
    return enforce(scoped,request,path,()=>withActivity(request,env,actor,()=>api(request,scoped)));
  }
  if(path==='/about-us')return new Response(addInbox(assets['about.html'],env),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'"}})
  if(path==='/support'){const result=await contact(request,env);return typeof result==='string'?infoPage(request,path,result,env):result}
  if(['/privacy','/terms'].includes(path))return infoPage(request,path,'',env);
  const account=await accountPage(request,env);
  if(account&&path==='/register'&&request.method==='GET'&&account.status===200)return new Response(addInbox(await account.text(),env),{status:200,headers:account.headers});
  if(account) return request.method==='HEAD'?new Response(null,{status:account.status,headers:account.headers}):account;
  if(!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
  const file=path==='/'||path==='/preview'?'index.html':path.slice(1);
  if(!Object.hasOwn(types,file)) return infoPage(request,'404');
  const gated=['index.html','app.js','pdf.worker.mjs'].includes(file);
  const viewer=gated&&path!=='/preview'&&await studioUser(request,env);
  const rights=viewer&&await workspace(env,viewer.id),until=rights?.until;
  if(gated&&file!=='index.html'&&!until)return new Response('Access required',{status:403,headers:{'cache-control':'private,no-store'}});
  if(file==='index.html'&&builderOnly){
   const html=assets[file];
   const full=until&&(rights.panes==='*'||rights.panes.split(',').includes('studio'));
   let body=full?studio(html.replace('<body>','<body data-panes="'+rights.panes+'">')):single(html,!!viewer);
   if(viewer?.role==='admin')body=body.replace('data-solo="1"','data-solo="1" data-admin="1"').replace(/<dialog id="trialEnd"[\s\S]*?<\/dialog>/,'');
   return new Response(request.method==='HEAD'?null:addInbox(body,env),{headers:{'content-type':types[file],'cache-control':'private, no-store','content-security-policy':"script-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",'referrer-policy':'same-origin','x-content-type-options':'nosniff'}});
  }
  const guest=file==='index.html'&&!viewer;
  return new Response(request.method==='HEAD'?null:guest?addInbox(guestView(assets[file]),env):file==='index.html'&&!until?addInbox(preview(assets[file]),env):file==='index.html'?addInbox(assets[file].replace('<body>','<body data-panes="'+rights.panes+'">').replace('<!--priceCards-->',planCards),env):assets[file],{headers:{'content-type':types[file],'content-security-policy':"script-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",'referrer-policy':'same-origin','x-content-type-options':'nosniff','cache-control':gated?'private, no-store':'no-cache'}});
}};
