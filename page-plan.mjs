import {StandardFontEmbedder} from 'pdf-lib';
import {segments} from './layout.mjs';
import {previewBreak as splitAt} from './layout.mjs';
function settings(compact) {
  if(compact===2)return {margin:260,name:34,title:21,body:17,heading:19,before:65,after:25,bullet:8,job:60,indent:360,hanging:180};
  return {margin:864, name:40, title:22, body:19, heading:21, before:150, after:55, bullet:20, job:120, indent:440, hanging:220};
}
export function design(compact,template){
 const s=settings(compact);
 s.left=['executive','tech','advisory','impact','portfolio','graduate'].includes(template);s.serif=['brief','advisory','research'].includes(template);
 s.font=s.serif?'Times New Roman':'Arial';
 if(s.left){s.name=38;s.heading=22;s.before=175}
 if(s.serif){s.body=21;s.name=42;s.heading=23}
 if(template==='portfolio'){s.name=36;s.heading=21;s.title=20;s.before=135}if(template==='ledger'){s.name=38;s.heading=20;s.before=100;s.title=21}
 if(template==='graduate'){s.name=36;s.heading=22;s.title=21;s.before=105}if(template==='specialist'){s.name=38;s.heading=21;s.before=120;s.title=20}
 if(template==='impact'){s.name=38;s.heading=22;s.before=120}if(template==='research'){s.title=24;s.heading=22;s.name=36}
 if(template==='tech'){s.heading=20;s.before=110;s.name=36}if(template==='campus'){s.margin=284;s.name=32;s.body=20;s.title=20;s.heading=21}if(compact===2){s.body=17;s.name=34}
 if(template==='classic'){s.font='Calibri';s.title=21}
 s.width=template==='campus'?11906:12240;s.height=template==='campus'?16838:15840;return s;
}
function measure(rows,s,keywords,compact,template,fonts){
  const [normal,bold,italic]=fonts;
  const width=s.width/20,margin=s.margin/20;
  const printable = text => Array.from(text.replace(/₹/g,'INR ')).map(c => {
    try {normal.encodeText(c); return c;} catch {return '?';}
  }).join('');
  function wrap(runs, size, available) {
    const lines = [[]];
    let width = 0;
    for (const run of runs) {
      const font = run.italic?italic:run.bold ? bold : normal;
      const tokens = printable(run.text).match(/\s+|\S+/g) || [];
      for (const token of tokens) {
        const chunks = font.widthOfTextAtSize(token,size) > available ? Array.from(token) : [token];
        for (const value of chunks) {
          const w = font.widthOfTextAtSize(value,size);
          if (width && width + w > available) {lines.push([]);width = 0;}
          if (!width && !value.trim()) continue;
          lines.at(-1).push({value,font,w,href:run.href});
          width += w;
        }
      }
    }
    return lines;
  }
  const records=rows.map(({kind,text,date})=>{
    const size = kind==='contact'?Math.min(8.5,Math.max(7,(width-2*margin-5)/Math.max(1,normal.widthOfTextAtSize(printable(segments({kind,text}).map(p=>p.text).join('')),1)))):(['name','title','heading'].includes(kind)?s[kind]:s.body)/2;
    const centered = !s.left && ['name','title','contact'].includes(kind);
    const bullet = kind === 'bullet';
    const heading = kind === 'heading';
    const left = margin + (bullet ? s.indent/20 : 0);
    const space = heading ? s.before/20 : bullet ? s.bullet/20 : kind === 'job' ? s.job/20 : 1;
    const dateText = date ? printable(date) : '';
    const dateWidth = italic.widthOfTextAtSize(dateText,size);
    const lines = wrap(segments({kind,text},keywords).map(p=>({...p,italic:kind==='company'})),size,Math.max(100,width-margin-left-(dateText ? Math.min(180,dateWidth)+12 : 0)));
    const extra=dateWidth>=180?wrap([{text:dateText}],size,width-2*margin).length:0;
    const height=space+(lines.length+extra)*(size+2)+(heading||template==='campus'&&kind==='contact'?1.5+s.after/20:0);
    return {size,centered,bullet,heading,left,space,dateText,dateWidth,lines,height};
  });
  const capacity=s.height/20-margin-Math.max(22,margin);
  const split=splitAt(rows,compact,records.map(x=>x.height),capacity);
  const sum=a=>a.reduce((n,r)=>n+r.height,0);
  const tallest=split>0?Math.max(sum(records.slice(0,split)),sum(records.slice(split))):sum(records);
  return {records,split,tallest,capacity,wrap};
}

// Use identical line measurements for both file formats. Leave headroom for Word font substitution.
export function plan(rows,s,keywords,compact,template,fonts){
  const check=()=>measure(rows,s,keywords,compact,template,fonts);
  let p=check();
  if(template!=='classic'||compact)return p;
  if(p.tallest<p.capacity*.82){
    const original={...s};
    Object.assign(s,{body:22,heading:24,before:235,after:95,bullet:46,job:115,title:24});
    const airy=check();
    if(airy.tallest<=airy.capacity*.93)return airy;
    Object.assign(s,original);
  }
  if(p.tallest>p.capacity*.93){
    for(const style of [{margin:680,before:110,after:40,job:80,bullet:14},{margin:540,body:18,heading:20,before:88,after:32,bullet:10},{margin:440,body:17,bullet:8,job:60}]){
      Object.assign(s,style);
      p=check();
      if(p.tallest<=p.capacity*.93)break;
    }
  }
  return p;
}

const metrics=new Map();
export function fileBreak(rows,s,keywords,compact,template){
  if(compact)return -1;
  if(!metrics.has(s.serif)){
    const fonts=(s.serif?['Times-Roman','Times-Bold','Times-Italic']:['Helvetica','Helvetica-Bold','Helvetica-Oblique']).map(f=>StandardFontEmbedder.for(f));
    metrics.set(s.serif,fonts);
  }
  return plan(rows,s,keywords,compact,template,metrics.get(s.serif)).split;
}
