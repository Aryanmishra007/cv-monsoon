import {retryKeys} from './retry.mjs';
const requestKey=retryKeys();
import {sectionEditor} from './sections.mjs';
import {retention} from './retention.mjs';
import {roleCase} from './layout.mjs';
import {onePage} from './layout.mjs';
import {samples} from './samples.mjs';
import {fileBreak,design} from './page-plan.mjs';
import {layout,segments} from './layout.mjs';
import {report,sectionOf,offline} from './engine.mjs';

const $ = id => document.getElementById(id);
const sample = {
  resume:'Aditi Rao\naditi.rao@example.com | +91 98765 43210\nCity: Pune\n\nSUMMARY\nData analytics graduate with project and internship experience.\n\nTECHNICAL SKILLS\nSQL, Python, Excel, Power BI\n\nINTERNSHIP EXPERIENCE\nAnalytics Intern | Jan 2026 – Jun 2026\nPapertrail Retail | Pune\n- Built a Power BI dashboard for 8 stores using weekly Excel sales data.\n- Reduced weekly reporting prep from 4 hours to 2 hours by writing SQL validation queries.\n\nPROJECTS\n- Used Python to clean 2,400 rows of retail data and tracked 5 KPI measures.\n\nEDUCATION\nB.Sc. Statistics, Pune | 2025',
  role:'Data Analyst',level:'fresher',
  jd:'Build dashboards in Power BI, query data with SQL, and automate data cleaning with Python. Knowledge of DAX and Tableau is desirable.'
};
let guest=!!document.body.dataset.guest,revision=0;
let recording,current, attachment, recognition;
let fileVersion=0;
const form=$('form');
const message=(id,value,error=false)=>{const el=$(id);el.textContent=value??'';el.classList.toggle('error',error);};
const useSample=()=>{
  fileVersion++;
  for (const [id,val] of Object.entries(sample)) $(id).value=val;
  $('file').value='';$('notes').value='';attachment=undefined;
  message('status','Sample ready. Select Improve resume to continue.');
};
$('demo').onclick=useSample;

function rtf(raw) {
  const stack=[];
  let skip=false, output='';
  const ignored=new Set(['fonttbl','colortbl','stylesheet','info','pict','object','header','footer','generator','listtable','listoverridetable']);
  for (const m of raw.matchAll(/\\'([a-f\d]{2})|\\([a-z]+)(-?\d+)? ?|\\([^\w])|([{}])|([^\\{}]+)/gi)) {
    const [,hex,word,num,symbol,brace,text]=m;
    if (brace==='{') stack.push(skip);
    else if (brace==='}') skip=stack.pop() ?? false;
    else if (symbol==='*' || ignored.has(word)) skip=true;
    else if (!skip) {
      if (hex) output+=new TextDecoder('windows-1252').decode(Uint8Array.of(parseInt(hex,16)));
      else if (word==='par' || word==='line') output+='\n';
      else if (word==='tab') output+='\t';
      else if (word==='u') output+=String.fromCharCode(Number(num)&65535);
      else if (symbol && '\\{}'.includes(symbol)) output+=symbol;
      else if (text) output+=text.replace(/[\r\n]/g,'');
    }
  }
  return output.trim();
}
async function importFile(file) {
  if (file.size > 4_000_000) throw Error('Choose a file under 4 MB.');
  const extension=file.name.split('.').pop().toLowerCase();
  if (['txt','md'].includes(extension)) return {text:await file.text()};
  if (extension==='rtf') return {text:rtf(new TextDecoder('windows-1252').decode(await file.arrayBuffer()))};
  if (extension==='docx') {
    const {default:mammoth}=await import('mammoth/mammoth.browser.js');
    const result=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
    return {text:result.value};
  }
  const types={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'};
  if (!types[extension]) throw Error('Use PDF, DOCX, RTF, TXT, Markdown, PNG, JPEG, or WebP.');
  if (extension==='pdf') {
    const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.mjs';
    let pdfDocument;
    const loadingTask=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});
    try {
      pdfDocument=await loadingTask.promise;
      if (pdfDocument.numPages>35) throw Error('Choose a PDF with up to 35 pages.');
      const pages=[];
      for (let i=1;i<=pdfDocument.numPages;i++) {
        const page=await pdfDocument.getPage(i);
        const {items}=await page.getTextContent();
        pages.push(items.map(t=>t.str+(t.hasEOL?'\n':' ')).join(''));
      }
      const extracted=pages.join('\n').trim();
      if (extracted.length>30) return {text:extracted};
      if(pdfDocument.numPages!==1)throw Error('For scanned PDFs with multiple pages, paste the extracted text.');
      const page=await pdfDocument.getPage(1),viewport=page.getViewport({scale:1.6}),canvas=document.createElement('canvas');
      if(viewport.width*viewport.height>12000000)throw Error('Scan too large.');
      canvas.width=viewport.width;canvas.height=viewport.height;
      await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      return {attachment:{type:'image/jpeg',data:canvas.toDataURL('image/jpeg',0.8).split(',')[1]}};
    } catch (error) {
      if (pdfDocument || error.name==='PasswordException') throw error;
    } finally {await loadingTask.destroy();}
  }
  const bytes=new Uint8Array(await file.arrayBuffer());
  const chunks=[];
  for (let start=0;start<bytes.length;start+=16384) chunks.push(String.fromCharCode(...bytes.subarray(start,start+16384)));
  return {attachment:{type:types[extension],data:btoa(chunks.join(''))}};
}
$('file').onchange=async event=>{
  const token=++fileVersion;
  const file=event.target.files[0];
  attachment=undefined;
  if (!file) return;
  message('status','Reading '+file.name+'…');
  $('analyze').disabled=true;
  try {
    const imported=await importFile(file);
    if (token!==fileVersion) return;
    if (imported.text?.trim()) $('resume').value=imported.text.trim();
    else if (imported.attachment) {
      attachment=imported.attachment;
      $('resume').value='';
    } else throw Error('This file contains no readable text.');
    message('status',attachment?'Scan ready. Review your details after extraction.':'Imported '+file.name+'. Review the extracted text before analysis.');
  } catch(error) {
    if (token===fileVersion) message('status',error.message,true);
  } finally {
    if (token===fileVersion) $('analyze').disabled=false;
  }
};
$('demo').addEventListener('click',()=>{$('analyze').disabled=false;});
async function post(route,data) {
  if(guest)throw Error('Sign in to use this feature.');
  const headers={'content-type':'application/json'};
  const creation=['/api/analyze','/api/build'].includes(route)||(route==='/api/library'&&data.action==='save'&&!data.id);
  const encoded=JSON.stringify(data);
  const attempt=creation?await requestKey(route,encoded):null;
  if(attempt)headers['idempotency-key']=attempt.id;
  const res=await fetch(route,{method:'POST',headers,body:encoded});
  if(attempt&&res.ok){await res.clone().json();attempt.finish()}
  else if(attempt&&res.status<500&&res.status!==409)attempt.finish();
  if(route==='/api/plan'&&[401,403].includes(res.status))location.replace('/');
  if (!res.ok) {
    const body=await res.json().catch(()=>({}));
    if(body.completed)attempt?.finish();
    if(body.trial&&res.status===429){resumeAction=route==='/api/build'?()=>builder.requestSubmit():route==='/api/analyze'?()=>$('analyze').click():()=>save(!activeDoc.id?false:true);showLimit();refreshPlan()}
    throw Error(body.error || 'Connection interrupted. Check My resumes before retrying.');
  }
  return res;
}
function node(tag,value) {
  const el=document.createElement(tag);
  el.textContent=value??'';
  return el;
}
function update() {
  $('fileAudit').textContent='';
  resetExternal();
  if (!current) return;
  paint();
  const {coverage,score,checks}=report($('draft').value,current.keywords);
  $('score').textContent=score===null ? 'No terms matched for tracking' : 'CV Monsoon estimate · '+score+'% keyword coverage';
  const missing=coverage.filter(x=>!x.count).map(x=>x.term);
  $('matchBar').hidden=score===null;
  $('matchBar').value=score??0;
  $('matchCount').textContent=score===null?'Add a target job to compare.':(coverage.length-missing.length)+' of '+coverage.length+' terms matched · '+missing.length+' missing';
  $('termChips').replaceChildren(...coverage.map(({term,count})=>{
    const chip=node('span',(count?'✓ ':'Missing · ')+term);
    chip.className=count?'foundTerm':'missingTerm';return chip;
  }));
  $('goal').textContent=score===null?'Add a job description for a keyword check.':(missing.length?'Missing: '+missing.join(', ')+'. Add only terms supported by your experience. ':'')+'This estimate cannot predict a hiring decision.';
  $('coverage').replaceChildren(...coverage.map(({term,count})=>{
    const tr=document.createElement('tr');
    tr.append(node('td',term),node('td',count),node('td',count>=2?'Covered':count?'Mentioned':'Missing'));
    return tr;
  }));
  $('qc').replaceChildren(...checks.map(v=>node('li',v)));
}
$('draft').oninput=()=>{changed();update()};
async function analyze(mode) {
  if (!form.reportValidity()||!canReplace()) return;
  const input=Object.fromEntries(['resume','role','jd','notes','level'].map(id=>[id,$(id).value]));
  if (attachment) input.attachment=attachment;
  if (!(input.resume.trim() || input.attachment || input.notes.trim())) {
    message('status','Add a resume, upload a file, or enter achievement notes.',true);return;
  }
  message('status','Preparing your resume…');
  $('analyze').disabled=true;
  try {
    const run=revision;const output=guest?previewOnly(input):await (await post('/api/analyze',input)).json();if(run!==revision)return;current=output;current.compact=onePage(input);
    renderDraft();
    message('status',current.changes[0]);
    $('results').scrollIntoView({behavior:'smooth'});
  } catch(error) {message('status',error.message,true);}
  finally {$('analyze').disabled=false;}
}
form.onsubmit=event=>{event.preventDefault();analyze();};

