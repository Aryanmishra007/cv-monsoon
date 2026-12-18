import {builderOnly} from './solo.mjs';
import {hiringDirectory} from './directory.mjs';
import {applications} from './applications.mjs';
import {externalScore} from './external-score.mjs';
import {helpAPI} from './support.mjs';
import {allowance} from './plan.mjs';
import {library} from './library.mjs';
import {searchIntent,suggestRoles,writeLetter,buildResume,transcribe} from './builder.mjs';
import {report, unique, offline} from './engine.mjs';
import {docx,pdf,fileName} from './exports.mjs';

function response(value,status=200) {
  return Response.json(value,{status,headers:{'cache-control':'no-store'}});
}
function field(value,max) {
  return typeof value === 'string' ? value.trim().slice(0,max) : '';
}
export async function api(request,env={},convertPdf) {
  const route = new URL(request.url).pathname;
  if (request.method !== 'POST') return response({error:'Use POST for this endpoint.'},405);
  if (request.headers.get('origin') !== new URL(request.url).origin && !(request.headers.get('sec-fetch-site')==='same-origin'&&!request.headers.has('origin'))) return response({error:'Cross-origin request rejected.'},403);
  try {
    if (Number(request.headers.get('content-length')) > 6_000_000) return response({error:'Input exceeds the upload limit.'},413);
    const raw = await request.text();
    if (raw.length > 6_000_000) return response({error:'Input exceeds the upload limit.'},413);
    let data;
    try {data=JSON.parse(raw);} catch {return response({error:'Invalid request.'},400);}
    if (!data || typeof data !== 'object') return response({error:'Invalid request.'},400);
    if(route==='/api/directory')return response({items:hiringDirectory});
    if(route==='/api/check'){
      const role=field(data.role,140),resume=field(data.resume,42000),jd=field(data.jd,14000);
      if(!role||!resume)return response({error:'Enter a role and resume text.'},400);
      const {keywords}=offline({role,resume,jd});
      return response(report(resume,keywords))
    }
    if(route==='/api/external-score')return externalScore(env,data);
    if(route==='/api/coach'||route==='/api/feedback')return helpAPI(request,env,data,route==='/api/coach');
    if(route==='/api/applications')return applications(env,data);
    if(route==='/api/library'&&data.action==='save'&&!data.id)return await allowance(request,env,null,data);
    if(route==='/api/library')return await library(request,env,data);
    if(route==='/api/transcribe')return response(await transcribe(env,data));
    if(route==='/api/search-intent')return response(await searchIntent(env,data));
    if(route==='/api/job-roles')return response({roles:await suggestRoles(env,data)});
    if(route==='/api/letter')return response({body:await writeLetter(env,data)});
    if(route==='/api/plan')return allowance(request,env);
    if(route==='/api/build'){
      if(typeof data.role!=='string'||typeof data.name!=='string'||!data.name.trim()||!data.role.trim()||raw.length>100000)return response({error:'Check name, role and input length.'},400);
      delete data.resume;delete data.notes;delete data.attachment;
      return await allowance(request,env,async()=>{const result=await buildResume({...data,mode:"qwen"},env);
      const reply=response({...result,...report(result.draft,result.keywords)});if(result.aiFallback)reply.headers.set('x-cv-fallback','1');return reply;});
    }
    if (route === '/api/analyze') {
      const input = {resume:field(data.resume,30000),role:field(data.role,180),jd:field(data.jd,14000),notes:field(data.notes,10000),level:field(data.level,25),attachment:data.attachment};
      if(input.attachment&&(!['image/png','image/jpeg','image/webp'].includes(input.attachment.type)||typeof input.attachment.data!=='string'||input.attachment.data.length>4200000))return response({error:'Upload a smaller PNG, JPEG or WebP.'},400);
      if (!input.role || !(input.resume || input.attachment || input.notes)) return response({error:'Provide a target role and resume, file, or achievement notes.'},400);
      return await allowance(request,env,async()=>{const result=await buildResume({...input,mode:'qwen'},env);
      const reply=response({...result,...report(result.draft,result.keywords)});if(result.aiFallback)reply.headers.set('x-cv-fallback','1');return reply;});
    }
    if (route === '/api/export') {
      if(env.studioActor&&env.studioActor.role!=='admin'){
        if(!data.id)return response({error:'Save this resume before downloading.'},403);
        const owned=await library(request,env,{action:'open',id:data.id});
        if(!owned.ok)return owned;
        data.draft=(await owned.json()).draft;
      }
      const draft=field(data.draft,42000);
      const keywords=unique(Array.isArray(data.keywords) ? data.keywords.filter(x=>typeof x==='string' && x.length<=100).slice(0,40) : []);
      const format=data.format;
      if (!draft || !['docx','pdf'].includes(format)) return response({error:'Enter resume content and choose an export format.'},400);
      const compact=data.compact === true,template=builderOnly?'classic':data.template;
      let bytes;
      if (format === 'docx') bytes=await docx(draft,keywords,compact,template);
      else if (convertPdf) bytes=await convertPdf(await docx(draft,keywords,compact,template));
      else bytes=await pdf(draft,keywords,compact,template);
      return new Response(bytes,{headers:{'cache-control':'no-store','content-type':format==='pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document','content-disposition':'attachment; filename="'+fileName(draft,format)+'"'}});
    }
    return response({error:'Endpoint not found.'},404);
  } catch(error) {
    if (route === '/api/export') return response({error:'Export failed. Check your document or LibreOffice configuration.'},500);
    const invalid=/^Add your name|^Could not read the scan/.test(error.message);
    console.warn('Studio request failed',{route,kind:invalid?'input':error.name==='TimeoutError'?'timeout':'service'});
    return response({error:invalid?error.message:'The studio could not complete this request. Your input is still here. Please retry.'},invalid?422:503);
  }
}
