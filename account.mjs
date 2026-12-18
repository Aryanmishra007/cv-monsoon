import {accessFor} from './services.mjs';
import {passUntil} from './access.mjs';
import {factor} from './factor.mjs';
import {dashboard as operations} from './dashboard.mjs';
import {track} from './activity.mjs';
import {settings} from './builder.mjs';
import {session,submit,redirect} from './auth.mjs';
import {mobileFlow} from './otp.mjs';
import {emailRecovery} from './recovery.mjs';

const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const screens={
  '/login':{role:'customer',mode:'login',title:'Welcome back'},
  '/register':{role:'customer',mode:'register',title:'Create your account'},
  '/admin/login':{role:'admin',mode:'login',title:'Admin sign-in'},
  '/admin/setup':{role:'admin',mode:'setup',title:'Set up administrator'},
  '/logout':{role:'customer',mode:'logout'},
  '/admin/logout':{role:'admin',mode:'logout'},
  '/account':{role:'customer'},
  '/admin':{role:'admin'}
};
const mark='<span class="monsoon-mark" aria-hidden="true"><i></i><i></i><i></i></span>';
function page(title,role,body,status=200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="description" content="Preview an ATS-friendly resume from CV Monsoon."><meta property="og:image" content="https://cv-monsoon.netlify.app/share.png"><meta property="og:type" content="website"><meta property="og:title" content="CV Monsoon | Resume studio"><meta name="twitter:card" content="summary_large_image"><meta name="description" content="Preview an ATS-friendly resume from CV Monsoon."><meta property="og:image" content="https://cv-monsoon.netlify.app/share.png"><meta property="og:type" content="website"><meta property="og:title" content="CV Monsoon | Resume studio"><meta name="twitter:card" content="summary_large_image"><title>${title} | CV Monsoon</title><link rel="icon" href="/favicon.svg?v=27"><link rel="stylesheet" href="/style.css?v=31"><script defer src="/password.js"></script><script src="/theme.js?v=27"></script></head><body class="account-view ${role}-view">
<header><a href="/" class="brand" aria-label="CV Monsoon home">${mark}<span class="brand-text"><b>CV</b> Monsoon</span></a><nav class="site-nav" aria-label="Primary"><a href="/login">Customer sign-in</a><a href="/">Home</a></nav></header>
<main class="account-main" data-view="${role}"><aside class="account-art" aria-hidden="true">${role==="admin"?'<div class="adminPoster"><span>CV Monsoon</span><strong>Admin workspace</strong><p>Customer access, activity and feedback in one place.</p></div>':''}<div class="poster"><div class="folio"><div class="sheet"><strong>Priya Sharma</strong><small>Product Designer</small><b>EXPERIENCE</b><i></i><i></i><i></i><b>SKILLS</b><i></i><i></i></div><div class="grade"><span>ATS</span> format</div><div class="match">✓ &nbsp; Skills matched</div></div><div class="headline">Your resume,<br><em>ready for the role.</em></div><p>Compare your skills with a job description and see which details need more evidence.</p></div></aside><section class="account-card"><p class="eyebrow">${role==='admin'?'ADMINISTRATION':'CUSTOMER ACCOUNT'}</p><h1>${title}</h1>${body}</section></main><footer><a href="/">CV Monsoon</a><a href="/about-us">About us</a><a href="/privacy">Privacy</a> <a href="/terms">Terms</a> <a href="/support">Support</a></footer></body></html>`,{
    status,headers:{'content-type':'text/html; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'same-origin','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}
  });
}
function form(path,screen,error,status) {
  const {title,role,mode}=screen;
  const creating=mode!=='login';
  const action=mode==='setup'?'Create admin account':creating?'Create customer account':'Sign in';
  const helper=role==='admin'?'Manage CV Monsoon with your administrator account.':creating?'Create an account to use the resume studio.':'Sign in to use the resume studio and download your resume.';
  const errorText=error?'<p class="login-error" role="alert">'+escape(error)+'</p>':'';
  const code=mode==='setup'?'<label>One-time setup code<input name="setup_code" type="password" autocomplete="off" required maxlength="64"></label>':'';
  if(role==='customer'){
    const tab=(href,text,on)=>'<a href="'+href+'" '+(on?'aria-current="page"':'')+'>'+text+'</a>';
    const tabs='<nav class="switcher" aria-label="Account">'+tab('/login','Sign in',!creating)+tab('/register','Create account',creating)+'</nav>';
    const ways='<div class="or">or sign in with a code</div><div class="ways"><a href="/login/email"><svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M3 6l9 7 9-7"/></svg>Email OTP</a><a href="/login/authenticator"><svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 18h4"/></svg>Authenticator</a></div>';
    return page(title,role,'<p>'+(creating?'Create 2 resumes free per account, then ₹99 per new resume. Edit and download saved resumes at no extra cost.':'Sign in to continue to your resume studio.')+'</p>'+tabs+errorText+
      '<form class="account-form" method="post" action="'+path+'"><label>Email address<input name="email" type="email" placeholder="you@example.com" autocomplete="username" required maxlength="254"></label>'+
      '<div class="passrow"><label for="pw">Password</label>'+(creating?'':'<a href="/forgot-password">Forgot password?</a>')+'</div><input id="pw" name="password" type="password" required maxlength="128" '+(creating?'minlength="12" autocomplete="new-password" placeholder="At least 12 characters"':'autocomplete="current-password" placeholder="Enter your password"')+'>'+(creating?'<div class="signupNote">Use at least 12 characters. We use your email for sign-in and account recovery. Your password is stored as a hash. No resume is needed to sign up. Read our <a href="/privacy" target="_blank" rel="noopener">Privacy notice</a> and <a href="/terms" target="_blank" rel="noopener">Terms</a>.</div>':'')+'<button class="primary" type="submit">'+(creating?'Create account':'Sign in')+' <span aria-hidden="true">→</span></button></form>'+(creating?'<p><a href=/support>Need help?</a></p>':ways),status);
  }
  const alternate=(mode==='setup'?'<a href="/admin/login">Back to admin sign-in</a>':'');
  return page(title,role,'<p>'+helper+'</p>'+errorText+'<form class="account-form" action="'+path+'" method="post"><label>Email address<input type="email" name="email" autocomplete="username" required maxlength="254"></label>'+code+'<label>Password<input type="password" name="password" autocomplete="'+(creating?'new-password':'current-password')+'" required maxlength="128" '+(creating?'minlength="12" aria-describedby="password-help"':'')+'></label>'+(creating?'<p id="password-help">Use at least 12 characters.</p>':'')+'<button class="primary" type="submit">'+action+'</button></form><p class="account-secondary">'+alternate+'</p>',status);
}
function dashboard(role,identity){
  const admin=role==='admin';
  const detail=admin?'<a class="primary" href="/admin/ai">Configure Qwen</a><dl class="account-details"><dt>Role</dt><dd>Administrator</dd><dt>Studio access</dt><dd>Customer sign-in required</dd></dl>':'<a class="primary" href="/#studio">Open resume studio</a>';
  return page(admin?'Admin dashboard':'Your workspace',role,'<p>Signed in as <strong>'+escape(identity.email.replace(/^phone:/,''))+'</strong>.</p>'+detail+'<form action="'+(admin?'/admin/logout':'/logout')+'" method="post"><button type="submit">Sign out</button></form>');
}
const profileFields={name:'Full name',role:'Target role',city:'City',phone:'Phone',skills:'Core skills',education:'Education'};
async function profilePage(request,env,identity){
 const scope=await accessFor(env,identity.id);
 const passStatus=(scope.rows?.length?scope.rows.map(r=>r.product).join(', '):scope.until?'Full workspace active until '+new Date(scope.until*1000).toLocaleDateString('en-IN'):'Resume Builder · Free plan')+' · 2 free resumes per account for life · ₹99 per additional resume · Free edits and downloads';
  const user=identity.email;
  const query=(sql,...vars)=>env.DB.prepare(sql).bind(...vars);
  await query('CREATE TABLE IF NOT EXISTS customer_profiles(owner TEXT PRIMARY KEY, details TEXT NOT NULL)').run();
  if(request.method==='POST'){
    if(request.headers.get('origin')!==new URL(request.url).origin)return new Response('Invalid origin',{status:403});
    const data=await request.formData();
    const values=Object.fromEntries(Object.keys(profileFields).map(k=>[k,String(data.get(k)||'').trim().slice(0,180)]));
    await query('INSERT OR REPLACE INTO customer_profiles(owner,details) VALUES(?,?)',user,JSON.stringify(values)).run();await track(env,identity.id,"Profile updated");
    return redirect('/account?saved=1');
  }
  const row=await query('SELECT details FROM customer_profiles WHERE owner=?',user).first();
  const p=JSON.parse(row?.details||'{}');
  if(new URL(request.url).pathname==='/account/profile')return Response.json({...p,email:user.startsWith('phone:')?'':user},{headers:{'cache-control':'private,no-store'}});
  const inputs=Object.entries(profileFields).map(([k,label])=>'<label>'+label+'<input name="'+k+'" maxlength="180" value="'+escape(p[k]||'')+'"></label>').join('');
  const filled=Object.keys(profileFields).filter(k=>p[k]).length;
  const saved=new URL(request.url).searchParams.has('saved');
  return page('My account','customer','<div class="profilewrap"><aside><div class="avatar">'+escape((p.name||user).slice(0,1).toUpperCase())+'</div><h2>'+escape(p.name||'Your profile')+'</h2><p>'+escape(user.replace(/^phone:/,''))+'</p><p><strong>'+escape(passStatus)+'</strong></p><progress max="6" value="'+filled+'"></progress><p>'+filled+' of 6 profile fields filled</p><a class="primary" href="/#studio">Open resume studio →</a><a href="/#library">My resumes</a><a href="/#upload">Improve my resume</a><a href="/account/authenticator">Authenticator app · Microsoft or Google Authenticator</a><a href="/account/activity">Manage devices</a><a href="/forgot-password">Set or reset password</a><form method="post" action="/logout"><button>Sign out</button></form></aside><article><h2>Personal details</h2><p>Save the details you want to reuse in new resumes.</p>'+(saved?'<p role="status">Profile saved.</p>':'')+'<form method="post" action="/account" class="account-form"><div class="entrygrid">'+inputs+'</div><button class="primary">Save profile</button></form></article></div>');
}
export async function accountPage(request,env){
  const path=new URL(request.url).pathname;
  if(path==='/admin'||path==='/account/activity')return operations(request,env,page,escape);
  if(path==='/account/authenticator'||path==='/login/authenticator')return factor(request,env,page);
  if((path==='/account'||(path==='/account/profile'&&request.method==='GET'))&&['GET','HEAD','POST'].includes(request.method)){
    const who=await session(request,env,'customer');
    return who?profilePage(request,env,who):redirect('/login');
  }
  if(path==='/admin/ai')return settings(request,env,page);
  if(path==='/forgot-password'||path==='/login/email') return emailRecovery(request,env,page);
  if(path==='/login/mobile') return mobileFlow(request,env,page);
  const screen=Object.hasOwn(screens,path)?screens[path]:null;
  if(!screen) return null;
  const {role,mode}=screen;
  const login=role==='admin'?'/admin/login':'/login';
  if(request.method==='POST'&&mode){
    const result=await submit(request,env,mode,role);
    if(result instanceof Response) return result;
    return mode==='logout'?page('Sign-out issue',role,'<p>'+escape(result.error)+'</p>',result.status):form(path,screen,result.error,result.status);
  }
  if(!['GET','HEAD'].includes(request.method)||mode==='logout') return new Response('Method not allowed',{status:405});
  const identity=await session(request,env,role);
  if(identity&&mode) return redirect(role==='admin'?'/admin':'/#studio');
  if(mode) return form(path,screen);
  return identity?dashboard(role,identity):redirect(login);
}
