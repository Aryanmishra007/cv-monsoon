import fs from 'node:fs'
import assert from 'node:assert/strict'
import {studio} from './solo.mjs'
const html=studio(fs.readFileSync('index.html','utf8').replace('<body>','<body data-panes=*>'))
assert.match(html,/Unlock 1 Resume — ₹99/);
assert.match(html,/Your Next Career Move Starts Here/);
assert.match(html,/Maybe Later/);
assert.match(html,/aria-labelledby="trialTitle"/);
assert.match(fs.readFileSync('app.mjs','utf8'),/body.trial&&res.status===429\).*showLimit/);

const src=fs.readFileSync('app.mjs','utf8');
let opens=0,p;
const el={dataset:{},append(){},showModal(){opens++}};
const refresh=new Function('$','post','guest','action',src.slice(src.indexOf('function showLimit()'),src.indexOf('let resumeAction'))+'let poll,lastOrder;'+src.slice(src.indexOf('async function refreshPlan('),src.indexOf('if(document.body.dataset.admin)'))+';return refreshPlan')(id=>id==='payuForm'?null:el,async()=>({json:async()=>p}),false,()=>{});
for(const [available,admin,created,expected] of [[1,false,true,0],[0,false,true,1],[0,false,false,1],[0,true,true,1],[0,false,true,2]]){
 p={available,admin,history:[],freeUsed:2,purchased:0};
 await refresh(created);assert.equal(opens,expected)
}
