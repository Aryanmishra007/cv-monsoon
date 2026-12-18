import {fulfill} from './fulfill.mjs';
import {session,redirect} from './auth.mjs';
import {ensureAccess,deadline,passUntil} from './access.mjs';
import {sql,nowSec} from './activity.mjs';
import {prices} from './plans.mjs';

export const enabled=e=>e.COMMERCIAL_CHECKOUT==='enabled'&&/^rzp_live_[a-zA-Z0-9]+$/.test(e.RAZORPAY_KEY_ID)&&!!e.RAZORPAY_KEY_SECRET;
async function razor(e,row){
 const id=row.link||'';
 const res=await fetch('https://api.razorpay.com/v1/payment_links/'+id,{
 method:id?'GET':'POST',redirect:'error',signal:AbortSignal.timeout(12000),
 headers:{Authorization:'Basic '+btoa(e.RAZORPAY_KEY_ID+':'+e.RAZORPAY_KEY_SECRET),'Content-Type':'application/json'},
 body:id?undefined:JSON.stringify({amount:row.amount,currency:'INR',description:'CV Monsoon '+row.product,reference_id:row.ref,accept_partial:false,expire_by:row.created+1800,notify:{sms:false,email:false},reminder_enable:false})
 });
 if(!res.ok)throw Error();
 const x=await res.json();
 if(!/^plink_[a-zA-Z0-9]+$/.test(x.id)||id&&id!==x.id||x.reference_id!==row.ref||x.currency!=='INR'||x.amount!==row.amount)throw Error();
 return x;
}
export async function billing(req,env,page){
 const me=await session(req,env,'customer');
 if(!me)return redirect('/login');
 const view=(s,status=200)=>page('Full combo','customer',s+'<p><a href="/">Back to workspace</a></p>',status);
 if(!enabled(env))return view('Checkout is not available yet.',503);
 if(req.method!=='GET'&&req.method!=='POST')return new Response(null,{status:405});
 const post=req.method==='POST';
 if(post&&(req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')))return new Response(null,{status:403});
 const params=post?new URLSearchParams(await req.text()):new URL(req.url).searchParams;
 const action=post?params.get('action'):'';
 const product=params.get('product')||'Full combo',amount=prices.get(product);
 if(!amount)return view('Unknown product',400);
 const q=(s,...a)=>sql(env,s,...a),now=nowSec(),owner=me.id;
 await ensureAccess(env);
 await q('CREATE TABLE IF NOT EXISTS orders_cv(ref TEXT PRIMARY KEY,owner TEXT,amount INTEGER,created INTEGER,link TEXT UNIQUE,used INTEGER)').run();
 await q('CREATE UNIQUE INDEX IF NOT EXISTS open_cv ON orders_cv(owner) WHERE used IS NULL').run();
 const form=(a,t)=>'<form method="post"><input type="hidden" name="product" value="'+product+'"><button class="primary" name="action" value="'+a+'">'+t+'</button></form>';
 try{
 let row=await q('SELECT * FROM orders_cv WHERE owner=? AND used IS NULL',owner).first();
 if(!row){
 if(await passUntil(env,owner))return view('Your workspace is already active.');
 if(action!=='buy')return view('<p>'+product+' · One payment, no automatic renewal.</p>'+form('buy','Continue to Razorpay · ₹'+amount/100));
 row={ref:crypto.randomUUID(),amount,product,created:now};
 await q('INSERT INTO orders_cv(ref,owner,amount,created) VALUES(?,?,?,?)',row.ref,owner,amount,now).run();
 }
 const matches=[...prices].filter(([,price])=>price===row.amount);
 if(matches.length!==1||matches[0][0]!==product)return view('Check your pending order before selecting another product.',409);
 row.product=product;
 if(!row.link&&now-row.created>=1800){
 await q('DELETE FROM orders_cv WHERE ref=? AND link IS NULL',row.ref).run();
 return redirect('/billing');
 }
 const x=await razor(env,row);
 if(!row.link)await q('UPDATE orders_cv SET link=? WHERE ref=?',x.id,row.ref).run();
 if(x.status==='paid'&&x.amount_paid===row.amount){
 await fulfill(env,{...row,owner,link:x.id},x);
 return redirect('/?paid=1#home');
 }
 if(['expired','cancelled'].includes(x.status)&&!x.amount_paid){
 await q('UPDATE orders_cv SET used=-1 WHERE ref=? AND used IS NULL',row.ref).run();return redirect('/billing');
 }
 if(!/^https:\/\/(rzp\.io|rzp\.io\.in|razorpay\.com)\/[a-zA-Z0-9_/-]+$/.test(x.short_url))throw Error();
 return view('<p>Payment pending. Complete checkout in the new tab, then return to verify.</p><a target="_blank" rel="noopener noreferrer" href="'+x.short_url+'">Pay ₹'+row.amount/100+' on Razorpay ↗</a>'+form('verify','Verify payment and open studio'));
 }catch{return view('Unable to confirm payment. Do not pay twice. Return here to check your existing order.',503)}
}
