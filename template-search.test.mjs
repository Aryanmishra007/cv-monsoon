import {guestView} from './guest.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=guestView(fs.readFileSync('index.html','utf8'));
const cards=[...html.matchAll(/class="exampleLink".*?<strong>(.*?)<\/strong>/g)].map(m=>({querySelector:()=>({textContent:m[1]})}));
let input;
const ui={cvQuery:{value:'',focus(){},addEventListener:(k,f)=>input=f},cvCount:{},cvClear:{}};
const js=fs.readFileSync('public/welcome.js','utf8');
new Function('el','document',js.slice(js.indexOf('const query=')))(id=>ui[id],{querySelectorAll:()=>cards});
for(const [term,total] of [['research',1],['PLACEMENT',2],['xxx',0],['',12]]){
 ui.cvQuery.value=term;input();assert.equal(cards.filter(c=>!c.hidden).length,total);
}
ui.cvQuery.value='finance';input();ui.cvClear.onclick();assert.equal(cards.filter(c=>!c.hidden).length,12);
console.log('filter tests passed')
