let pool,until=0;
export async function jobs(){
 if(!pool||Date.now()>until){
 const r=await fetch('https://jobicy.com/api/jobs?count=100',{signal:AbortSignal.timeout(6500),redirect:'error',headers:{Accept:'application/json'}});
 if(!r.ok)throw Error('Job feed unavailable');
 const data=await r.json();
 const clean=v=>String(v??'').replace(/<[^>]+>/g,'').replaceAll('&amp;','&').slice(0,140);
 pool=data.jobs.slice(0,100).filter(j=>/^https:\/\/(www\.)?jobicy\.com\//.test(j.url)).map(j=>({published:Date.parse(j.pubDate)||0,expires:j.expiryDate?Date.parse(j.expiryDate)||0:null,intern:/intern(ship)?|trainee|apprentice/i.test([j.jobTitle,j.jobType,j.jobLevel].join(" ")),role:clean(j.jobTitle),company:clean(j.companyName),geo:clean(j.jobGeo),url:j.url}));
 until=Date.now()+300000;
 }
 return Response.json(currentJobs(pool),{headers:{'Cache-Control':'no-store'}});
}
export function currentJobs(items,now=Date.now()){
 const start=Math.floor((now+19800000)/86400000)*86400000-19800000;
 return items.filter(j=>j.published>=start&&j.published<=now&&(j.expires===null||j.expires>now)).sort((a,b)=>b.published-a.published);
}