for (const format of ['docx','pdf']) $(format).onclick=async()=>{
  $('docx').disabled=$('pdf').disabled=true;
  message('export-status','Generating '+format.toUpperCase()+'…');
  try {
    const original=$('draft').value,terms=[...current.keywords];
    if((dirty||!activeDoc.id)&&!guest)await save(false);
    if(!guest&&(dirty||!activeDoc.id))throw Error('Save your changes before downloading.');
    const res=await post('/api/export',{id:activeDoc.id,draft:$('draft').value,keywords:current.keywords,compact:$('compact').checked,template:$('template').value,format});
    const blob=await res.blob();const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;link.download=res.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] || 'Resume.'+format;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    message('export-status','Downloaded '+link.download);
    try{
     const {text}=await importFile(new File([blob],'export.'+format));
     if(!text?.trim())throw Error();
     const after=report(text,terms),before=report(original,terms);
     const missing=before.coverage.filter((x,i)=>x.count&&!after.coverage[i].count).map(x=>x.term);
     const retained=retention(original,text);
     if(original===$('draft').value)$('fileAudit').textContent=format.toUpperCase()+(retained===null?'':' · '+retained+'% of draft words recovered (not an ATS score)')+' · '+text.trim().split(/\s+/).length+' words read. '+(after.score===null?'Add a job description for keyword coverage.':after.score+'% keyword match in downloaded file. '+(missing.length?'Check missing terms: '+missing.join(', '):'All matched terms retained.'))+' Local text extraction only.';
    }catch{$('fileAudit').textContent='Download ready. Unable to verify the exported text.'}
  } catch(error) {message('export-status',error.message,true);}
  finally {$('docx').disabled=$('pdf').disabled=false;}
};

function renderDraft(saved=false){
    if(saved)selectTemplate(current.template||'classic');refreshPlan(!saved&&!!current.id);
    activeDoc=current.id?{id:current.id,rev:current.rev}:{};
    dirty=!current.id;
    $('verification').hidden=saved;
    if(location.hash==='#library')history.replaceState(null,'','#results');
    $('library').hidden=true;
    $('docTitle').value=current.title||current.draft.split('\n')[1]||'My resume';
    $('compact').checked=!!current.compact;
    $('saveStatus').textContent=current.id?'Saved version':'Unsaved draft';
    $('delta').textContent='';
    $('compare').open=false;
    message('export-status',current.changes[0],current.changes[0].includes('without AI'));
    $('candidate').replaceChildren(...Object.entries(current.candidate).flatMap(([name,value])=>[node('dt',name),node('dd',value || 'Needs confirmation')]));
    $('requirements').textContent=current.requirements || 'Add a job description for more specific requirements.';
    $('changes').replaceChildren(...current.changes.map(v=>node('li',v)));
    $('draft').value=current.draft;resetEdits();redrawSections();update();
    $('results').hidden=false;

}
const builder=$('builder');
for(const el of document.querySelectorAll('input[name="role"],input#role')){
 const format=()=>{const pos=el.selectionStart,end=el.selectionEnd;const next=roleCase(el.value);if(next!==el.value){el.value=next;el.setSelectionRange(pos,end)}};
 el.addEventListener('input',e=>{if(!e.isComposing)format()});
 el.addEventListener('compositionend',format);
}
function viewBuilder(on){
  if(recording?.state==='recording')recording.stop();
  builder.hidden=!on;form.hidden=on;
  $('fromDetails').setAttribute('aria-current',on?'page':'false');
  $('fromFile').setAttribute('aria-current',on?'false':'page');
  if(recognition) recognition.stop();
}
for(const id of ['startDetails','startUpload','copyDraft'])$(id)?.addEventListener('click',e=>{
 if($('trialBalance')?.dataset.empty==='yes'){e.preventDefault();e.stopImmediatePropagation();resumeAction=()=>$(id).click();showLimit()}
},true);
if($('startDetails'))$('startDetails').onclick=()=>viewBuilder(true);
if($('startUpload'))$('startUpload').onclick=()=>viewBuilder(false);
$('fromDetails').onclick=()=>viewBuilder(true);
$('fromFile').onclick=()=>viewBuilder(false);
$('demo').addEventListener('click',()=>viewBuilder(false));
builder.onsubmit=async event=>{
  event.preventDefault();
  if(!canReplace())return;
  const data=Object.fromEntries(new FormData(builder));
  data.mode='qwen';
  if(!['summary','skills','education','experience','projects','achievements'].some(k=>data[k].trim()))return message('buildStatus','Add a skill, education, work, project or achievement.',true);
  const buttons=builder.querySelectorAll('button');
  buttons.forEach(b=>b.disabled=true);
  message('buildStatus','Preparing your resume…');
  try{
    const run=revision;const output=guest?previewOnly(data):await (await post('/api/build',data)).json();if(run!==revision)return;current=output;current.compact=onePage(data);
    renderDraft();
    message('buildStatus',current.changes[0]);

    $('results').scrollIntoView({behavior:'smooth'});
  }catch(e){message('buildStatus',e.message,true)}
  finally{buttons.forEach(b=>b.disabled=false)}
};

if(location.hash==='#upload'){viewBuilder(false);$('studio').scrollIntoView()}
if(!guest)fetch('/account/profile').then(r=>r.ok?r.json():{}).then(p=>{
  for(const key of ['name','email','phone','city','role','skills','education']){
    const el=builder.elements.namedItem(key);
    if(!revision&&el&&!el.value&&p[key])el.value=p[key];
  }
  instantPreview();
}).catch(()=>{});

