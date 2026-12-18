import {sql} from './activity.mjs';
export const ready=e=>e.PAYU_ENABLED==='live'&&!!e.PAYU_KEY?.trim()&&!!e.PAYU_SALT?.trim();
export async function credits(e,id){
 await sql(e,'CREATE TABLE IF NOT EXISTS payu_orders(tx TEXT PRIMARY KEY, owner TEXT NOT NULL, payment TEXT UNIQUE)').run();
 return (await sql(e,'SELECT COUNT(payment) n FROM payu_orders WHERE owner=?',id).first()).n
}
async function hash(s){
 const b=await crypto.subtle.digest('SHA-512',new TextEncoder().encode(s));
 return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')
}
const origin='https://cv-monsoon.netlify.app';
const page=s=>new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CV Monsoon | Payment</title><main style="font:18px system-ui;max-width:480px;margin:10vh auto;color:#183456"><h2>CV Monsoon</h2>'+s+'<p><a href="/">Return to resume builder</a></p></main>',{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}})
export async function payu(req,e,user,plan){
 const url=new URL(req.url);
 if(!ready(e)||url.origin!==origin||req.method!=='POST')return new Response('Unavailable',{status:403});
 const key=e.PAYU_KEY.trim(),salt=e.PAYU_SALT.trim(),data=await req.formData();
 if(url.pathname==='/payu/start'){
 if(!user||req.headers.get('origin')!==origin||!plan?.trial||plan.used<plan.limit)return new Response('Unavailable',{status:403});
 const firstname=String(data.get('firstname')||'').trim(),phone=String(data.get('phone')||'');
 if(!/^[\p{L}\p{M} .'-]{1,50}$/u.test(firstname)||!/^\d{10}$/.test(phone)||/[|\r\n]/.test(user.email))return page('Check your name and 10-digit phone number.');
 const txnid=crypto.randomUUID().replaceAll('-','').slice(0,24),amount='99.00',productinfo='CV Monsoon Resume',email=user.email;
 const fields={key,txnid,amount,productinfo,firstname,email,phone,surl:origin+'/payu/result',furl:origin+'/payu/result',hash:await hash([key,txnid,amount,productinfo,firstname,email,...Array(10).fill(''),salt].join('|'))};
 await e.DB.batch([sql(e,'INSERT INTO payu_orders(tx,owner) VALUES(?,?)',txnid,user.id),sql(e,"INSERT INTO order_details VALUES(?,99,'Pending',?)",txnid,Math.floor(Date.now()/1000))]);
 return page('<p>One new resume · ₹99</p><form action="https://secure.payu.in/_payment" method="post">'+Object.entries(fields).map(([k,v])=>'<input type="hidden" name="'+k+'" value="'+v.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')+'">').join('')+'<button>Continue to PayU · UPI or card</button></form>')
 }
 const tx=data.get('txnid');
 if(!/^[a-f0-9]{24}$/.test(tx)||!await sql(e,'SELECT tx FROM payu_orders WHERE tx=?',tx).first())return new Response('Unknown order',{status:400});
 const command='verify_payment';
 const details=await sql(e,'SELECT amount FROM order_details WHERE tx=?',tx).first();
 if(details?.amount!==99)return new Response('Contact support for legacy orders',{status:409});
 if(data.has('status')||data.has('hash')){
 const extra=data.get('additionalCharges')||data.get('additional_charges');
 const parts=[salt,data.get('status'),...Array(5).fill(''),...['udf5','udf4','udf3','udf2','udf1','email','firstname','productinfo','amount','txnid'].map(k=>data.get(k)||''),key];
 if(extra)parts.unshift(extra);
 if(data.get('key')!==key||await hash(parts.join('|'))!==data.get('hash'))return new Response('Invalid signature',{status:403});
 }else if(req.headers.get('origin')!==origin)return new Response('Signature required',{status:403});
 
 try{
 const r=await fetch('https://info.payu.in/merchant/postservice.php?form=2',{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),body:new URLSearchParams({key,command,var1:tx,hash:await hash([key,command,tx,salt].join('|'))})});
 const result=r.ok&&await r.json(),p=result?.transaction_details?.[tx];
 if(p?.txnid===tx&&p.status==='failure'){
 const state=['usercancelled','cancelled'].includes(p.unmappedstatus)?'Cancelled':'Failed';
 await sql(e,'UPDATE order_details SET state=? WHERE tx=?',state,tx).run();
 return page(state+'. No credit was added. Return to your resume to retry.')
 }
 if(Number(result.status)===1&&p?.txnid===tx&&p.status==='success'&&p.unmappedstatus==='captured'&&/^99(?:\.0{1,2})?$/.test(p.amt)&&Number(p.transaction_amount??p.amt)===99&&(p.currency??p.transaction_currency??'INR')==='INR'&&/^\d+$/.test(p.mihpayid)){
 await sql(e,'UPDATE OR IGNORE payu_orders SET payment=? WHERE tx=? AND payment IS NULL',String(p.mihpayid),tx).run();
 if(await sql(e,'SELECT tx FROM payu_orders WHERE tx=? AND payment=?',tx,String(p.mihpayid)).first())return page('Payment verified. One resume credit was issued for this order.')
 }
 }catch{}
 return page('Payment not confirmed. If debited, do not pay again.<form method="post" action="/payu/result"><input type="hidden" name="txnid" value="'+tx+'"><button>Check payment again</button></form><a href="/support">Contact support</a>')
}
