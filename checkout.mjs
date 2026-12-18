import {prices} from './plans.mjs';export {prices};
export const ready=e=>/^rzp_test_[a-zA-Z0-9]+$/.test(e.RAZORPAY_KEY_ID)&&!!e.RAZORPAY_KEY_SECRET;
export async function checkout(e,plan,id='',reference=''){
 if(!ready(e)||!prices.has(plan)||id&&!/^plink_[a-zA-Z0-9]+$/.test(id))throw Error();
 if(!id&&reference&&!/^[a-f0-9-]{36}$/.test(reference))throw Error();
 const amount=prices.get(plan);
 const response=await fetch('https://api.razorpay.com/v1/payment_links/'+id,{
 method:id?'GET':'POST',redirect:'error',signal:AbortSignal.timeout(12000),
 headers:{Authorization:'Basic '+btoa(e.RAZORPAY_KEY_ID+':'+e.RAZORPAY_KEY_SECRET),'Content-Type':'application/json'},
 body:id?undefined:JSON.stringify({amount,currency:'INR',description:'CV Monsoon test - '+plan,reference_id:reference||crypto.randomUUID(),notify:{sms:false,email:false},reminder_enable:false})});
 if(!response.ok)throw Error();
 const link=await response.json();
 if(!/^plink_[a-zA-Z0-9]+$/.test(link.id)||id&&id!==link.id||link.amount!==amount||link.currency!=='INR'||link.description!=='CV Monsoon test - '+plan)throw Error();
 const url=new URL(link.short_url);
 if(url.username||url.password||url.port||url.protocol!=='https:'||!['rzp.io','rzp.io.in','razorpay.com'].includes(url.hostname))throw Error();
 return {id:link.id,url:url.href,paid:link.status==='paid'&&link.amount_paid===amount};
}