function voiceButton(button,field,lang,onSearch){
  const bar=button.parentElement;
  const lock=value=>{for(const id of button.id==='roundMic'?['reviewAnswer','endRound']:button.id==='coachMic'?['askCoach']:[])$(id).disabled=value;bar.dataset.busy=String(value)};
  
  if(!onSearch)field.closest('label').after(bar);
  const status=document.createElement('p');
  status.setAttribute('role','status');
  bar.after(status);
  const icon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0014 0M12 17v5M8 22h8"/></svg>';
  const idle=()=>{button.innerHTML=icon+' Record voice';button.setAttribute('aria-pressed','false')};
  idle();button.classList.add('record');
  const file=document.createElement('input');
  file.type='file';file.accept='audio/*';file.hidden=true;
  const pick=document.createElement('button');pick.type='button';pick.textContent='Upload audio';
  pick.onclick=()=>file.click();bar.append(pick,file);
  const info='Record up to 60 seconds or upload audio under 4 MB for automatic transcription.';
  status.textContent=info;
  async function convert(blob){
    const run=revision;
    if(!blob?.size||blob.size>4000000){lock(false);pick.disabled=button.disabled=false;status.textContent='Choose an audio clip under 4 MB.';return}
    lock(true);button.disabled=pick.disabled=true;status.textContent='Transcribing…';
    try{
      const audio=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=fail;reader.readAsDataURL(blob)});
      const {text}=await (await post('/api/transcribe',{audio,language:lang.value.split('-')[0]})).json();
      if(run!==revision)return;
      if(onSearch){field.value=text.trim().slice(0,180);status.textContent='Searching…';await onSearch();status.textContent='Search updated.';return}
      field.value=[field.value.trim(),text].filter(Boolean).join(' ').slice(0,field.maxLength>0?field.maxLength:10000);
      field.dispatchEvent(new Event('input',{bubbles:true}));field.focus();status.textContent='Transcript added. Review it before continuing.';
    }catch{status.textContent='Could not transcribe. Try a short MP3 or use keyboard dictation.'}
    finally{lock(false);button.disabled=pick.disabled=false;file.value=''}
  }
  file.onchange=()=>convert(file.files[0]);
  button.onclick=async()=>{
    if(recording){if(button.getAttribute('aria-pressed')==='true'&&recording.state==='recording')recording.stop();return}
    let stream;
    try{
      if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error();
      lock(true);pick.disabled=button.disabled=true;stream=await navigator.mediaDevices.getUserMedia({audio:true});button.disabled=false;
      const recorder=new MediaRecorder(stream,{audioBitsPerSecond:64000}),parts=[];
      recorder.ondataavailable=e=>parts.push(e.data);
      let watcher,audioCtx;recorder.onstop=()=>{clearInterval(watcher);audioCtx?.close().catch(()=>{});clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());recording=null;idle();convert(new Blob(parts,{type:recorder.mimeType}))};
      recorder.start();recording=recorder;
      const timer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},60000);
      button.textContent='Stop recording';button.setAttribute('aria-pressed','true');status.textContent='Listening… Stop to add text.';
      try{
        audioCtx=new AudioContext();const meter=audioCtx.createAnalyser();meter.fftSize=2048;
        audioCtx.createMediaStreamSource(stream).connect(meter);
        const buffer=new Float32Array(meter.fftSize);let speech=0,last=0;
        watcher=setInterval(()=>{
          if(recorder.state!=='recording'||audioCtx.state!=='running')return;
          meter.getFloatTimeDomainData(buffer);
          const rms=Math.sqrt(buffer.reduce((a,x)=>a+x*x,0)/buffer.length);
          if(rms>0.022){speech++;last=performance.now()}
          if(speech>=4&&performance.now()-last>2200)recorder.stop();
        },100);
        status.textContent='Listening… Pause for 2 seconds after speaking to transcribe, or press Stop.';
      }catch{}
    }catch{
      lock(false);pick.disabled=button.disabled=false;stream?.getTracks().forEach(t=>t.stop());field.focus();
      status.textContent='Microphone unavailable here. On Windows press Win + H in this field, or upload audio.';
    }
  };
}
if(!guest)voiceButton($('mic'),$('notes'),$('language'));
if(!guest)voiceButton($('speakDetails'),builder.elements.namedItem('achievements'),$('voiceLang'));

