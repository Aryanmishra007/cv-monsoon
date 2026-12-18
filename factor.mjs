import QRCode from 'qrcode';
import {confirmPassword,session,redirect,startSession,otpLimit} from './auth.mjs';
import {sql,init,nowSec,track} from './activity.mjs';
const enc=new TextEncoder(), bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function base32(key){
 let bits=0,n=0,out='';
 for(const b of key){n=n<<8|b;bits+=8;while(bits>=5){bits-=5;out+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[n>>>bits&31]}}
 return out;
}
export async function pin(key,step){
 const counter=new Uint8Array(8);
 new DataView(counter.buffer).setBigUint64(0,BigInt(step));
 const k=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-1'},false,['sign']);
 const mac=await crypto.subtle.sign('HMAC',k,counter);
 const v=new DataView(mac);
 return String((v.getUint32(v.getUint8(19)&15)&2147483647)%1000000).padStart(6,'0');
}
export async function factor(req,env,page){
 const url=new URL(req.url),login=url.pathname==='/login/authenticator';
 const who=await session(req,env,'customer');
 if(login&&who)return redirect('/account/authenticator');
 if(!login&&!who)return redirect('/login');
 const view=(s,status)=>page('Authenticator app','customer',s+'<p><a href="'+(login?'/login':'/account')+'">Back to '+(login?'sign in':'my account')+'</a></p>',status);
 if(!env.RESUME_VAULT)return view('Secure storage unavailable.',503);
 const post=req.method==='POST';
 if(post&&(req.headers.get('origin')!==url.origin||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')))return view('Open this page again.',403);
 if(!post&&!['HEAD','GET'].includes(req.method))return view('Method unavailable.',405);
 const raw=post?await req.text():'';
 if(raw.length>1024)return view('Invalid form.',413);
 const data=new URLSearchParams(raw),act=data.get('action'),now=nowSec();
 data.set('code',String(data.get('code')||'').replace(/\s/g,''));
 const form=(action,label,fields='')=>'<form method="post" class="account-form">'+fields+'<button class="primary" name="action" value="'+action+'">'+label+'</button></form>';
 const code='<label>6-digit app code<input name="code" required pattern="[0-9]{3} ?[0-9]{3}" maxlength="7" inputmode="numeric" autocomplete="one-time-code"></label>';
 const signin=form('login','Sign in','<label>Email<input type="email" autocomplete="username" required name="email"></label>'+code);
 if(login&&!post)return view('<p><a href="/account/authenticator">Set up a phone or get a QR code</a></p><p>Use the rotating code from your phone. First time? Sign in by email and enable this in My Account.</p>'+signin);
 await init(env);
 const email=who?.email||String(data.get('email')||'').trim().toLowerCase();
 if(post&&(!await otpLimit(env,'app-ip:'+req.headers.get('cf-connecting-ip'),60)||!await otpLimit(env,'app:'+email,8)))return view('Try again in 15 minutes.',429);
 const id=who?.id||(await sql(env,"SELECT id FROM accounts WHERE email=? AND role='customer'",email).first())?.id;
 const row=id&&await sql(env,'SELECT * FROM authenticator WHERE id=?',id).first();
 const fresh=who&&who.expires_at>now+42600;
 const pending=row&&!row.enabled&&row.until_sec>now;
 const verify=form('enable','Verify and enable',code);
 if(!login&&!post&&row?.enabled)return view('<p role="status"><strong>Authenticator enabled</strong> · Use a new code the next time you sign in.</p>'+(fresh?form('disable','Disable authenticator',code):'<p>To disable, confirm your password and app code.</p>'+form('disable','Disable authenticator','<label>Current password<input name="password" type="password" required autocomplete="current-password"></label>'+code)));
 if(!login&&!post&&pending)return view('<p>Setup in progress. Already scanned? Enter the current six digits from your app.</p>'+verify+(fresh?form('setup','Show same QR code'):'<p>Confirm your password to show the same QR code.</p>'+form('setup','Show same QR code','<label>Current password<input required type="password" name="password"></label>')));
 if(!login&&post&&act==='enable'&&row?.enabled)return redirect(url.pathname);
 if(!login&&post&&act==='enable'&&!pending)return view('<p role="alert">Setup expired. Generate a new QR and scan it again.</p><a href="/account/authenticator">Start again</a>',410);
 if(!login&&post&&act==='disable'&&row?.enabled&&!fresh&&!await confirmPassword(env,who.id,data.get('password')))return view('<p role="alert">Check your password.</p><a href="/account/authenticator">Try again</a>',401);
 if(!login&&act!=='disable'&&!fresh&&!(post&&act==='enable'&&row&&!row.enabled&&row.until_sec>now)&&(!post||!await confirmPassword(env,who.id,data.get('password'))))return view((post?'<p role="alert">Password confirmation failed. Try again.</p>':'')+'<p>Confirm your password to generate a new pairing QR. If you use email sign-in, sign out and sign in again to pair within 10 minutes.</p>'+(!row?.enabled?form('setup','Generate pairing QR','<label>Current password<input required type="password" name="password" autocomplete="current-password"></label>'):'')+'<form action="/logout" method="post"><button>Sign out</button></form>');
 if(!post)return view('<p>Sign in using your email and an app code without SMS. Your password and email sign-in stay available.</p>'+form('setup','Generate pairing QR'));
 const vault=await crypto.subtle.importKey('raw',bytes(env.RESUME_VAULT),'AES-GCM',false,['encrypt','decrypt']);
 const params=iv=>({name:'AES-GCM',iv,additionalData:enc.encode('totp:'+id)});
 if(!login&&act==='setup'&&!row?.enabled){
  const key=crypto.getRandomValues(new Uint8Array(20)),iv=crypto.getRandomValues(new Uint8Array(12));
  const sealed=btoa(String.fromCharCode(...iv,...new Uint8Array(await crypto.subtle.encrypt(params(iv),vault,key))));
  await sql(env,'INSERT INTO authenticator VALUES (?,?,0,?,-1) ON CONFLICT(id) DO UPDATE SET sealed=excluded.sealed,until_sec=excluded.until_sec WHERE enabled=0 AND until_sec<=?',id,sealed,now+600,now).run();
  const active=await sql(env,'SELECT sealed,until_sec FROM authenticator WHERE id=? AND enabled=0',id).first();
  if(!active)return redirect(url.pathname);
  const packet=bytes(active.sealed);
  const secret=base32(new Uint8Array(await crypto.subtle.decrypt(params(packet.slice(0,12)),vault,packet.slice(12))));
  const svg=await QRCode.toString('otpauth://totp/CV%20Monsoon:'+encodeURIComponent(email)+'?secret='+secret+'&issuer=CV%20Monsoon&digits=6&period=30',{type:'svg',width:270,margin:4});
  return view('<p>In Microsoft Authenticator choose Other account. In Google Authenticator choose Scan a QR code. Scan once, then enter the six digits from CV Monsoon below. This QR expires in '+Math.ceil((active.until_sec-now)/60)+' min.</p><div class="pairing">'+svg+'</div>'+'<details><summary>Manual setup key</summary><code>'+secret+'</code></details>'+form('enable','Verify and enable',code));
 }
 const fail=()=>view('<p role="alert">Invalid or used code. Wait for a new code and retry.</p>'+(login?signin:row?.enabled?'<a href="/account/authenticator">Try again</a>':verify+'<p>Check automatic time on your phone. Use the current CV Monsoon entry.</p><a href="/account/authenticator">Resume setup</a>'),401);
 if(!row||!(/^\d{6}$/.test(data.get('code')))|| (login?(!row.enabled||act!=='login'):row.enabled?act!=='disable':act!=='enable'||row.until_sec<=now))return fail();
 const packed=bytes(row.sealed);
 const key=await crypto.subtle.decrypt(params(packed.slice(0,12)),vault,packed.slice(12));
 let step=-1;
 for(const t of [0,-1,1].map(i=>i+Math.floor(now/30)))if(await pin(key,t)===data.get('code'))step=t;
 if(step<0)return fail();
 const cmd=act==='disable'?'DELETE FROM authenticator':'UPDATE authenticator SET enabled=1,last_step='+Number(step);
 if(!(await sql(env,cmd+' WHERE id=? AND sealed=? AND enabled=? AND last_step<?',id,row.sealed,row.enabled,step).run()).meta.changes)return fail();
 if(login)return startSession(req,env,id,'customer');
 await track(env,id,act==='enable'?'Authenticator enabled':'Authenticator disabled');
 return redirect('/account/authenticator');
}
