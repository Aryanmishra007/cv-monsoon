import {builderOnly} from './solo.mjs';
import app from './dist/server/index.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
for(const path of ['/','/register','/login','/privacy','/terms','/support','/about-us','/missing-page']){
 const res=await app.fetch(new Request('https://example.org'+path),{}),html=await res.text();
 console.log(path,res.status);assert.equal(res.status,path==='/missing-page'?404:200);
 if(path==='/register'){assert.ok(html.includes('signupNote')&&html.includes('2 resumes free')&&html.indexOf('signupNote')<html.indexOf('type="submit"'));for(const page of ['privacy','terms'])assert.ok(html.includes('href="/'+page+'"'))}
 if(builderOnly&&path==='/'){
 assert.equal(html.match(/<img [^>]*src="\/examples\//g)?.length,1);
 assert.ok(html.includes('How an ATS reads your resume')&&fs.existsSync('public/examples/classic.png'));
 assert.doesNotMatch(html,/cvQuery|exampleGrid|priceCards|#career|#coach/);
 }else if(path==='/'){const cards=[...html.matchAll(/class="exampleLink" href="#studio\/(\w+)"/g)];assert.equal(cards.length,12);for(const [,id] of cards)assert.ok(fs.existsSync('public/examples/'+id+'.png'))}
}
for(const path of ['/','/register','/login','/admin/login','/about-us','/privacy','/terms','/support']){
 const page=await (await app.fetch(new Request('https://example.org'+path),{})).text();
 assert.ok(page.includes('name="description"')&&page.includes('property="og:image"'),path+' metadata');
 assert.ok(page.includes('href="/"'),path+' home link');
 if(path!=='/admin/login')assert.ok(!page.includes('href="/admin/login"'),path+' admin visibility');
}
console.log('Public metadata and navigation checks passed')

const previewHTML=await(await app.fetch(new Request('https://example.org/preview'),{})).text();
if(builderOnly)assert.equal(previewHTML.match(/class="onePaper"/g)?.length,1);else assert.equal(previewHTML.match(/class="exampleLink"/g)?.length,12);
assert.ok(!previewHTML.includes('askCoach'));
for(const email of ['team@example.org','bad<>@fake.invalid']){
 const help=await(await app.fetch(new Request('https://example.org/support'),{PUBLIC_SUPPORT_EMAIL:email})).text();
 assert.equal(help.includes('mailto:'),email.startsWith('team'));
}
for(const path of ['/','/register','/about-us','/support','/privacy','/terms']){
 const render=async env=>(await app.fetch(new Request('https://example.org'+path),env)).text();
 assert.ok(!(await render({})).includes('cvmonsoon.support@gmail.com'));
 assert.ok((await render({PUBLIC_SUPPORT_EMAIL:'help@example.org'})).includes('mailto:help@example.org'),path);
}
console.log('Support email publication checks passed');