let activeDoc={},dirty=false;
const libraryCall=async data=>(await post('/api/library',data)).json();
const canReplace=()=>!dirty||confirm('Replace your unsaved draft? Cancel to save it first.');
let saveTimer;
function autoSave(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{if(!dirty||!activeDoc.id||guest)return;if($('save').disabled)autoSave();else save(false)},1200)}
function changed(){dirty=true;autoSave();$('saveStatus').textContent='Unsaved changes';$('delta').textContent=''}
$('docTitle').oninput=changed;
$('compact').onchange=()=>{changed();paint()};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
function paint(){
  const text=$('draft').value;
  $('wordCount').textContent=(text.trim()?text.trim().split(/\s+/).length:0)+' words · Approximate preview';
  $('paper').classList.toggle('tight',$('compact').checked);
  drawPaper($('paper'),text,current?.keywords);
}
async function save(copy){
  if(!current||!$('draft').value.trim())return message('saveStatus','Enter resume text before saving.',true);
  const payload={action:'save',template:$('template').value,...copy?{}:activeDoc,title:$('docTitle').value,draft:$('draft').value,compact:$('compact').checked,keywords:current.keywords};
  $('save').disabled=$('copyDraft').disabled=true;
  try{
    const source=current; const result=await libraryCall(payload);if(source!==current)return;
    activeDoc=result;if(copy||!payload.id)refreshPlan(true);
    dirty=payload.draft!==$('draft').value||payload.title!==$('docTitle').value||payload.template!==$('template').value||payload.compact!==$('compact').checked;
    message('saveStatus',dirty?'Earlier version saved. Save again to include your latest changes.':'Saved in My resumes.');
    if(!$('library').hidden)await showLibrary();
  }catch(e){message('saveStatus',e.message,true)}
  finally{$('save').disabled=$('copyDraft').disabled=false}
}
$('save').onclick=()=>save(false);
$('copyDraft').onclick=()=>save(true);
function action(label,fn){const b=node('button',label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){message('libraryStatus',e.message,true)}finally{b.disabled=false}};return b}
async function reopenSaved(id){
        if(!canReplace())return;
        const doc=await libraryCall({action:'open',id});
        current={...doc,candidate:{},requirements:'',changes:['Saved draft opened. Review before exporting.']};
        renderDraft(true);location.hash='results';routeStudio();$('results').scrollIntoView();

}
async function recentDraft(){
 const host=$('lastDraft');
 if(!host||guest)return;
 host.hidden=true;
 try{
  const {items}=await libraryCall({action:'list'});
  if(!items.length||$('home').hidden)return;
  const {id,title,updated}=items[0];
  const info=node('div','');
  info.append(node('small','LAST SAVED · '+new Date(updated).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})),node('h3',title));
  const openButton=node('button','Continue editing →');
  openButton.className='primary';openButton.type='button';
  openButton.onclick=async()=>{
   openButton.disabled=true;
   try{await reopenSaved(id)}catch{info.replaceChildren(node('p','Could not reopen this draft. Try My resumes.'))}
   finally{openButton.disabled=false}
  };
  host.replaceChildren(info,openButton);host.hidden=false;
 }catch{host.hidden=true}
}
async function showLibrary(){
  $('library').hidden=false;
  message('libraryStatus','Loading saved resumes…');
  try{
    const {items}=await libraryCall({action:'list'});
    message('libraryStatus',items.length?items.length+' saved':'No saved resumes yet. Start in the builder.');
    $('savedList').replaceChildren(...items.map(({id,title,updated,rev})=>{
      const card=document.createElement('article');
      const buttons=document.createElement('div');buttons.className='actions';
      buttons.append(action('Open',async()=>{
        await reopenSaved(id);
      }),action('Delete',async()=>{
        if(!confirm('Permanently delete the saved resume “'+title+'”?'))return;
        await libraryCall({action:'delete',id,rev});
        if(activeDoc.id===id){activeDoc={};changed()}
        await showLibrary();
      }));
      card.append(node('small',new Date(updated).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})),node('h3',title),buttons);return card;
    }));
  }catch(e){message('libraryStatus',e.message,true)}
}
$('compare').ontoggle=async()=>{
  if(!$('compare').open)return;
  try{
    const {items}=await libraryCall({action:'list'});
    $('other').replaceChildren(...items.map(d=>new Option(d.title,d.id)));
    $('compareNow').disabled=!items.length;
    $('delta').textContent=items.length?'Both versions use the current job’s keyword list.':'Save a resume to compare it here.';
  }catch(e){message('delta',e.message,true)}
};
$('compareNow').onclick=async()=>{
  try{
    const doc=await libraryCall({action:'open',id:$('other').value});
    const a=report(doc.draft,current.keywords),b=report($('draft').value,current.keywords);
    const gained=b.coverage.filter((x,i)=>x.count&&!a.coverage[i].count).map(x=>x.term);
    const lost=a.coverage.filter((x,i)=>x.count&&!b.coverage[i].count).map(x=>x.term);
    $('delta').textContent=a.score===null?'Add a target job with trackable keywords first.':'Saved '+a.score+'% → Current '+b.score+'% · Added terms: '+(gained.join(', ')||'none')+' · Removed terms: '+(lost.join(', ')||'none');
  }catch(e){message('delta',e.message,true)}
};
function permitted(key){if(document.body.dataset.solo&&!['home','studio','library'].includes(key))return false;const panes=document.body.dataset.panes;return !panes||panes==='*'||['home','pricing','faq'].includes(key)||panes.split(',').includes(key)}
function routeStudio(){
  let pane=location.hash.slice(1)||'home';
  if(['upload','results'].includes(pane))pane='studio';
  if(!permitted(pane))pane=document.body.dataset.solo?'home':'pricing';
  $('openEditor').hidden=!permitted('studio');
  for(const a of document.querySelectorAll('.links a[href^="#"],.deck a[href^="#"]'))a.hidden=!permitted(a.hash.slice(1));
  if(pane==='library'&&guest)pane='studio';
  if(!['home','checker','studio','library','templates','pricing','faq','career','contacts','tracker','practice','coach','letter'].includes(pane))pane='home';
  for(const id of ['home','checker','templates','pricing','faq','career','contacts','tracker','practice','coach','studio','library'])$(id).hidden=id!==(pane==='letter'?'career':pane);
  document.querySelector('.coachBubble').hidden=!permitted('coach')||pane==='coach';
  if(pane==='home')recentDraft();
  if(pane==='tracker')loadApplications();
  $('deck').hidden=pane!=='home';
  $('letterPanel').hidden=pane!=='letter';$('jobPanel').hidden=pane!=='career';
  $('career').querySelector('h2').textContent=pane==='letter'?'Write a cover letter':'Find your next role';
  document.querySelectorAll('.links a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+pane?'page':'false'));
  const currentTab=document.querySelector('.links a[aria-current="page"]');
  if(currentTab&&currentTab.parentElement.scrollWidth>currentTab.parentElement.clientWidth){
   const nav=currentTab.parentElement;
   nav.scrollLeft+=currentTab.getBoundingClientRect().left-nav.getBoundingClientRect().left-(nav.clientWidth-currentTab.offsetWidth)/2;
  }
  if(pane!=='studio'||location.hash==='#studio')window.scrollTo({top:0,behavior:'instant'});

  if(!guest&&!$('library').hidden){showLibrary();$('library').scrollIntoView()}
}
window.addEventListener('hashchange',routeStudio);
routeStudio();
function previewOnly(d){
  if(d.attachment)throw Error('Paste readable text or sign in to process scans.');
  const lines=[d.name,d.role,[d.email,d.phone,d.city,d.links].filter(Boolean).join(' | ')];
  for(const [key,label] of Object.entries({summary:'PROFESSIONAL SUMMARY',skills:'TECHNICAL SKILLS',experience:'PROFESSIONAL EXPERIENCE',projects:'PROJECTS',achievements:'KEY ACHIEVEMENTS',education:'EDUCATION'})){
    if(d[key])lines.push(key==='experience'&&d.level==='fresher'?'INTERNSHIP EXPERIENCE':label,['projects','achievements','education'].includes(key)?d[key].split('\n').map(x=>'- '+x.replace(/^[-•]\s*/,'')).join('\n'):d[key]);
  }
  const resume=d.resume||lines.filter(Boolean).join('\n');
  const result=offline({...d,resume});
  result.draft=(d.resume?result.draft:resume)+(d.notes?'\nKEY ACHIEVEMENTS\n- '+d.notes:'');
  result.changes=['Guest preview. Sign in to generate an AI draft, save or download.'];
  return result;
}
function clearInput(details){
  if(!confirm('Clear this form and the current preview? Saved resumes will stay in your library.'))return;
  revision++;
  if(recording?.state==='recording'){recording.ondataavailable=null;recording.stop()}
  if(details){builder.reset();instantPreview();message('buildStatus','Details cleared.')}
  else{fileVersion++;form.reset();attachment=undefined;$('analyze').disabled=false;message('status','Resume removed.')}
  current=null;dirty=false;activeDoc={};$('results').hidden=true;
  $('draft').value='';$('paper').replaceChildren();$('docTitle').value='';
  for(const el of (details?builder:form).querySelectorAll('input[type=file]'))el.value='';
}
$('clearDetails').onclick=()=>clearInput(true);
$('clearFile').onclick=()=>clearInput(false);
if(guest){
  $('continueDraft').onclick=async()=>{
    const r=await fetch('/account/profile',{redirect:'manual'});
    if(!r.ok)return message('guestMessage','Complete sign-in in the other tab first.',true);
    guest=false;
    delete document.body.dataset.guest;
    document.querySelector('.guestInfo').hidden=true;
    document.querySelector('.site-nav').innerHTML='<a href="#studio">Studio</a><a href="#library">My resumes</a><a href="/account">My account</a><form action="/logout" method="post"><button class="nav-signout">Sign out</button></form>';
    voiceButton($('mic'),$('notes'),$('language'));
    voiceButton($('speakDetails'),builder.elements.namedItem('achievements'),$('voiceLang'));
    $('analyze').textContent='Improve resume';
    message(builder.hidden?'status':'buildStatus','Signed in. Submit your details to generate an AI draft.');
  };
}

function fitContacts(el){
 if(!el.clientWidth)return;
 for(const line of el.querySelectorAll('.cv-contact')){
   line.style.fontSize='13px';
   if(line.clientWidth && line.scrollWidth>line.clientWidth){
     line.style.fontSize=Math.max(10,Math.floor(129*line.clientWidth/line.scrollWidth)/10)+'px';
   }
   const overflow=line.scrollWidth>line.clientWidth+1;
   line.classList.toggle('contact-scroll',overflow);
   if(overflow){line.tabIndex=0;line.setAttribute('aria-label','Contact links. Scroll sideways to see all links.')}
   else{line.removeAttribute('tabindex');line.removeAttribute('aria-label')}
 }
}
const paperResize=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
 for(const {target} of entries)fitContacts(target);
}):null;
function drawPaper(el,text,keywords=[]){
 el.dataset.template=$('template').value;
 const rows=layout(text,el.dataset.template);
 const compact=el.id==='instant'?onePage(Object.fromEntries(new FormData(builder))):$('compact').checked;
 const split=fileBreak(rows,design(compact,el.dataset.template),keywords,compact,el.dataset.template);
 el.replaceChildren(...rows.flatMap((row,i)=>{
  const line=document.createElement('div');line.className='cv-'+row.kind;
  for(const p of segments(row,keywords)){
    const t=document.createElement(p.href?'a':p.bold?'b':'span');
    if(p.href){t.href=p.href;t.rel='noopener noreferrer';t.target='_blank'}
    t.textContent=p.text;line.append(t);
  }
  if(row.kind==='contact'&&document.body.dataset.solo){line.style.fontSize='clamp(9px,'+(158/Math.max(1,line.textContent.length))+'cqw,13px)'}
  if(row.date){const d=document.createElement('em');d.textContent=row.date;line.append(d)}
  if(i!==0&&i!==split)return [line];
  const marker=document.createElement('div');marker.className='pageMarker';marker.textContent='Page '+(i?2:1)+' of '+(split>0?2:1)+' · Preview';
  return [marker,line];
 }));
 if(document.body.dataset.solo){paperResize?.observe(el);fitContacts(el)}
}
function instantPreview(){
 const d=Object.fromEntries(new FormData(builder));
 const sampleText=samples[$('template').value]?.draft||samples.classic.draft;
 const draft=Object.values({...d,level:'',jd:''}).some(v=>v.trim())?previewOnly({...d,name:d.name||'Your name',role:d.role||'Target role'}).draft:sampleText;
 drawPaper($('instant'),draft,samples[$('template').value]?.skills||[]);
}
function selectTemplate(value){
 if(document.body.dataset.solo)value='classic';$('template').value=value;
 document.querySelectorAll('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===value)));
 instantPreview();if(current)paint();
}
builder.addEventListener('input',instantPreview);
$('template').onchange=()=>{selectTemplate($('template').value);changed()};
document.querySelectorAll('[data-layout]').forEach(b=>b.onclick=()=>{
 selectTemplate(b.dataset.layout);if(current)changed();location.hash=current?'results':'studio';routeStudio();$(current?'paper':'studio').scrollIntoView({block:'start'})
});
var passTimer;
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPlan()});
function showLimit(){const d=$('trialEnd');if(d&&!d.open)d.showModal()}
let resumeAction,poll,lastOrder;
$('trialEnd')?.addEventListener('close',()=>{if(!poll)resumeAction=null});
if($('payuForm'))$('payuForm').onsubmit=()=>{
 $('payStatus').textContent='Payment pending. Complete checkout in PayU, then return here.';
 clearInterval(poll);
 const timer=poll=setInterval(refreshPlan,5000);
 setTimeout(()=>{if(timer!==poll)return;clearInterval(timer);poll=null;resumeAction=null;
 $('payStatus').textContent='Confirmation pending. If money was debited, check payment history or contact support before retrying.'},180000);
};
async function refreshPlan(created=false){
 if(guest||!$('trialBalance'))return;
 const el=$('trialBalance');
 try{
 const p=await (await post('/api/plan',{})).json();
 if(p.admin){el.textContent='Admin Access — Unlimited';return}
 el.textContent='Free resumes used: '+p.freeUsed+'/2 · Free remaining: '+(2-p.freeUsed)+'\nPurchased: '+p.purchased+' · Available: '+p.available+(p.reserved?' · Processing: '+p.reserved:'');
 $('payFields').disabled=!p.payEnabled;
 if(poll&&!p.available&&['Failed','Cancelled'].includes(p.history[0]?.state)&&p.history[0].tx!==lastOrder){
 clearInterval(poll);poll=null;$('payStatus').textContent=p.history[0].state+'. No credit added. You can retry.';
 }
 if(!poll)lastOrder=p.history[0]?.tx;
 if(!p.payEnabled)$('payStatus').textContent='Checkout is currently unavailable. Saved resumes remain editable.';
 else if(!poll&&!/Failed|Cancelled|pending/i.test($('payStatus').textContent))$('payStatus').textContent='Secure checkout with PayU';
 el.dataset.empty=!p.available&&!p.reserved?'yes':'no';if(!p.available&&!p.reserved)el.append(action('Recharge ₹99',showLimit));
 if(p.history.length){
 const details=node('details');details.append(node('summary','Payment history'));
 for(const h of p.history)details.append(node('p',(h.created?new Date(h.created*1000).toLocaleDateString()+' · ₹'+h.amount:'Legacy order')+' · '+h.state));
 el.append(details)
 }
 if(created===true&&p.available===0&&!p.reserved)showLimit();
 if(p.available&&poll){clearInterval(poll);poll=null;$('trialEnd').close();el.append(node('p','Payment verified. Credit available.'));const run=resumeAction;resumeAction=null;run?.()}
 }catch{el.textContent='Could not load credits. Refresh to retry.'}
}
if(document.body.dataset.admin)document.querySelector('.site-nav').innerHTML='<a href="#studio">Studio</a><a href="#library">My resumes</a><a href="/admin">Admin dashboard</a><form action="/admin/logout" method="post"><button>Sign out</button></form>';
instantPreview();refreshPlan();

