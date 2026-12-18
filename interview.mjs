export function questionsFor(role,raw='',turn=0,previous=[]){
 const key=s=>s.trim().toLowerCase().replace(/[?.!]+$/,'');
 const used=new Set(previous.map(key)),items=[];
 const add=q=>{if(q.length>=12&&q.length<=260&&!used.has(key(q))){used.add(key(q));items.push(q)}};
 for(const line of raw.split(/\n/)){
 const q=line.replace(/^\s*(?:[-*]|\d+[.)])\s*/,'').trim();
 if(q.endsWith('?'))add(q)
 }
 const ai=Math.min(items.length,5);
 const skill=/data|analyst|sql/i.test(role)?'verify a surprising change in a dashboard metric':/engineer|developer|programmer/i.test(role)?'diagnose an intermittent production failure':/design/i.test(role)?'test a design with first-time users':/sales|marketing/i.test(role)?'measure whether a campaign brought new customers':'measure success in your first month';
 const prompts=['How would you '+skill+' as a '+role+'?','Which project best prepares you for the '+role+' role, and why?','As a '+role+', how would you prioritise two urgent requests?','What would you do if a teammate challenged your approach as a '+role+'?','What is one mistake that changed how you work as a '+role+'?','What trade-off would you explain to a new '+role+'?','Which skill would you develop first as a '+role+', and how?','How would you handle an unclear brief as a '+role+'?','As a '+role+', how would you explain a complex decision to a client?','How would you help a new '+role+' improve their first deliverable?'];
 for(let i=0;i<prompts.length;i++)add(prompts[(i+turn*5)%prompts.length]);
 return {items:items.slice(0,5),ai}
}
export function gradeReview(text){
 const m=/^([0-4])[, ]+([0-4])[, ]+([0-4])[, ]+([0-4])\s*\|\s*([\s\S]+)$/u.exec(text.trim());
 if(!m||!m[5].trim())throw Error('Unusable review');
 return {points:m.slice(1,5).map(Number),feedback:m[5].trim()}
}
export function roundScore(reviews){
 if(reviews.length!==5||reviews.some(r=>!r||r.points.length!==4||r.points.some(n=>!Number.isInteger(n)||n<0||n>4)))return null;
 return Math.round(reviews.flatMap(r=>r.points).reduce((a,b)=>a+b,0)*100/80)
}
