import {samples} from './samples.mjs';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import mammoth from 'mammoth';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {report} from './engine.mjs';
for(const [id,{skills,draft}] of Object.entries(samples)){
 const file='public/examples/'+id;
 const task=getDocument({data:new Uint8Array(readFileSync(file+'.pdf')),isEvalSupported:false,standardFontDataUrl:process.cwd().replaceAll('\\','/')+'/node_modules/pdfjs-dist/standard_fonts/'});const pdf=await task.promise;
 assert.equal(pdf.numPages,1);
 const page=await pdf.getPage(1);
 const text=(await page.getTextContent()).items.map(i=>i.str).join(' ');
 const word=(await mammoth.extractRawText({path:file+'.docx'})).value;
 for(const t of [text,word]){
  assert.ok(t.includes(draft.split('\n')[0])&&t.includes('@example.org')&&t.includes('EDUCATION')&&t.includes('PROJECTS'),id);
  assert.equal(report(t,skills).score,100,id);
 }
 assert.ok((await page.getAnnotations()).some(a=>a.url?.startsWith('https://example.org/')));
 console.log(id,'PDF + DOCX skills recovered',skills.length);
 await task.destroy();
}

