let pending=false;
async function checkPass(){
 if(document.hidden||pending)return;
 pending=true;
 try{
 const res=await fetch('/workspace-access',{cache:'no-store'});
 if(res.ok&&(await res.json()).active)location.replace('/?access=active#studio');
 }catch{}finally{pending=false}
}
document.addEventListener('visibilitychange',checkPass);
window.addEventListener('pageshow',e=>{if(e.persisted)checkPass()});
window.addEventListener('focus',checkPass);
const query=document.getElementById('sampleQuery'),group=document.getElementById('sampleGroup');
function filterSamples(){
 let count=0;
 for(const card of document.querySelectorAll('.sampleCard')){
 const key=card.querySelector('a').pathname.split('/').pop().split('.')[0];
 const hit=(!group.value||group.value.split(' ').includes(key))&&card.textContent.toLowerCase().includes(query.value.trim().toLowerCase());
 card.hidden=!hit;
 if(hit)count++;
 }
 document.getElementById('sampleCount').textContent=count?count+' of 12 templates':'No matches. Reset filters to see all templates.';
}
if(query&&group){
 query.oninput=group.onchange=filterSamples;
 document.getElementById('clearSamples').onclick=()=>{query.value=group.value='';filterSamples();query.focus()};
 filterSamples();
}

checkPass();
setInterval(checkPass,30000);
