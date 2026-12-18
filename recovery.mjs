import {otpMail} from './otp-mail.mjs';
import {otpLimit,redirect,resetCustomerPassword,session,startSession} from './auth.mjs';

const encoder=new TextEncoder();
const decoder=new TextDecoder();
const toHex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const fromHex=text=>Uint8Array.from(text.match(/../g)||[],byte=>parseInt(byte,16));
const random=length=>crypto.getRandomValues(new Uint8Array(length));
const legacyName='__Host-monsoon-email-code';
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const table=(env,sql,...values)=>env.DB.prepare(sql).bind(...values);
const returnLink='<p class="account-secondary"><a href="/login">Back to customer login</a></p>';
async function encryption(secret){
  const material=await crypto.subtle.digest('SHA-256',encoder.encode('cv-monsoon:email-otp:v1:'+secret));
  return crypto.subtle.importKey('raw',material,'AES-GCM',false,['encrypt','decrypt']);
}
async function seal(data,secret){
  const iv=random(12);
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await encryption(secret),encoder.encode(JSON.stringify(data)));
  return toHex(iv)+toHex(cipher);
}
async function open(value,secret){
  if(!/^[a-f0-9]{56,1300}$/.test(value)||value.length%2) return null;
  try{
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromHex(value.slice(0,24))},await encryption(secret),fromHex(value.slice(24)));
    const payload=JSON.parse(decoder.decode(bytes));
    return payload.expires>Date.now()?payload:null;
  }catch{return null;}
}
async function deliver(env,email,code,reset){
  const response=await fetch('https://api.brevo.com/v3/smtp/email',{
    method:'POST',signal:AbortSignal.timeout(12000),
    headers:{'api-key':env.BREVO_API_KEY,'content-type':'application/json'},
    body:JSON.stringify({sender:{name:'CV Monsoon',email:env.BREVO_SENDER_EMAIL},to:[{email}],...otpMail(code,reset)})
  });
  if(!response.ok){
    const reason=String((await response.json().catch(()=>null))?.message||'');
    const blocked=response.status===401&&/ip address/i.test(reason);
    const ip=blocked?reason.match(/\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/)?.[0]:null;
    console.warn('Brevo delivery',response.status,blocked?'blocked IP':'request rejected',ip||'');
    throw Error('Email delivery unavailable');
  }
}
function view(page,path,reset,codeStep,error='',status=200){
  const title=reset?'Reset your password':'Email code sign-in';
  const message=error?'<p class="login-error" role="alert">'+error+'</p>':'';
  const fields=codeStep
    ? '<input type="hidden" name="action" value="verify"><label>Email code<input name="code" inputmode="numeric" autocomplete="one-time-code" required maxlength="8" pattern="[0-9]{8}"></label>'+(reset?'<label>New password<input type="password" name="password" autocomplete="new-password" required minlength="12" maxlength="128"></label>':'')
    : '<label>Email address<input type="email" name="email" autocomplete="email" required maxlength="254"></label>';
  const help=reset
    ? 'Password reset only works for an existing customer account. Use the reset email, not a sign-in code. <a href="/login/email">Sign in by email instead</a>.'
    : codeStep?'Enter the eight-digit sign-in code from your email within 10 minutes. Check spam if needed.':'Enter a customer email to sign in or create an account. Admin addresses cannot receive customer codes.';
  return page(title,'customer','<p>'+help+'</p>'+message+'<form class="account-form" method="post" action="'+path+'">'+fields+'<button class="primary" type="submit">'+(codeStep?(reset?'Set new password':'Verify and sign in'):'Send email code')+'</button></form>'+(codeStep?'<p><a href="'+path+'?new=1">Request a new code</a></p>':'')+returnLink,status);
}
async function lookup(env,email){
  return table(env,"SELECT id,role,password_hash FROM accounts WHERE email=?",email).first();
}
async function budget(env,key,issuedAt,limit){
  const bucket='email-challenge:'+key;
  const row=await table(env,'INSERT INTO auth_limits (bucket,window_id,hits) VALUES (?,?,1) ON CONFLICT(bucket,window_id) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits',bucket,Math.floor(issuedAt/900000),limit).first();
  return !!row;
}
export async function emailRecovery(request,env,page){
  const path=new URL(request.url).pathname;
  const reset=path!=='/login/email';
  const cookieName=legacyName+(reset?'-reset':'-login');
  const render=(step,error,status)=>view(page,path,reset,step,error,status);
  if(!['GET','HEAD','POST'].includes(request.method)) return new Response(null,{status:405,headers:{allow:'GET, HEAD, POST'}});
  if(!reset&&await session(request,env,'customer')) return redirect('/#studio');
  if(!env.BREVO_API_KEY||!emailPattern.test(env.BREVO_SENDER_EMAIL||'')||!env.DB)
    return page(reset?'Reset your password':'Email code sign-in','customer','<p>Email codes will be available after the site owner connects an email delivery service.</p>'+returnLink,503);
  const readCookie=name=>(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.split('=')[1]||'';
  const challenge=await open(readCookie(cookieName)||readCookie(legacyName),env.BREVO_API_KEY);
  const active=challenge?.reset===reset;
  if(request.method!=='POST')return render(active&&!new URL(request.url).searchParams.has('new'));
  if(request.headers.get('origin')!==new URL(request.url).origin) return render(false,'Open the form again and retry.',403);
  if(!(request.headers.get('content-type')||'').startsWith('application/x-www-form-urlencoded')) return render(false,'Use the email form.',400);
  if(Number(request.headers.get('content-length'))>1024) return render(false,'Invalid form.',413);
  const body=await request.text();
  if(body.length>1024) return render(false,'Invalid form.',413);
  const fields=new URLSearchParams(body);
  if(fields.get('action')==='verify'){
    if(!challenge||challenge.reset!==reset) return render(false,'Request a new code.',400);
    const password=fields.get('password')||'';
    if(reset&&(password.length<12||password.length>128)) return render(true,'Use a password with 12 to 128 characters.',400);
    const code=fields.get('code')||'';
    if(!await budget(env,'attempt:'+challenge.nonce,challenge.issued,5)) return render(false,'Too many attempts. Request a new code.',429);
    if(!/^[0-9]{8}$/.test(code)||challenge.code!==code||!challenge.sent) return render(true,'That code is incorrect or expired.',401);
    if(!await budget(env,'redeem:'+challenge.nonce,challenge.issued,1)) return render(false,'This code was already used. Request a new one.',401);
    let account=await lookup(env,challenge.email);
    if(reset){
      if(account?.role!=='customer'||account.password_hash!==challenge.originalHash||!await resetCustomerPassword(env,account,password)) return render(false,'Request a new code and try again.',400);
      return redirect('/login?reset=done',cookieName+'=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax');
    }
    if(!account){
      await table(env,"INSERT INTO accounts (id,email,role,salt,password_hash,created_at) VALUES (?,?,'customer',?,?,?) ON CONFLICT(email) DO NOTHING",toHex(random(32)),challenge.email,toHex(random(32)),toHex(random(32)),Math.floor(Date.now()/1000)).run();
      account=await lookup(env,challenge.email);
    }
    if(account?.role!=='customer') return render(false,'Use the customer sign-in page.',400);
    const signed=await startSession(request,env,account.id,'customer');
    signed.headers.append('set-cookie',cookieName+'=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax');
    return signed;
  }
  const email=(fields.get('email')||'').trim().toLowerCase();
  if(email.length>254||!emailPattern.test(email)) return render(false,'Enter a valid email address.',400);
  if(active && challenge.email===email && Date.now()-challenge.issued<60000)
    return render(true,'Use the last code. Wait one minute before requesting another.');
  const ip=request.headers.get('cf-connecting-ip')||'local';
  if(!await otpLimit(env,'email-ip:'+ip,8)||!await otpLimit(env,'email-to:'+email,3)||!await otpLimit(env,'email-global',20))
    {
    const minutes=Math.ceil((900000-Date.now()%900000)/60000);
    const keep=active&&challenge.email===email;
    return render(keep,(keep?'Enter your previous code below. ':'')+'You can request another code in '+minutes+(minutes===1?' minute.':' minutes.'),429);
  }
  const account=await lookup(env,email);
  const admin=String(env.ADMIN_EMAIL||'').trim().toLowerCase();
  const sent=!!admin&&email!==admin&&account?.role!=='admin'&&(!reset||account?.role==='customer');
  const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0');
  if(sent){
    try{await deliver(env,email,code,reset);}
    catch{return render(active&&challenge.email===email,'Could not send a new email. Try again later.',502);}
  }
  const issued=Date.now();
  const sealed=await seal({email,code,reset,sent,issued,originalHash:reset?account?.password_hash:undefined,expires:issued+600000,nonce:toHex(random(18))},env.BREVO_API_KEY);
  const response=redirect(path);
  response.headers.set('set-cookie',cookieName+'='+sealed+'; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax');
  return response;
}
