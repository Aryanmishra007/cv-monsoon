import {ledger} from './plan.mjs';
import {ready as live} from './payu.mjs';
import {proposedInbox,publicInbox} from './inbox.mjs';
import {checkout,ready,prices} from './checkout.mjs';
import {offers} from './access.mjs';
import {ensureAccess,deadline,passUntil} from './access.mjs';
import {session,redirect} from './auth.mjs';
import {sql,nowSec,logRow} from './activity.mjs';
const time=t=>t?new Date((t+19800)*1000).toISOString().slice(0,16).replace('T',' '):'—';
export async function dashboard(req,env,page,esc){
 const url=new URL(req.url),admin=url.pathname==='/admin',role=admin?'admin':'customer';
 const me=await session(req,env,role);
 if(!me)return redirect(admin?'/admin/login':'/login');
 const q=(s,...a)=>sql(env,s,...a),now=nowSec(),today=Math.floor((now+19800)/86400)*86400-19800;
 if(admin)await ensureAccess(env);
 const act=(id,name,label,confirm=false)=>{
  const pass=['day','month','endpass'].includes(name);
  const form='<form action="'+url.pathname+'" method="post"><input type="hidden" name="id" value="'+esc(id)+'"><input type="hidden" name="action" value="'+name+'">'+(confirm||pass?'<input type="hidden" name="confirm" value="yes">':'')+'<button class="primary" type="submit">'+(confirm||pass?'Confirm ':'')+label+'</button></form>';
  if(!pass||confirm)return form;
  return '<details><summary>'+label+'</summary><p>'+(name==='endpass'?'Return this customer to preview?':'Access until at least '+time(deadline(now,name))+' IST')+'</p>'+form+'</details>';
 };
 if(req.method==='POST'){
  if(req.headers.get('origin')!==url.origin||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return new Response('Forbidden',{status:403});
  const raw=await req.text();
  if(raw.length>512)return new Response(null,{status:413});
  const f=new URLSearchParams(raw),id=f.get('id'),a=f.get('action');
  if(admin&&a==='testCheckout'){
   const plan=f.get('plan');
   try{
    const result=await checkout(env,plan,id||"",f.get("reference")||"");
    return page('Razorpay sandbox',role,'<p>Test only · '+esc(plan)+' · ₹'+prices.get(plan)/100+' · No access changes</p>'+(result.paid?'<strong>Test payment verified</strong>':'<a target="_blank" rel="noopener noreferrer" href="'+esc(result.url)+'">Open test checkout ↗</a><form method="post"><input type="hidden" name="id" value="'+esc(result.id)+'"><input type="hidden" name="plan" value="'+esc(plan)+'"><button name="action" value="testCheckout">Verify test payment</button></form>')+'<a href="/admin">Back to dashboard</a>');
   }catch{return page('Test checkout unavailable',role,'<p>Check the Razorpay test credentials and try again.</p><a href="/admin">Back</a>',503)}
  }
  const labels={day:'Grant 24 hours',month:'Grant 1 month',endpass:'Revoke access',pause:'Pause',resume:'Reactivate',revoke:'Sign out everywhere',others:'Sign out other devices'};
  if(!(admin?['pause','resume','revoke','day','month','endpass'].includes(a):a==='others'&&id===me.id))return new Response(null,{status:403});
  const user=await q("SELECT email FROM accounts WHERE role='customer' AND id=?",id).first();
  if(!user)return new Response(null,{status:404});
  if(f.get('confirm')!=='yes')return page('Confirm change',role,'<p>'+esc(user.email)+'</p>'+act(id,a,labels[a],true)+'<a href="'+url.pathname+'">Cancel</a>');
  const ops=[logRow(env,me.id,labels[a],id)];
  if(['day','month','endpass'].includes(a)){
    await q('CREATE TABLE IF NOT EXISTS pass_window(owner TEXT PRIMARY KEY, start_sec INTEGER, end_sec INTEGER, term TEXT)').run();
    ops.push(a==='endpass'?q('DELETE FROM pass_window WHERE owner=?',id):q('INSERT INTO pass_window SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM access_passes WHERE owner=? AND until_sec>=?) ON CONFLICT(owner) DO UPDATE SET start_sec=excluded.start_sec,end_sec=excluded.end_sec,term=excluded.term',id,now,deadline(now,a),a,id,deadline(now,a)));
    ops.push(a==='endpass'?q('DELETE FROM access_passes WHERE owner=?',id):q('INSERT INTO access_passes(owner,until_sec) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET until_sec=max(until_sec,excluded.until_sec)',id,deadline(now,a)));
    await env.DB.batch(ops);
    const saved=await passUntil(env,id);
    if(a==='endpass'?saved!==0:saved<deadline(now,a))return page('Check access',role,'<p>Could not verify this change. Check the customer status before retrying.</p><a href="/admin">Customer access</a>',503);
    return redirect('/admin?done=1&q='+encodeURIComponent(user.email)+'#customer-access');
  }
  if(a==='pause')ops.push(q('INSERT OR IGNORE INTO paused VALUES (?)',id));
  if(a==='resume')ops.push(q('DELETE FROM paused WHERE id=?',id));
  else ops.push(a==='others'?q('DELETE FROM sessions WHERE account_id=? AND token_hash<>?',id,me.current_hash):q('DELETE FROM sessions WHERE account_id=?',id));
  await env.DB.batch(ops);
  return redirect(url.pathname+'?done=1');
 }
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405});
 const search=(url.searchParams.get('q')||'').slice(0,128).trim().toLowerCase();
 const offset=k=>Math.max(0,Math.min(1000000,parseInt(url.searchParams.get(k))||0));
 const pager=(k,n,size)=>{const link=(delta,label)=>{const p=new URLSearchParams(url.search);p.set(k,offset(k)+delta);return '<a href="?'+esc(p.toString())+'">'+label+'</a>'};return (offset(k)?link(-size,'← Previous'):'')+' '+(n>size?link(size,'Next →'):'')};
 let body='<div class="ops">'+(url.searchParams.has('done')?'<p role="status">Change saved. Workspace passes apply to the customer login. Switch to the customer tab or refresh access.</p>':'');
 if(admin){
  await q("CREATE TABLE IF NOT EXISTS resume_provider (id INTEGER PRIMARY KEY,cipher TEXT NOT NULL)").run();
  const connected=await q("SELECT id FROM resume_provider WHERE id=1").first();
  await q('CREATE TABLE IF NOT EXISTS feedback(owner TEXT,rating INTEGER,body TEXT,stamp INTEGER,PRIMARY KEY(owner,stamp))').run();
  const notes=(await q('SELECT email,rating,body,stamp FROM feedback f JOIN accounts a ON a.id=f.owner ORDER BY stamp DESC LIMIT 21 OFFSET ?',offset('notes')).all()).results;
  body+='<details><summary>Customer feedback &amp; support</summary><p>'+ (publicInbox(env)?'Public support email: '+esc(publicInbox(env)):'Draft support address (not public): '+esc(proposedInbox))+'</p>'+ (notes.length?notes.slice(0,20).map(n=>'<article><strong>'+esc(n.email)+' · '+(n.rating==null?'Support request':n.rating+'/5')+'</strong><small> · '+time(n.stamp)+' IST</small><p>'+esc(n.body)+'</p></article>').join(''):'No feedback yet.')+pager('notes',notes.length,20)+'</details><p>Two lifetime free resumes · ₹99 per additional resume</p><p>Resume writing · '+(connected?'Credentials saved — run a sample test to verify':'Offline · connect Workers AI')+'</p>';
  await ledger(env);
  const [usage,money,newUsers,events]=await Promise.all([
   q("SELECT count(*) total,coalesce(sum(min(n,2)),0) free,coalesce(sum(max(0,n-2-gift)),0) paid,coalesce(sum(n),0) generated,coalesce(sum(admin),0) admins FROM (SELECT owner,sum(period IN ('free-lifetime','credit99')) n,sum(period='admin99') admin,sum(period='free-lifetime')>=3 gift FROM generations WHERE period!='holding' GROUP BY owner)").first(),
   q("SELECT count(payment) verified,coalesce(sum(CASE WHEN payment IS NOT NULL THEN coalesce(amount,49) ELSE 0 END),0) revenue,coalesce(sum(payment IS NULL AND state='Failed'),0) failed FROM payu_orders p LEFT JOIN order_details d ON d.tx=p.tx").first(),
   q("SELECT count(*) n FROM accounts WHERE role='customer' AND created_at>=?",today).first(),
   q("SELECT count(*) requests,coalesce(sum(kind='error'),0) errors FROM studio_events WHERE stamp>=?",today).first()]);
  body='<nav><a href="/">Use CV Monsoon</a> · Admin Access — Unlimited</nav>'+body;
  body+='<h2>Studio activity</h2><p>New customers today '+newUsers.n+' · Customer resumes '+usage.generated+' · Free '+usage.free+' · Paid '+usage.paid+' · Admin resumes '+usage.admins+'</p><p>Verified payments '+money.verified+' · Failed '+money.failed+' · Revenue ₹'+money.revenue+'</p><p>AI requests today '+events.requests+' · Failed or fallback '+events.errors+'</p>';
  const providers=[
   ['Netlify hosting & logs','https://app.netlify.com/',env.NETLIFY],
   ['Turso database & encrypted storage','https://turso.tech/app',env.TURSO_DATABASE_URL],
   ['Cloudflare Workers AI','https://dash.cloudflare.com/',connected],
   ['Brevo email','https://app.brevo.com/',env.BREVO_API_KEY&&env.BREVO_SENDER_EMAIL],
   ['PayU checkout','https://dashboard.payu.in/',live(env)]
  ];
  body+='<details><summary>Services &amp; upgrades</summary><p>Checked '+time(now)+' IST · Database connected · Authentication via CV Monsoon</p>'+providers.map(([name,url,on])=>'<p><a rel="noopener noreferrer" target="_blank" href="'+url+'">'+name+' ↗</a> · '+(on?'Configured':'Inactive or unavailable')+' · Usage unavailable</p>').join('')+'</details>';
  const [stats,counts,userRows]=await Promise.all([q("SELECT count(distinct actor) people,count(*) hits FROM audit JOIN accounts ON accounts.id=actor WHERE action='Sign in' AND role='customer' AND stamp>=?",today).first(),q("SELECT count(*) total,(SELECT count(*) FROM sessions s JOIN accounts x ON s.account_id=x.id WHERE x.role='customer' AND expires_at>?) active FROM accounts WHERE role='customer'",now).first(),q("SELECT a.id,email,p.id paused,(SELECT until_sec FROM access_passes WHERE owner=a.id) pass_until,(SELECT count(*) FROM sessions WHERE account_id=a.id AND expires_at>?) active,(SELECT count(*) FROM audit WHERE actor=a.id AND action='Sign in' AND stamp>=?) logins,(SELECT max(stamp) FROM audit WHERE actor=a.id AND action='Sign in') last FROM accounts a LEFT JOIN paused p ON p.id=a.id WHERE role='customer' AND instr(lower(email),?)>0 ORDER BY created_at DESC,a.id LIMIT 11 OFFSET ?",now,now-2592000,search,offset('users')).all()]);
  const users=userRows.results;
  body+='<nav><a href="/admin/ai">Configure Qwen</a><form method="post" action="/admin/logout"><button>Sign out</button></form></nav><div class="metrics">'+[['Customers',counts.total],['Unique today',stats.people],['Sign-ins today',stats.hits],['Open sessions',counts.active]].map(([label,n])=>'<div>'+label+'<strong>'+n+'</strong></div>').join('')+'</div><h2 id="customer-access">Customer access</h2><p>Select a duration, then confirm below it. Existing longer passes are preserved.</p><form><input type="search" placeholder="Find customer by email" aria-label="Search email" name="q" value="'+esc(search)+'"><button>Search</button> <a href="/admin">Clear</a></form><div class="scroll"><table><tr><th>Customer</th><th>Last sign-in · IST</th><th>Sign-ins (30 days)</th><th>Sessions</th><th>Workspace access · IST</th><th>Manage</th></tr>'+users.slice(0,10).map(u=>'<tr><td>'+esc(u.email)+(u.paused?' · Paused':'')+'</td><td>'+time(u.last)+'</td><td>'+u.logins+'</td><td>'+u.active+'</td><td>'+(u.pass_until>now?'Active until '+time(u.pass_until)+' IST':'Preview only')+act(u.id,'day','Grant 24 hours')+act(u.id,'month','Grant 1 month')+(u.pass_until>now?act(u.id,'endpass','Revoke access'):'')+'</td><td>'+act(u.id,u.paused?'resume':'pause',u.paused?'Reactivate':'Pause')+act(u.id,'revoke','Sign out everywhere')+'</td></tr>').join('')+'</table></div>'+pager('users',users.length,10);
 }else body+='<a href="/account">← My account</a>'+act(me.id,'others','Sign out other devices');
 if(!admin)return page('My devices',role,body+'</div>');
 const events=(await q('SELECT a.email,e.action,t.email target,e.stamp FROM audit e JOIN accounts a ON a.id=e.actor LEFT JOIN accounts t ON t.id=e.target WHERE stamp>=? AND '+(admin?'(instr(lower(a.email),?)>0 OR instr(lower(t.email),?)>0)':'actor=?')+' ORDER BY stamp DESC,seq DESC LIMIT 26 OFFSET ?',now-2592000,...(admin?[search,search]:[me.id]),offset('events')).all()).results;
 return page(admin?'Admin dashboard':'My activity',role,body+'<h2>Recent activity</h2><p>Last 30 days · India time · Tracking starts with this update.</p><div class="scroll"><table><tr><th>When · IST</th><th>Account</th><th>Action</th></tr>'+events.slice(0,25).map(e=>'<tr><td>'+time(e.stamp)+'</td><td>'+esc(e.email)+'</td><td>'+esc(e.action)+(e.target?' · '+esc(e.target):'')+'</td></tr>').join('')+'</table></div>'+pager('events',events.length,25)+'</div>');
}
