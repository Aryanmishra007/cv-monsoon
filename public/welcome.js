const el=id=>document.getElementById(id);
function render(){
 const hash=location.hash;
 const demo=hash==='#studio'||hash==='#upload'||hash.startsWith('#studio/');
 for(const id of ['home','templates','pricing'])el(id).hidden=demo;
 el('studio').hidden=!demo;
 if(demo){
 const card=[...document.querySelectorAll('.exampleLink')].find(a=>a.hash===hash)||document.querySelector('.exampleLink');
 if(card){const img=el('studio').querySelector('img');img.src=card.querySelector('img').src;img.alt=card.querySelector('img').alt;el('studio').querySelector('h2').textContent=card.querySelector('strong').textContent}
 }
 if(['#templates','#pricing','#plans'].includes(hash))el(hash==='#templates'?'templates':'pricing').scrollIntoView();
 else window.scrollTo(0,0);
}
window.addEventListener('hashchange',render);render();
const art=document.querySelector('.art');
if(matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches){
 art.onpointermove=e=>{const r=art.getBoundingClientRect();art.style.setProperty('--yaw',(-17+28*((e.clientX-r.left)/r.width-.5))+'deg');art.style.setProperty('--pitch',(9-20*((e.clientY-r.top)/r.height-.5))+'deg')};
 art.onpointerleave=()=>{art.style.removeProperty('--yaw');art.style.removeProperty('--pitch')};
}

const query=el('cvQuery');
if(query){
 const samples=[...document.querySelectorAll('.exampleLink')];
 function filterSamples(){
  const words=query.value.toLowerCase().trim().split(/\s+/);
  let count=0;
  for(const sample of samples){
   const title=sample.querySelector('strong').textContent.toLowerCase();
   sample.hidden=!words.every(word=>title.includes(word));
   if(!sample.hidden)count++;
  }
  el('cvCount').textContent=count?count+' of '+samples.length+' templates':'No matches. Try a shorter name or clear the search.';
 }
 query.addEventListener('input',filterSamples);
 el('cvClear').onclick=()=>{query.value='';filterSamples();query.focus()};
 filterSamples();
}