$('useDraft').onclick=()=>{
 const lines=$('draft').value.trim().split(/\n/);
 if(!lines[0])return message('letterState','Create or open your resume first.',true);
 $('author').value=lines[0];$('position').value=lines[1]||'';
 $('evidence').value=(lines.find(l=>/^[-•] /.test(l))||'').replace(/^[-•] /,'');
 $('queryJobs').value=$('position').value;
};
async function compose(ai){
 const [name,role,company,experience,reason]=['author','position','company','evidence','motivation'].map(id=>$(id).value.trim());
 if(!name||!role||!company||!experience)return message('letterState','Add your name, company, role and an achievement.',true);
 if($('letterBody').value&&!confirm('Replace the current letter?'))return;
 $('letterAI').disabled=$('letterStart').disabled=true;
 try{
 message('letterState',ai?'Writing your letter…':'Preparing a draft…');
 const text=ai?(await(await post('/api/letter',{role,company,experience,reason})).json()).body:['I am applying for the '+role+' position at '+company+'.',experience,reason,'I would welcome the opportunity to discuss how this experience could help your team. Thank you for considering my application.'].filter(Boolean).join('\n\n');
 $('letterBody').value='Dear '+company+' hiring team,\n\n'+text+'\n\nSincerely,\n'+name;
 message('letterState','Draft ready. Edit the letter below.');
 }catch(e){message('letterState',e.message,true)}finally{$('letterAI').disabled=$('letterStart').disabled=false}
}
$('letterAI').onclick=()=>compose(true);$('letterStart').onclick=()=>compose(false);
$('letterCopy').onclick=async()=>{try{if(!$('letterBody').value)return;await navigator.clipboard.writeText($('letterBody').value);message('letterState','Copied.')}catch{$('letterBody').select();message('letterState','Use your keyboard to copy the selection.')}};
$('letterPrint').onclick=()=>{if(!$('letterBody').value.trim())return;$('printLetter').textContent=$('letterBody').value;document.body.classList.add('letterPrint');window.print()};
window.addEventListener('afterprint',()=>document.body.classList.remove('letterPrint'));
function linkedQuery(){
 const q=$('queryJobs').value.trim(),g=$('queryGeo').value.trim();
 const indeed=new URL('https://in.indeed.com/jobs');indeed.searchParams.set('q',q);indeed.searchParams.set('l',g);$('indeedSearch').href=indeed.href;
 const slug=t=>t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 $('naukriSearch').href='https://www.naukri.com/'+(slug(q)?slug(q)+'-jobs'+(slug(g)?'-in-'+slug(g):''):'');
}
for(const id of ['queryJobs','queryGeo'])$(id).addEventListener('input',linkedQuery);
$('roleAI').onclick=async()=>{
 const query=$('queryJobs').value.trim();
 if(!query)return message('roleStatus','Enter a title or skills first.',true);
 if(guest)return message('roleStatus','Sign in to get AI suggestions. Both searches work without an account.',true);
 $('roleAI').disabled=true;$('roleOptions').replaceChildren();message('roleStatus','Finding related titles…');
 try{
 const {roles}=await(await post('/api/job-roles',{query})).json();
 for(const role of roles){const b=node('button',role);b.onclick=()=>{$('queryJobs').value=role;linkedQuery();$('findJobs').click()};$('roleOptions').append(b)}
 message('roleStatus','Choose a title to search remote jobs or open a job portal.');
 }catch{message('roleStatus','Suggestions unavailable. Search directly with your own title.',true)}finally{$('roleAI').disabled=false}
};
let feed;
$('findJobs').onclick=async()=>{
 const role=$('queryJobs').value.trim();
 const words=role.toLowerCase().split(/\s+/).filter(w=>w.length>1),geo=$('queryGeo').value.trim().toLowerCase();
 const list=$('jobList');list.replaceChildren();$('findJobs').disabled=true;
 try{
 $('todayJobs').textContent='';message('jobState','Checking available jobs…');
 {const r=await fetch('/jobs-feed?window='+Math.floor(Date.now()/300000),{cache:'no-store'});if(!r.ok)throw Error();const time=Date.now(),start=Math.floor((time+19800000)/86400000)*86400000-19800000;feed=(await r.json()).filter(j=>Number.isFinite(j.published)&&j.published>=start&&j.published<=time&&(j.expires===null||j.expires>time))}
 const matches=feed.filter(j=>$("kindJobs").value!=="intern"||j.intern).map(j=>({...j,score:words.filter(w=>j.role.toLowerCase().includes(w)).length})).filter(j=>(!words.length||j.score)&&(!geo||j.geo.toLowerCase().includes(geo)||/worldwide|anywhere/i.test(j.geo))).sort((a,b)=>b.score-a.score);
 $('todayJobs').textContent=feed.length+' posts today · India time · Jobicy only';
 message('jobState',matches.length?matches.length+' possible matches.':'No matching posts today yet. Search again later or check an external portal.');
 for(const job of matches){
 const card=node('section',''),a=node('a',job.role),use=node('button','Write a letter');
 a.href=job.url;a.target='_blank';a.rel='noopener noreferrer';
 use.onclick=()=>{location.hash='letter';routeStudio();$('position').value=job.role;$('company').value=job.company;$('evidence').focus()};
 card.append(a,node('small',job.company+' · '+job.geo+' · '+new Date(job.published).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'})+' IST'),use);
 const save=node('button','Track application');save.onclick=()=>{location.hash='tracker';$('jobSave').elements.namedItem('company').value=job.company;$('jobSave').elements.namedItem('position').value=job.role};card.append(save);list.append(card)
 }
 }catch{message('jobState','The live feed is unavailable. Open Jobicy below to search directly.',true)}
 finally{$('findJobs').disabled=false}
};
const scene=document.querySelector('.hero .art');
if(scene&&matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches){
 scene.addEventListener('pointermove',e=>{const r=scene.getBoundingClientRect();scene.style.setProperty('--yaw',(-17+24*((e.clientX-r.left)/r.width-.5))+'deg');scene.style.setProperty('--pitch',(9-20*((e.clientY-r.top)/r.height-.5))+'deg')});
 scene.onpointerleave=()=>{scene.style.removeProperty('--pitch');scene.style.removeProperty('--yaw')};
}
$('layoutQuery').oninput=()=>{
 const q=$('layoutQuery').value.trim().toLowerCase();let count=0;
 for(const card of document.querySelectorAll('.sampleCard')){card.hidden=!card.textContent.toLowerCase().includes(q);if(!card.hidden)count++}
 $('layoutCount').textContent=count?count+' templates':'No results. Try a different keyword.';
};
let chatVersion=0;
$('clearChat').onclick=()=>{chatVersion++;$('thread').replaceChildren();$('question').value='';$('includeDraft').checked=false;$('coachState').textContent=''};
$('askCoach').onclick=async()=>{
 const version=chatVersion,question=$('question').value.trim();
 if(!question)return message('coachState','Enter a question.',true);
 const context=$('includeDraft').checked?$('draft').value.trim().slice(0,4000):'';
 if($('includeDraft').checked&&!context)return message('coachState','Open or build a resume first.',true);
 $('askCoach').disabled=true;message('coachState','Preparing a reply…');
 try{
 const {answer}=await(await post('/api/coach',{question,context,history:$('thread').innerText.slice(-1800)})).json();
 if(version!==chatVersion)return;
 $('thread').append(node('strong',question),node('p',answer));$('question').value='';$('coachState').textContent='';
 }catch(e){if(version===chatVersion)message('coachState',e.message,true)}finally{$('askCoach').disabled=false}
};
$('sendNote').onclick=async()=>{
 $('sendNote').disabled=true;
 try{await post('/api/feedback',{comment:$('comment').value,rating:$('stars').value});$('comment').value='';$('stars').value='';message('noteState','Thank you. Your feedback was saved.')}
 catch(e){message('noteState',e.message,true)}finally{$('sendNote').disabled=false}
};
function updateJobs(){if(location.hash==='#career'&&!document.hidden&&!$('findJobs').disabled)$('findJobs').click()}
window.addEventListener('hashchange',updateJobs);
document.addEventListener('visibilitychange',updateJobs);
$('kindJobs').onchange=updateJobs;
for(const id of ['queryJobs','queryGeo'])$(id).addEventListener('keydown',e=>{if(e.key==='Enter')updateJobs()});
setInterval(updateJobs,300000);updateJobs();
function dayBoundary(){const ms=86400000-(Date.now()+19800000)%86400000;setTimeout(()=>{$('jobList').replaceChildren();$('todayJobs').textContent='';updateJobs();dayBoundary()},ms+100)}
dayBoundary();
const programs=[
 ['TCS','https://www.tcs.com/careers/india/internship'],
 ['Infosys InStep','https://www.infosys.com/instep/internship.html'],
 ['Microsoft','https://careers.microsoft.com/v2/global/en/students'],
 ['Amazon','https://www.amazon.jobs/content/en/career-programs/university/internships-for-students']
];
for(const [name,url] of programs){
 const link=node('a',name+' · Internships ↗');link.href=url;link.target='_blank';link.rel='noopener noreferrer';$('campusLinks').append(link);
}
let hiringDirectory=[];
$('hrReset').onclick=()=>{$('hrKind').value='all';$('findHR').value='';contacts()};
function contacts(){
 const kind=$('hrKind').value;
 const decorate=(card,org)=>{
 const badge=node('span',org.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase());
 badge.className='orgMark';badge.setAttribute('aria-hidden','true');
 card.classList.add('orgCard','tone'+([...org].reduce((n,c)=>n+c.codePointAt(0),0)%4));card.prepend(badge)
 };
 const list=$('hrList'),query=$('findHR').value.trim().toLowerCase();
 list.replaceChildren();
 for(const [name,url] of programs){
 if(kind==='email')continue;
 if(!(name+' internship campus students').toLowerCase().includes(query))continue;
 const link=node('a',name+' · Apply on company site ↗');decorate(link,name);link.href=url;link.target='_blank';link.rel='noopener noreferrer';list.append(link)
 }
 const seen=new Set();

 for(const [org,email,person,source] of hiringDirectory){
  if(!org||!email||!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||seen.has(email.toLowerCase()))continue;
  seen.add(email.toLowerCase());
  if(kind==="portal"||kind==="intern"&&!/intern/i.test(person||""))continue;
  if(query.split(/\s+/).every(word=>[org,email,person].join(' ').toLowerCase().includes(word))){
   const card=node('article','');decorate(card,org);card.append(node('strong',org),node('p',person||'Hiring team'));
   if(source){const more=node('a','Company careers ↗');more.href=source;more.target='_blank';more.rel='noopener noreferrer';card.append(more)}
   const link=node('a','');link.append(node('small',email),node('span','Draft email ↗'));
   const role=$('hrRole').value.trim()||'available roles';
   link.href='mailto:'+email+'?subject='+encodeURIComponent('Interest in '+role)+'&body='+encodeURIComponent('Hello '+(org+' hiring team')+',\n\n'+$('intro').value.trim());
   const compose=node('button','Write with AI');compose.type='button';compose.onclick=()=>composeHR(org,email);
   card.append(compose,link);list.append(card)
  }

 }
 $('hrCount').textContent=list.childElementCount+ ' results · '+seen.size+' email addresses in directory';
}
for(const id of ['hrKind','findHR','hrRole','intro'])$(id).addEventListener('input',contacts);
if(permitted("contacts"))post("/api/directory",{}).then(r=>r.json()).then(data=>{hiringDirectory=data.items;contacts()}).catch(()=>{$("hrCount").textContent="Directory unavailable. Reload to retry."});

function resetExternal(){
 $('externalResult').textContent='';
 $('externalConsent').checked=false;
}
$('jd').addEventListener('input',resetExternal);
$('externalCheck').onclick=async()=>{
 const out=$('externalResult'),btn=$('externalCheck'),resume_text=$('draft').value,job_description=$('jd').value;
 if(!$('externalConsent').checked){out.textContent='Confirm sharing before checking.';return}
 btn.disabled=true;$('externalConsent').checked=false;out.textContent='Checking job fit…';
 try{
 const r=await (await post('/api/external-score',{resume_text,job_description,consent:true})).json();
 if(resume_text===$('draft').value&&job_description===$('jd').value)out.textContent='Resurface job fit: '+r.score+'/100. '+r.gaps.join(' ');
 }catch(e){out.textContent=e.message}finally{btn.disabled=false}
};

if(!guest)for(const id of ['findHR','queryJobs']){
 const input=$(id),company=id==='findHR',bar=node('div',''),record=node('button',''),language=node('select',''),ai=node('button','AI search');
 bar.className='voicebar';record.type=ai.type='button';
 language.setAttribute('aria-label','Voice search language');
 language.add(new Option('English','en-IN'));language.add(new Option('हिन्दी','hi-IN'));
 bar.append(record,language,ai);(company?input.closest('label').parentElement:$('queryGeo').closest('label')).after(bar);
 const hint=node('p','Voice uses cloud transcription. AI search sends only your query to Qwen.');
 hint.setAttribute('role','status');bar.after(hint);
 async function search(){
 const query=input.value.trim();if(!query)return;
 ai.disabled=true;
 try{
 const data=await(await post('/api/search-intent',{query,kind:company?'company':'job'})).json();
 if(input.value.trim()!==query)return;
 input.value=data.term;if(!company&&data.city)$('queryGeo').value=data.city;
 hint.textContent='AI search for “'+data.term+'” · '+(company?'Directory entries only':'Search current listings');
 }catch{hint.textContent='AI unavailable. Searching your exact words.'}
 finally{ai.disabled=false}
 if(company){$('hrKind').value='all';contacts()}else{linkedQuery();$('findJobs').click()}
 }
 ai.onclick=search;voiceButton(record,input,language,search);
 if(company){
 const filters=node('div','');filters.className='hrFilters';
 for(const label of ['All','Software','Internships','Logistics','Engineering','Healthcare','Marketing','Hospitality','Accounting','Legal']){
 const b=node('button',label);b.type='button';
 b.onclick=()=>{input.value=['All','Internships'].includes(label)?'':label;$('hrKind').value=label==='Internships'?'intern':'all';contacts()};
 filters.append(b)}
 $('hrCount').before(filters)
 }
}
function filterJobs(){
 const stage=$('jobFilter').value,cards=[...$('jobLog').children];let visible=0;
 for(const card of cards){card.hidden=stage!=='All stages'&&card.dataset.stage!==stage;if(!card.hidden)visible++}
 $('jobCount').textContent=cards.length?visible+' of '+cards.length+' roles shown':'No roles yet. Add a company and position above.'
}
$('jobFilter').onchange=filterJobs;
let jobBusy=false;
async function loadApplications(data={action:'list'}){
 const notice=$('jobNotice'),log=$('jobLog');
 if(jobBusy)return;jobBusy=true;
 $('jobSave').querySelector('button').disabled=true;log.inert=true;
 notice.textContent='Updating…';
 try{
 const {items}=await(await post('/api/applications',data)).json();
 log.replaceChildren();
 notice.textContent=items.length+' of 100 roles saved · Duplicate roles appear once.';
 for(const item of items){
 const card=node('article',''),stage=node('select',''),remove=node('button','Remove');
 card.dataset.stage=item.stage;stage.setAttribute('aria-label',item.company+' application status');
 for(const state of ['Saved','Applied','Interview','Offer','Closed'])stage.add(new Option(state,state,false,item.stage===state));
 stage.onchange=()=>loadApplications({...item,action:'update',stage:stage.value});
 remove.onclick=()=>{if(confirm('Remove this role from your list?'))loadApplications({...item,action:'remove'})};
 card.append(node('strong',item.company),node('p',item.position),stage,remove);log.append(card)
 }
 if(data.action==='add'){
 const match=items.find(i=>i.company.toLowerCase()===data.company.trim().toLowerCase()&&i.position.toLowerCase()===data.position.trim().toLowerCase());
 if(match){$('jobSave').reset();$('jobFilter').selectedIndex=0;notice.textContent=match.company+' · '+match.position+' is in your list ('+match.stage+').'}
 else notice.textContent='Your list is full. Remove a role before adding another.'
 }
 filterJobs()
  }catch{
 for(const card of log.children)card.querySelector('select').value=card.dataset.stage;
 notice.textContent='Could not confirm the update. Check your connection and reload.'
 }finally{jobBusy=false;log.inert=false;$('jobSave').querySelector('button').disabled=false}
}
$('jobSave').onsubmit=e=>{e.preventDefault();loadApplications({action:'add',...Object.fromEntries(new FormData(e.target))})};
import {questionsFor,roundScore} from './interview.mjs';
{
 const role=$('practiceRole'),start=$('practiceStart'),review=$('reviewAnswer'),answer=$('practiceA'),status=$('practiceResult'),panel=$('practicePanel'),historyBox=$('roundHistory');
 let items=[],idx=0,round=0,last='',ai=0,reviews=[];
 function busy(value){for(const el of [role,start,review,answer,$('roundAudio')])el.disabled=value}
 function show(){
 panel.hidden=false;
 $('practiceQ').textContent=items[idx];
 $('practiceProgress').textContent='Question '+(idx+1)+' of 5 · '+(idx<ai?'AI Coach':'Guided practice');
 $('practiceBar').value=idx+1;
 review.textContent=idx===4?'Submit & see score':'Submit & continue';
 answer.value='';answer.focus()
 }
 role.oninput=()=>{panel.hidden=true;historyBox.replaceChildren();status.textContent='';start.hidden=false;start.textContent='Start practice'};
 start.onclick=async()=>{
 const target=role.value.trim();
 if(!target){role.focus();status.textContent='Enter a target role first.';return}
 if(last!==target){round=0;items=[];last=target}
 busy(true);status.textContent='Preparing questions…';historyBox.replaceChildren();reviews=[];
 let raw='';
 try{raw=(await(await post('/api/coach',{question:'Write five different interview questions specific to the role. Include technical, scenario and behavioural questions. Avoid previous questions. Only five lines, each ending in a question mark.',context:JSON.stringify({role:target,round:round+1,previous:items})})).json()).answer||''}catch{}
 const batch=questionsFor(target,raw,round++,items);items=batch.items;ai=batch.ai;idx=0;busy(false);start.hidden=true;role.disabled=true;show();
 status.textContent=ai?'':'AI questions unavailable. Using guided practice. AI must be available to score answers.'
 };
 review.onclick=async()=>{
 if(!answer.value.trim()){status.textContent='Write an answer first.';answer.focus();return}
 busy(true);$('roundAudio').inert=true;$('endRound').disabled=true;status.textContent='Reviewing your answer…';
 try{
 const result=await(await post('/api/coach',{mode:'interview',question:items[idx],role:last,answer:answer.value})).json();
 if(!result.points)throw Error('Review unavailable. Try again.');
 reviews.push(result);
 const entry=document.createElement('details');entry.append(node('summary',(idx+1)+'. '+items[idx]),node('p',answer.value),node('p','Relevance · Clarity · Specifics · Reasoning (out of 4): '+result.points.join(' / ')),node('p',result.feedback));historyBox.prepend(entry);
 status.textContent='Feedback for question '+(idx+1)+': '+result.feedback;
 if(++idx<5)show();
 else{panel.hidden=true;start.hidden=false;start.textContent='Start another round';const score=roundScore(reviews);status.textContent=score===null?'Score unavailable.':'Preparation estimate: '+score+'% · Five answers, 80 possible points. Practice only, not a hiring prediction.';entry.open=true}
 }catch(e){status.textContent=e.message+' Your answer is still here.'}
 finally{busy(false);$('roundAudio').inert=false;$('endRound').disabled=false;role.disabled=!panel.hidden}
 };
 $('endRound').onclick=()=>{if(!confirm('Leave this round and discard these answers?'))return;role.disabled=false;role.dispatchEvent(new Event('input'))};
 voiceButton($('roundMic'),answer,$('roundLang'));
 voiceButton($('coachMic'),$('question'),$('coachLang'));
}



function composeHR(org,email){
 const dialog=$('composeHR'),role=$('mailRole'),facts=$('mailFacts'),body=$('mailBody'),subject=$('mailSubject'),status=$('mailStatus'),button=$('mailAI');
 const greeting='Hello '+org+' hiring team,\n\n';
 $('mailOrg').textContent=org;$('mailTo').textContent=email;
 role.value=$('hrRole').value;facts.value=$('intro').value;
 status.textContent='';body.value=greeting+facts.value;button.disabled=false;
 const update=()=>{$('mailOpen').href='mailto:'+email+'?subject='+encodeURIComponent(subject.value.replace(/[\r\n]/g,''))+'&body='+encodeURIComponent(body.value)};
 role.oninput=()=>{subject.value='Interest in '+(role.value.trim()||'opportunities at '+org);update()};
 role.oninput();body.oninput=subject.oninput=update;
 button.onclick=async()=>{
 if(!facts.value.trim()||!role.value.trim()){status.textContent='Add your target role and one work example.';return}
 const initial=body.value;
 button.disabled=true;status.textContent='Writing your draft…';
 try{
 const result=await(await post('/api/letter',{company:org,role:role.value,experience:facts.value,outreach:true})).json();
 if(!dialog.open||$('mailTo').textContent!==email)return;
 if(initial!==body.value){status.textContent='Your edits were kept.';return}
 body.value=greeting+result.body+'\n\nBest regards,\n';update();status.textContent='Check the draft and add your name. No email has been sent.';
 }catch{status.textContent='AI unavailable. You can still edit the message.'}finally{button.disabled=false}
 };
 dialog.showModal()
}

var edits,atEdit;
function resetEdits(){edits=[$('draft').value];atEdit=0}
const editor=$('draft');
const redrawSections=sectionEditor(editor);
resetEdits();
editor.addEventListener('input',()=>{
 if(editor.value===edits[atEdit])return;
 edits.splice(atEdit+1);edits.push(editor.value);if(edits.length>60)edits.shift();atEdit=edits.length-1
});
function restoreEdit(n){if(edits[atEdit+n]===undefined)return;atEdit+=n;editor.value=edits[atEdit];editor.dispatchEvent(new Event('input'));editor.focus()}
$('undoText').onclick=()=>restoreEdit(-1);$('redoText').onclick=()=>restoreEdit(1);
function replaceText(fn,wholeLine=false){
 const v=editor.value;let a=editor.selectionStart,b=editor.selectionEnd;
 if(wholeLine||a===b){a=v.lastIndexOf('\n',a-1)+1;const end=v.indexOf('\n',b);b=end<0?v.length:end}
 const text=fn(v.slice(a,b));if(v.length+text.length-b+a>42000)return message('saveStatus','Text limit reached.',true);
 editor.setRangeText(text,a,b,'select');editor.dispatchEvent(new Event('input'));editor.focus()
}
if(document.body.dataset.solo){
 const tools=document.querySelector('.editTools');
 const find=document.createElement('input'),replacement=document.createElement('input'),apply=document.createElement('button');
 find.type='search';find.placeholder='Find text';replacement.placeholder='Replace with';
 for(const input of [find,replacement]){input.setAttribute('aria-label',input.placeholder);input.style.maxWidth='170px'}
 apply.type='button';apply.textContent='Replace all';
 apply.onclick=()=>{
 if(!find.value||!editor.value.includes(find.value))return message('saveStatus','No matching text.',true);
 const pieces=editor.value.split(find.value);
 if(editor.value.length+(pieces.length-1)*(replacement.value.length-find.value.length)>42000)return message('saveStatus','Text limit reached.',true);
 editor.select();replaceText(()=>pieces.join(replacement.value))
 };
 tools.append(find,replacement,apply)
}
$('capsText').onclick=()=>replaceText(v=>v.toUpperCase());
$('titleText').onclick=()=>replaceText(v=>roleCase(v));
$('bulletText').onclick=()=>replaceText(v=>v.split('\n').map(x=>!x.trim()?x:/^[-•] /.test(x)?x.slice(2):'- '+x).join('\n'),true);
$('addSection').onchange=e=>{if(!e.target.value)return;const text='\n\n'+e.target.value.toUpperCase()+'\n';e.target.value='';if(editor.value.length+text.length>42000)return;editor.setRangeText(text,editor.selectionStart,editor.selectionStart,'end');editor.dispatchEvent(new Event('input'));editor.focus()};
const checkOut=$('checkReport');
const checkInput=()=>({role:$('checkRole').value.trim(),resume:$('checkText').value.trim(),jd:$('checkJD').value.trim()});
for(const el of ['checkRole','checkText','checkJD'])$(el).oninput=()=>checkOut.replaceChildren();
$('checkFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{const {text}=await importFile(f);if(!text?.trim()||text.length>42000)throw Error('Paste up to 42,000 characters of readable text.');$('checkText').value=text;checkOut.textContent='Text imported. Check the reading order before comparing.'}catch(err){checkOut.textContent=err.message}
};
$('checkRun').onclick=async()=>{
 const data=checkInput();if(!data.role||!data.resume)return checkOut.textContent='Enter a role and resume text.';
 $('checkRun').disabled=true;checkOut.textContent='Comparing…';
 try{const {score,coverage}=await(await post('/api/check',data)).json();if(JSON.stringify(data)!==JSON.stringify(checkInput()))return;
 const found=coverage.filter(x=>x.count).map(x=>x.term),missing=coverage.filter(x=>!x.count).map(x=>x.term);
 checkOut.replaceChildren(node('h3',score==null?'No recognized terms. Try a detailed job description.':score+'% keyword match · '+found.length+' of '+coverage.length),node('p','Source: '+(data.jd?'job description':'role keyword list')),node('p','Matched: '+(found.join(', ')||'None')),node('p','Missing: '+(missing.join(', ')||'None')))
 }catch(e){checkOut.textContent=e.message}finally{$('checkRun').disabled=false}
};
$('openEditor').onclick=()=>{
 const data=checkInput();if(!data.resume||!data.role)return checkOut.textContent='Enter a role and resume first.';
 if(!canReplace())return;
 current={...offline(data),draft:data.resume,changes:['Original text imported. Check headings and contact details.']};
 $('role').value=data.role;$('jd').value=data.jd;renderDraft();location.hash='results';routeStudio()
};
