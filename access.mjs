import {plans,planCards} from './plans.mjs';
export const offers="<section class=\"offers\" id=\"plans\"><p class=\"eyebrow\">PLANS · COMING SOON</p><h2>Choose what you need</h2><p>Proposed prices in INR. Checkout is not available yet.</p><div class=\"offerGrid\">"+plans.map(p=>'<article><b>'+p.name+'</b><h3>₹'+p.price+'</h3><small>'+p.term+'</small><p>'+p.features+'</p></article>').join('')+'</div></section>';
import {sql,nowSec} from './activity.mjs';
const initialized=new WeakMap();
export function ensureAccess(env){
 if(!initialized.has(env.DB))initialized.set(env.DB,sql(env,'CREATE TABLE IF NOT EXISTS access_passes (owner TEXT PRIMARY KEY, until_sec INTEGER NOT NULL)').run().catch(error=>{initialized.delete(env.DB);throw error}));
 return initialized.get(env.DB);
}
export async function passUntil(env,id){
 if(!id)return 0;
 await ensureAccess(env);
 return (await sql(env,'SELECT until_sec FROM access_passes WHERE owner=? AND until_sec>?',id,nowSec()).first())?.until_sec||0;
}
export function deadline(now,period){
 if(period==='day')return now+86400;
 if(period!=='month')throw Error('Unknown duration');
 const date=new Date((now+19800)*1000),day=date.getUTCDate();
 date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+1);
 const end=new Date(date);end.setUTCMonth(end.getUTCMonth()+1,0);
 date.setUTCDate(Math.min(day,end.getUTCDate()));
 return date.getTime()/1000-19800;
}
export function preview(html,live=false){
 const pricing=live?offers.replace('PLANS · COMING SOON','PLANS').replace('Proposed prices in INR. Checkout is not available yet.','Only Full combo is available. Other prices are proposed.')+'<a class="primary" href="/billing">Full combo · Checkout or verify payment</a>':'<section id="plans" class="publicBand freeCard"><span id="pricing" aria-hidden="true"></span><h2>Plans and pricing</h2>'+planCards+'<p>All sample layouts and example results are included. Checkout is not available yet.</p><a href="/support">Get help</a></section>';
 const start=html.slice(0,html.indexOf('<nav class="site-nav"'));
 const gallery=html.slice(html.indexOf('<div class="swatches">'),html.indexOf('<section hidden id="pricing"'))
 .replace(/<button data-layout="(\w+)"[^>]*>/g,'<a href="/examples/$1.png" target="_blank" rel="noopener">')
 .replaceAll('</button>','</a>').replace(/<div><a target="_blank"[^]*?<\/div>/g,'');
 return start+'<nav class="site-nav"><a href="/account">My account</a><form action="/logout" method="post"><button>Sign out</button></form></nav></header><main><section class="showcase previewOnly"><div class="sampleHero"><div><p class="eyebrow">FREE PREVIEW</p><h1>Picture your next role.</h1><p>Explore 12 sample resumes. Full workspace access is required to create and export resumes. Paid plans are not available yet.</p><a class="primary" href="#plans">See pricing ↓</a> <a href="/?refresh=access">Refresh access</a></div><div class="paperFan" aria-hidden="true"><img src="/examples/ledger.png" alt=""><img src="/examples/graduate.png" alt=""><img src="/examples/classic.png" alt=""></div></div><div class="trialNav"><a href="#templates">12 templates ↓</a><a href="#tour">Sample results ↓</a><a href="/account">Account &amp; security</a></div><section class="showcase"><h2 id="tour">Inside the workspace</h2><div class="demoCards"><article class="matchPanel"><strong>ATS keyword coverage · Sample</strong><progress value="80" max="100" aria-label="Sample keyword coverage"></progress><p>80% · 4 of 5 terms matched</p><small>Excel, SQL, Tableau and reporting matched. Forecasting is missing. Illustrative example only.</small></article><article><strong>AI coach · Sample</strong><p>“How can I improve my project bullet?”</p><p>Describe what you built, who used it and one result you can verify.</p></article><article><strong>Job search · Sample</strong><p>Product analyst · Example Studio · Bengaluru</p><small>Illustration only. This is not a vacancy.</small></article><article><strong>Cover letter · Sample</strong><p>At my internship, I built a reporting dashboard that helped eight stores compare weekly sales.</p></article><article><strong>Recruiter outreach · Sample</strong><p>Example Labs · Campus hiring</p><small>Draft an introduction for an internship and review it before sending.</small></article><article><strong>Voice notes · Sample</strong><p>“I automated our weekly report.”</p><small>Turn spoken notes into editable resume details.</small></article><article><strong>My resumes · Sample</strong><p>Product analyst · Version 2</p><small>Reopen a draft and compare its keywords with an earlier version.</small></article><article><strong>Interview practice · Sample</strong><p>How did you measure the time your workflow saved?</p><small>Practice with AI Coach.</small></article></div></section><h2 id="templates">Resume templates</h2><div class="catalogTools"><input type="search" id="sampleQuery" aria-label="Search sample templates" placeholder="Search templates"><select aria-label="Career focus" id="sampleGroup"><option value="">All fields</option><option value="graduate campus">Students &amp; graduates</option><option value="tech specialist">Technology</option><option value="ledger brief advisory">Finance &amp; consulting</option><option value="impact executive">Management</option><option value="research portfolio">Research &amp; design</option></select><button type="button" id="clearSamples">Reset</button></div><p id="sampleCount" role="status"></p>'+gallery+pricing+'</main><footer><a href="/">CV Monsoon</a><a href="/about-us">About us</a><a href="/privacy">Privacy</a> <a href="/terms">Terms</a> <a href="/support">Support</a></footer><script src="/check-pass.js?v=3"></script></body></html>';
}
