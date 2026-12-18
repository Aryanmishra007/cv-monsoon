import {session} from './auth.mjs';
import {sql,nowSec} from './activity.mjs';
export async function contact(req,env){
 const me=await session(req,env,'customer');
 if(req.method==='GET'||req.method==='HEAD'){
 if(!me)return '<h2>Contact the team</h2><p><a href="/login">Sign in</a> and return to Support to send a private message. Free preview accounts can also contact us.</p>';
 return new URL(req.url).searchParams.get('sent')==='1'?'<p role="status">Message saved for the support team.</p><a href="/support">Back to help</a>':'<form class="supportForm" method="post" action="/support"><h2>Contact the team</h2><label>Message<textarea name="message" required maxlength="1000" rows="5"></textarea></label><p>Your account email and message will be visible to administrators. Do not include passwords, codes or resume files.</p><button class="primary">Send to support</button></form>'
 }
 const fail=(s,n)=>new Response(s,{status:n,headers:{'cache-control':'no-store'}});
 if(req.method!=='POST')return fail('Method not allowed',405);
 if(!me||req.headers.get('origin')!==new URL(req.url).origin)return fail('Sign in and try again.',403);
 if(!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')||Number(req.headers.get('content-length'))>16000)return fail('Invalid request.',400);
 const msg=new URLSearchParams(await req.text()).get('message')?.trim();
 if(!msg||msg.length>1000)return fail('Enter a message of up to 1000 characters.',400);
 const now=nowSec();
 await sql(env,'CREATE TABLE IF NOT EXISTS feedback(owner TEXT,rating INTEGER,body TEXT,stamp INTEGER,PRIMARY KEY(owner,stamp))').run();
 const saved=await sql(env,'INSERT INTO feedback SELECT ?,NULL,?,? WHERE NOT EXISTS (SELECT 1 FROM feedback WHERE owner=? AND stamp>?) RETURNING stamp',me.id,msg,now,me.id,now-60).first();
 return saved?new Response(null,{status:303,headers:{location:'/support?sent=1','cache-control':'no-store'}}):fail('Please wait a minute before sending another message.',429)
}
