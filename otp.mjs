import {otpLimit,phoneAccount,redirect,session,startSession} from './auth.mjs';

const cookieName='__Host-monsoon-otp';
const sidPattern=/^VE[a-f0-9]{32}$/i;
function phoneNumber(raw){
  const clean=raw.replace(/[\s()-]/g,'');
  if(/^[6-9][0-9]{9}$/.test(clean)) return '+91'+clean;
  return /^\+91[6-9][0-9]{9}$/.test(clean)?clean:'';
}
function ready(env){
  return /^AC[a-f0-9]{32}$/i.test(env.TWILIO_ACCOUNT_SID||'') && /^VA[a-f0-9]{32}$/i.test(env.TWILIO_VERIFY_SERVICE_SID||'') && !!env.TWILIO_AUTH_TOKEN && !!env.DB;
}
async function verifyRequest(env,action,params){
  const result=await fetch('https://verify.twilio.com/v2/Services/'+env.TWILIO_VERIFY_SERVICE_SID+'/'+action,{
    method:'POST',signal:AbortSignal.timeout(12000),
    headers:{authorization:'Basic '+btoa(env.TWILIO_ACCOUNT_SID+':'+env.TWILIO_AUTH_TOKEN),'content-type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams(params)
  });
  if(!result.ok) return null;
  return result.json();
}
const loginLink='<p class="account-secondary"><a href="/login">Use email and password</a></p>';
function view(page,step,error='',status=200,phone=''){
  const message=error?'<p class="login-error" role="alert">'+error+'</p>':'';
  const form=step==='code'
    ? '<p>Enter the verification code sent to '+phone+'.</p><form class="account-form" action="/login/mobile" method="post"><input type="hidden" name="action" value="verify"><input type="hidden" name="phone" value="'+phone+'"><label>SMS verification code<input name="code" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{4,10}" maxlength="10"></label><button class="primary" type="submit">Verify and sign in</button></form><p><a href="/login/mobile">Use a different number or request another code</a></p>'
    : '<p>Enter an Indian mobile number to receive a one-time sign-in code by SMS.</p><form class="account-form" action="/login/mobile" method="post"><label>Mobile number<input name="phone" type="tel" autocomplete="tel" required maxlength="20" placeholder="+91 98765 43210"></label><button class="primary" type="submit">Send SMS code</button></form>';
  return page('Mobile OTP sign-in','customer',message+form+loginLink,status);
}
export async function mobileFlow(request,env,page){
  if(!['GET','HEAD','POST'].includes(request.method)) return new Response(null,{status:405,headers:{allow:'GET, HEAD, POST'}});
  if(await session(request,env,'customer')) return redirect('/#studio');
  if(!ready(env)) return page('Mobile OTP sign-in','customer','<p>SMS sign-in is unavailable until the site owner connects an SMS service.</p>'+loginLink,503);
  if(request.method!=='POST') return view(page,'number');
  if(request.headers.get('origin')!==new URL(request.url).origin) return view(page,'number','Open this page again and retry.',403);
  if(!(request.headers.get('content-type')||'').startsWith('application/x-www-form-urlencoded')) return view(page,'number','Use the mobile sign-in form.',400);
  if(Number(request.headers.get('content-length'))>1024) return view(page,'number','Invalid form.',413);
  const raw=await request.text();
  if(raw.length>1024) return view(page,'number','Invalid form.',413);
  const fields=new URLSearchParams(raw);
  const phone=phoneNumber(fields.get('phone')||'');
  if(!phone) return view(page,'number','Enter a valid Indian mobile number.',400);
  const ip=request.headers.get('cf-connecting-ip')||'local';
  if(fields.get('action')==='verify'){
    const value=(request.headers.get('cookie')||'').split(';').map(value=>value.trim()).find(value=>value.startsWith(cookieName+'='))?.split('=')[1]||'';
    const code=fields.get('code')||'';
    if(!sidPattern.test(value)) return view(page,'number','Request a new verification code.',400);
    if(!/^[0-9]{4,10}$/.test(code)) return view(page,'code','Enter the code from your SMS.',400,phone);
    if(!await otpLimit(env,'check:'+value,5)) return view(page,'number','Too many attempts. Request a new code later.',429);
    let result;
    try {result=await verifyRequest(env,'VerificationCheck',{VerificationSid:value,Code:code});}
    catch {return view(page,'code','Could not verify the code. Try again.',502,phone);}
    if(result?.status!=='approved'||result.to!==phone||result.channel!=='sms') return view(page,'code','That code was incorrect, expired, or already used.',401,phone);
    const account=await phoneAccount(env,phone);
    return startSession(request,env,account.id,'customer');
  }
  if(!await otpLimit(env,'ip:'+ip,8) || !await otpLimit(env,'send:'+phone,3) || !await otpLimit(env,'global',25)) return view(page,'number','Too many code requests. Try again later.',429);
  let started;
  try {started=await verifyRequest(env,'Verifications',{To:phone,Channel:'sms'});}
  catch {return view(page,'number','Could not send a code. Try again later.',502);}
  if(started?.status!=='pending'||!sidPattern.test(started.sid)||started.to!==phone) return view(page,'number','Could not send a code. Check the number or try again later.',502);
  const next=view(page,'code','',200,phone);
  next.headers.set('set-cookie',cookieName+'='+started.sid+'; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax');
  return next;
}
