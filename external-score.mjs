import {sql} from './activity.mjs';
export async function externalScore(env,data){
 const fail=(error,status)=>Response.json({error},{status,headers:{'cache-control':'no-store'}});
 if(!env.customerId||!(env.accessUntil>Date.now()/1000))return fail('Access required.',403);
 if(!env.RESURFACE_API_KEY)return fail('External scoring is not connected yet. Local keyword coverage is available.',503);
 if(data.consent!==true)return fail('Review the sharing notice first.',400);
 const {resume_text,job_description}=data;
 if([resume_text,job_description].some(x=>typeof x!=='string'||x.trim().length<40||x.length>30000))return fail('Provide 40–30,000 characters for each field.',400);
 try{
 await sql(env,'CREATE TABLE IF NOT EXISTS score_usage(owner TEXT PRIMARY KEY,day INTEGER,n INTEGER)').run();
 const day=Math.floor((Date.now()+19800000)/86400000);
 const ok=await sql(env,'INSERT INTO score_usage VALUES(?,?,1) ON CONFLICT(owner) DO UPDATE SET day=excluded.day,n=CASE WHEN day=excluded.day THEN n+1 ELSE 1 END WHERE day<>excluded.day OR n<3 RETURNING n',env.customerId,day).first();
 if(!ok)return fail('Daily limit reached. Try tomorrow.',429);
 const res=await fetch('https://getresurface.dev/api/v1/score',{method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),headers:{Authorization:'Bearer '+env.RESURFACE_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({resume_text,job_description})});
 if(!res.ok)throw Error();
 const {score,questions}=await res.json();
 if(!Number.isFinite(score)||score<0||score>100)throw Error();
 const gaps=Array.isArray(questions)?questions.filter(x=>x?.status==='unsupported'&&typeof x.question==='string').slice(0,4).map(x=>x.question.slice(0,250)):[];
 return Response.json({score,gaps},{headers:{'cache-control':'no-store'}});
 }catch{return fail('External score unavailable. No substitute score was generated.',502)}
}
