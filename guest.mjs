import {planCards} from './plans.mjs';

export function guestView(html){
 const start=html.slice(0,html.indexOf('<nav class="site-nav"'));
 const cards=Array.from(html.matchAll(/<button data-layout="(\w+)"[^>]*><img [^>]*>([^<]+)<small>/g),([,id,name])=>'<a class="exampleLink" href="#studio/'+id+'"><img loading="lazy" src="/examples/'+id+'.png" width="300" height="388" alt="'+name+' sample resume"><strong>'+name+'</strong><span>View sample →</span></a>').join('');
 return start+`<nav class="site-nav" aria-label="Account"><a class="jumpCV" href="#templates">Templates</a><a class="jumpCV" href="#pricing">Pricing</a><a class="jumpCV" href="/support">Support</a><a href="/login">Sign in</a><a class="join" href="/register">Create account</a></nav></header>
 <main class="welcome"><section class="hero" id="home"><div><p class="eyebrow">CV MONSOON &nbsp; / &nbsp; RESUME STUDIO</p>
 <h1>Your experience.<br><em>Clearly written.</em></h1>
 <p class="lede">Compare 12 resume layouts for free. Job search and AI coaching are available with workspace access.</p>
 <a class="primary" href="#templates">Preview templates →</a><a class="browseRoles" href="/register">Create account ↗</a>
 <p class="trialMeta"><a href="#pricing">View pricing</a> · Samples only · No card required</p></div>
 <div class="art"><div class="orbit"></div><img class="resumeFolder" src="/resume-folder.png" alt="Illustrated folder with sample resume pages" fetchpriority="high"><div class="floating" aria-hidden="true">✓ &nbsp; 12 templates</div></div></section>
 <section class="publicBand" id="templates"><p class="eyebrow">THE COLLECTION</p><h2>12 resume templates</h2><p>Open any sample to see its layout. All examples use fictional details.</p><div class="cvFilter"><label for="cvQuery">Find a template</label><input type="search" id="cvQuery" placeholder="Search by name or role" autocomplete="off"><button type="button" id="cvClear">Clear</button><span role="status" id="cvCount">12 templates</span></div><div class="exampleGrid">${cards}</div></section>
 <section class="publicBand freeCard" id="pricing"><p class="eyebrow">COMPARE PLANS</p><h2>Plans and pricing</h2>${planCards}<p>Browse all 12 layouts without signing in. A free account adds workspace previews and a direct support form. Creating, editing and exporting a resume require studio access. Paid plans are not available yet.</p><a class="primary" href="/register">Create free account</a> <a href="/support">Get help</a></section>
 <section id="studio" class="trialBox" hidden><div><a href="#templates" class="sampleBack">← All templates</a><h2>Sample resume</h2><p>Fictional example · Read only</p>
 <p>This preview is free. Editing and downloads require studio access.</p><a class="primary" href="/register">Create account</a> <a href="/login">Sign in</a></div>
 <img src="/examples/classic.png" class="trialSheet" alt="Example resume"></section></main>
 <footer><a href="/">CV Monsoon</a><a href="/about-us">About us</a><a href="/privacy">Privacy</a> <a href="/terms">Terms</a> <a href="/support">Support</a></footer><script type="module" src="/welcome.js?v=4"></script></body></html>`;
}
