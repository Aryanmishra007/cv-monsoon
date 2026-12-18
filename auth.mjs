import {init,track} from './activity.mjs';
const lifetime=12*60*60;
const encoder=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async text=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(text)));
function equal(a,b){
  if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length) return false;
  let diff=0;
  for(let i=0;i<a.length;i++) diff|=a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
async function passwordHash(password,salt){
  const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations:100000},key,256));
}
const db=(env,sql,...params)=>env.DB.prepare(sql).bind(...params);
const now=()=>Math.floor(Date.now()/1000);
const cookieName=role=>'__Host-monsoon-'+role;
function token(request,role){
  return (request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName(role)+'='))?.split('=')[1]||'';
}
export async function otpLimit(env,key,limit){
  const windowId=Math.floor(now()/900);
  const bucket='otp:'+await digest(key);
  const row=await db(env,'INSERT INTO auth_limits (bucket,window_id,hits) VALUES (?,?,1) ON CONFLICT(bucket,window_id) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits',bucket,windowId,limit).first();
  return !!row;
}
export async function phoneAccount(env,phone){
  const name='phone:'+phone;
  await db(env,"INSERT INTO accounts (id,email,role,salt,password_hash,created_at) VALUES (?,?,'customer',?,?,?) ON CONFLICT(email) DO NOTHING",random(),name,random(),random(),now()).run();
  return db(env,"SELECT id FROM accounts WHERE email=? AND role='customer'",name).first();
}
export async function session(request,env,role){
  const value=token(request,role);
  if(!env.DB||!/^[a-f0-9]{64}$/.test(value)) return null;
  await init(env); return db(env,'SELECT a.id,s.expires_at,s.token_hash current_hash,a.email, a.role FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>? AND a.role=? AND NOT EXISTS(SELECT 1 FROM paused WHERE id=a.id)',await digest(value),now(),role).first();
}
function cookie(role,value,seconds){
  return cookieName(role)+'='+value+'; Path=/; Max-Age='+seconds+'; Secure; HttpOnly; SameSite=Lax';
}
export function redirect(location,sessionCookie){
  const headers=new Headers({location,'cache-control':'no-store'});
  if(sessionCookie) headers.set('set-cookie',sessionCookie);
  return new Response(null,{status:303,headers});
}
async function allowed(env,request,email){
  const window=Math.floor(now()/900);
  const ip=request.headers.get('CF-Connecting-IP')||'local';
  const keys=await Promise.all([digest('ip:'+ip),digest('email:'+email)]);
  const hit=key=>db(env,'INSERT INTO auth_limits (bucket,window_id,hits) VALUES (?,?,1) ON CONFLICT(bucket,window_id) DO UPDATE SET hits=hits+1 RETURNING hits',key,window);
  const [ipHits,emailHits]=await Promise.all(keys.map(k=>hit(k).first()));
  if(ipHits.hits===1) await db(env,'DELETE FROM auth_limits WHERE window_id<?',window-4).run();
  return ipHits.hits<=40 && emailHits.hits<=10;
}
export async function submit(request,env,mode,role){
  if(!env.DB) return {error:'Account storage is temporarily unavailable.',status:503};
  if(request.headers.get('origin')!==new URL(request.url).origin) return {error:'Open the sign-in page again and retry.',status:403};
  const fail=(error,status=400)=>({error,status});
  if(mode==='logout'){
    const who=await session(request,env,role);await track(env,who?.id,'Sign out').catch(()=>{});
    const value=token(request,role);
    if(/^[a-f0-9]{64}$/.test(value)) await db(env,'DELETE FROM sessions WHERE token_hash=?',await digest(value)).run();
    return redirect(role==='admin'?'/admin/login':'/login',cookie(role,'',0));
  }
  if(!(request.headers.get('content-type')||'').startsWith('application/x-www-form-urlencoded')) return fail('Use the sign-in form.');
  const raw=await request.text();
  if(raw.length>4096) return fail('Invalid form.',413);
  const data=new URLSearchParams(raw);
  const email=(data.get('email')||'').trim().toLowerCase();
  const password=data.get('password')||'';
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length>128||password.length<1) return fail('Enter a valid email and password.');
  if(!await allowed(env,request,email)) return fail('Too many attempts. Try again in about 15 minutes.',429);
  const reserved=String(env.ADMIN_EMAIL||'').trim().toLowerCase();
  const existing=await db(env,'SELECT id, role, salt, password_hash FROM accounts WHERE email=?',email).first();
  let id;
  if(mode==='login'){
    const hash=await passwordHash(password,existing?.salt||'missing-account-salt');
    if(!existing||existing.role!==role||!equal(hash,existing.password_hash)) return fail('Email or password is incorrect.',401);
    id=existing.id;
  } else {
    if(password.length<12) return fail('Use at least 12 characters for your password.');
    if(mode==='setup'){
      const code=data.get('setup_code')||'';
      if(!reserved||email!==reserved||existing||!equal(await digest(code),env.ADMIN_SETUP_HASH)) return fail('Admin setup details are invalid or the code has already been used.',403);
    } else if(email===reserved||existing){
      return fail('Could not create this account. If you already have an account, sign in.');
    }
    id=random();
    const salt=random();
    const result=await db(env,'INSERT INTO accounts (id,email,role,salt,password_hash,created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING',id,email,role,salt,await passwordHash(password,salt),now()).run();
    if(!result.meta.changes) return fail('This account has already been created.',409);
  }
  return startSession(request,env,id,role);
}

export async function startSession(request,env,id,role,extraCookie){
  await init(env); if(await db(env,'SELECT id FROM paused WHERE id=?',id).first())return new Response('Account paused.',{status:403});
  const secret=random();
  const hash=await digest(secret);
  const old=token(request,role);
  if(/^[a-f0-9]{64}$/.test(old)) await db(env,'DELETE FROM sessions WHERE token_hash=?',await digest(old)).run();
  await db(env,'DELETE FROM sessions WHERE expires_at<=?',now()).run();
  await db(env,'INSERT INTO sessions (token_hash,account_id,expires_at) VALUES (?,?,?)',hash,id,now()+lifetime).run();
  await track(env,id,'Sign in');
  const response=redirect(role==='admin'?'/admin':'/#home',cookie(role,secret,lifetime));
  if(extraCookie) response.headers.append('set-cookie',extraCookie);
  return response;
}


export async function resetCustomerPassword(env,account,password){
  const salt=random();
  const hash=await passwordHash(password,salt);
  const change=db(env,"UPDATE accounts SET salt=?, password_hash=? WHERE id=? AND role='customer' AND password_hash=?",salt,hash,account.id,account.password_hash);
  const revoke=db(env,"DELETE FROM sessions WHERE account_id=? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND password_hash=?)",account.id,account.id,hash);
  const [updated]=await env.DB.batch([change,revoke]);
  if(updated.meta.changes)await track(env,account.id,'Password reset');return !!updated.meta.changes;
}

export async function confirmPassword(env,id,password){
 if(!password||password.length>128)return false;
 const user=await db(env,"SELECT salt,password_hash FROM accounts WHERE id=? AND role='customer'",id).first();
 return !!user&&equal(await passwordHash(password,user.salt),user.password_hash);
}

export async function studioUser(req,env){
 return env.studioActor||await session(req,env,'admin')||session(req,env,'customer');
}
