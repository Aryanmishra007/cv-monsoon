import app from './dist/server/index.js';
import assert from 'node:assert/strict';
for(const route of ['/','/preview','/login','/register','/about-us','/support','/privacy','/terms']){
 const html=await (await app.fetch(new Request('https://example.org'+route),{})).text();
 assert.doesNotMatch(html,/₹\s*49|INR\s*49|trialEnd/);
}
