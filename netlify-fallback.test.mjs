import assert from 'node:assert/strict';
import site from './netlify/functions/site.mjs';
const origin='https://cv-monsoon.netlify.app';
process.env.RESUME_VAULT='[REDACTED]';
const call=(path,method='GET')=>site(new Request(origin+path,{method}),{});
for(const path of ['/login','/login/email','/login/authenticator','/account/profile','/register','/admin/login']){
 const r=await call(path+'?next=https://invalid.example');
 assert.equal(r.status,503);
 assert.equal(r.headers.get('location'),null);
 assert.equal((await call(path,'POST')).status,503);
}
for(const path of ['/payu/start','/payu/result','/api/build']){
 const r=await call(path,'POST');
 assert.equal(r.status,503);
 assert.equal(r.headers.has('location'),false)
}
for(const path of ['/','/about-us','/support'])assert.equal((await call(path)).status,200);
console.log('No account redirects, no POST forwarding, payment lock and public pages passed');
