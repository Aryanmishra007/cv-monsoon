import {isJobHeader,sectionOf} from './engine.mjs';

const names=new Map('AI ML NLP LLM IT HR UI UX QA SQL API AWS CEO CFO CTO COO VP ERP SAP BI B2B B2C DevOps MLOps iOS SaaS JavaScript TypeScript ReactJS Node.js PowerBI SDE SRE'.split(' ').map(x=>[x.toLowerCase(),x]));
export function roleCase(value){
 return value.replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+|[a-z][a-z0-9]*(?:\.js)?/gi,(w,i)=>{
 if(/[:@/]/.test(w))return w;
 const k=w.toLowerCase();
 return names.get(k)??(i&&['of','in','and','for','to','at'].includes(k)?k:w[0].toUpperCase()+w.slice(1));
 });
}
export function layout(draft,template) {
  let section;
  const rows = draft.split(/\r?\n/).map(s => s.trim().replace(/^#{1,4}\s+/,'').replaceAll('**','')).filter(s=>s&&!/^(?:[-#* ]*)page\s+(?:\d+|one|two)(?:\s*(?:of|\/)\s*\d+)?[-* ]*$/i.test(s));
  const priority={graduate:['Education','Internship Experience','Projects'],specialist:['Technical Skills','Professional Experience','Certifications'],portfolio:['Projects','Technical Skills','Professional Experience'],ledger:['Professional Summary','Professional Experience','Education'],research:['Education','Projects','Technical Skills'],impact:['Key Achievements','Professional Experience','Technical Skills'],tech:['Technical Skills','Projects','Professional Experience'],campus:['Education','Projects','Internship Experience'],advisory:['Professional Experience','Key Achievements','Projects']};
  const order=Object.hasOwn(priority,template)?priority[template]:[];
  if(order.length){
    const blocks=[[]];
    for(const line of rows){if(sectionOf(line))blocks.push([]);blocks.at(-1).push(line)}
    const header=blocks.shift();
    const rank=b=>{const i=order.indexOf(sectionOf(b[0]));return i<0?100:i};
    rows.splice(0,rows.length,...header,...blocks.sort((a,b)=>rank(a)-rank(b)).flat());
  }
  if(template==='classic'){
    const first=rows.findIndex((v,i)=>i>0&&(/@|https?:|www\.|linkedin\.|github\./i.test(v)));
    if(first>0&&first<=3&&!rows.slice(0,first).some(v=>sectionOf(v))){
      while(rows[first+1]&&/^(?:(?:https?:\/\/|www\.|linkedin\.|github\.)\S+|[\w.+-]+@\S+)(?:\s*\|\s*\S+)*$/i.test(rows[first+1]))rows[first]+=' | '+rows.splice(first+1,1)[0];
    }
  }
  return rows.map((line, index) => {
    if (index===0||index===1&&!sectionOf(line)&&!/@|https?:|\+\d/.test(line)) return {kind:index === 0 ? 'name' : 'title', text:index===1?roleCase(line):line};
    const heading = sectionOf(line);
    if (heading) {
      section = heading;
      return {kind:'heading', text:heading.toUpperCase()};
    }
    if (!section) return {kind:'contact', text:line};
    if(section==='Technical Skills'&&line.includes(':'))return {kind:'skill',text:line.replace(/^[-•]\s*/, '')};
    if(section.endsWith(' Experience')&&isJobHeader(rows[index-1]||'')&&!isJobHeader(line)&&line.includes(' | '))return {kind:'company',text:line};
    if (/^[•*-]\s/.test(line)) return {kind:'bullet', text:line.slice(2).trim()};
    if (section.endsWith(' Experience') && isJobHeader(line)) {
      const split = line.lastIndexOf(' | ');
      return {kind:'job', text:roleCase(line.slice(0,split)), date:line.slice(split+3)};
    }
    return {kind:'body', text:line};
  });
}
export function parts(text, keywords) {
  const escape = s => Array.from(s).map(c => '\\^$.*+?()[]{}|'.includes(c) ? '\\'+c : c).join('');
  const pattern = new RegExp('\\b(?:INR\\s*)?\\d[\\d,.]*(?:%|\\+|\\s+(?:hours?|days?|weeks?|months?|years?|users?|clients?|projects?|teams?|requests?|lakh|crore))?' + (keywords.length ? '|(?<![\\p{L}\\p{N}])(?:'+keywords.map(escape).join('|')+')(?![\\p{L}\\p{N}])' : ''),'giu');
  let start = 0;
  const runs = [];
  for (const hit of text.matchAll(pattern)) {
    if (hit.index > start) runs.push({text:text.slice(start,hit.index)});
    runs.push({text:hit[0], bold:true});
    start = hit.index + hit[0].length;
  }
  if (start < text.length) runs.push({text:text.slice(start)});
  return runs;
}

export const urlPattern=/(?:https?:\/\/|www\.|(?:linkedin|github|behance|gitlab)\.(?:com|net)\/)[^\s|<>]+|[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi;
export const destination=t=>/^https?:/i.test(t)?t:t.includes('@')&&!t.includes('/')?'mailto:'+t:'https://'+t;
export function segments(row,keywords=[]){
 const {kind,text}=row;
 const runs=[];
 const add=value=>{
  if(!value)return;
  if(kind==='bullet')runs.push(...parts(value,keywords.filter(x=>x?.trim()).slice(0,40)));
  else if(kind==='skill'&&value.includes(':')){const at=value.indexOf(':')+1;runs.push({text:value.slice(0,at),bold:true},{text:value.slice(at)})}
  else runs.push({text:value,bold:['name','title','heading','job'].includes(kind)});
 };
 let pos=0;
 for(const m of text.matchAll(urlPattern)){
  add(text.slice(pos,m.index));const v=m[0].replace(/[.,;)]+$/,'');const href=destination(v);
  let label=v;
  if(kind==='contact'&&/^https?:/i.test(href)){
    try{const host=new URL(href).hostname.replace(/^www\./,'');label=host==='linkedin.com'?'LinkedIn':host==='github.com'?'GitHub':host.length>20?'Portfolio':host}catch{}
  }
  runs.push({text:label,href});pos=m.index+v.length;
 }
 add(text.slice(pos));return runs;
}

export function previewBreak(rows,compact,heights,capacity=706){
  if(compact)return -1;
  const sizes=heights??rows.map(r=>r.kind==='heading'?24:r.kind==='name'?23:r.kind==='contact'?12:
    (r.kind==='job'?7:2)+12*Math.max(1,Math.ceil(r.text.length/(r.kind==='job'?75:104))));
  const total=sizes.reduce((a,b)=>a+b,0);
  let used=0,best=-1,score=Infinity,hasContent=false;
  for(let i=1;i<rows.length;i++){
    used+=sizes[i-1];
    const prev=rows[i-1].kind,kind=rows[i].kind;
    if(['body','bullet','skill'].includes(prev))hasContent=true;
    if(!hasContent||['heading','job','company'].includes(prev)||kind==='company')continue;
    const rest=total-used;
    const overflow=Math.max(0,Math.max(used,rest)-capacity);
    const cost=overflow*100+Math.abs(used-rest)+(kind==='heading'?0:kind==='job'?8:45)+(i===rows.length-1?70:0);
    if(cost<score){best=i;score=cost}
  }
  return best;
}

export function onePage(data){
 if(data.level==='experienced')return false;
 if(['junior','fresher'].includes(data.level))return true;
 const text=[data.summary,data.experience,data.resume].filter(Boolean).join('\n');
 const years=[...text.matchAll(/\b(\d{1,2}(?:\.\d+)?)\+?\s*(?:years?|yrs?)\b/gi)];
 if(years.some(m=>+m[1]>3))return false;
 const periods=new Set(),now=new Date();
 const month=(name,year)=>12*year+Math.max(0,'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf((name||'').slice(0,3).toLowerCase()));
 for(const m of text.matchAll(/\b(?:([a-z]{3,9})\s+)?((?:19|20)\d{2})\s*(?:[-–—]|to)\s*(?:(?:([a-z]{3,9})\s+)?((?:19|20)\d{2})|present|current|now)\b/gi)){
 const end=m[4]?month(m[3],+m[4]):12*now.getFullYear()+now.getMonth();
 for(let t=month(m[1],+m[2]);t<end;t++)periods.add(t);
 }
 return periods.size<=36;
}
