import {sectionOf} from './engine.mjs';
export function parseSections(text){
 const rows=[{heading:'',body:''}];
 for(const line of text.split('\n')){
  if(sectionOf(line.trim()))rows.push({heading:line,body:''});
  else rows.at(-1).body+=line+'\n';
 }
 return rows.map(s=>({...s,body:s.body.replace(/\n+$/,'')}));
}
export const serialize=rows=>rows.map(s=>(s.heading?s.heading+'\n':'')+s.body).join('\n\n');
export function sectionEditor(editor){
 const panel=document.createElement('details');
 panel.className='sectionEditor';
 panel.innerHTML='<summary>Edit &amp; reorder sections</summary><div></div>';
 document.querySelector('.editTools').before(panel);
 let rows,internal=false;
 const root=panel.lastChild;
 function commit(redraw){
  const text=serialize(rows);
  if(text.length>42000){alert('Maximum length is 42,000 characters.');return draw()}
  internal=true;editor.value=text;editor.dispatchEvent(new Event('input'));internal=false;
  if(redraw)draw();
 }
 function button(name,fn,parent){
  const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;parent.append(b)
 }
 function draw(){
  if(!panel.open||internal)return;
  rows=parseSections(editor.value);root.replaceChildren();
  rows.forEach((s,i)=>{
   const box=document.createElement('section'),label=document.createElement('label'),field=document.createElement('textarea');
   label.textContent=s.heading||'Name, target role & contact details';
   field.value=s.body;field.rows=Math.min(10,Math.max(2,s.body.split('\n').length));
   field.oninput=()=>{s.body=field.value;commit(false)};
   label.append(field);box.append(label);root.append(box);
   const move=j=>{[rows[i],rows[j]]=[rows[j],rows[i]];commit(true)};
   if(i>1)button('Move up',()=>move(i-1),box);
   if(i&&i<rows.length-1)button('Move down',()=>move(i+1),box);
   if(i)button('Remove',()=>{rows.splice(i,1);commit(true)},box);
  });
  for(const title of ['Professional Summary','Technical Skills','Professional Experience','Internship Experience','Key Achievements','Projects','Certifications','Awards','Education']){
   if(!rows.some(s=>sectionOf(s.heading.trim())===title))button('+ '+title,()=>{rows.push({heading:title.toUpperCase(),body:''});commit(true);root.querySelector('section:last-of-type textarea')?.focus()},root)
  }
 }
 panel.ontoggle=draw;editor.addEventListener('input',draw);return draw;
}
