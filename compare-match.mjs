import {pdf,docx} from './exports.mjs';
import {samples} from './samples.mjs';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import mammoth from 'mammoth';
import {report,alignTerms} from './engine.mjs';
import {writeFileSync} from 'node:fs';
const {value:raw}=await mammoth.extractRawText({path:process.argv[2]});
const terms=['data operations','data quality','Excel','Microsoft Office','English','product databases','large datasets'];
const score=t=>report(t,terms).score;
const names=Object.keys(samples);const tailored=alignTerms(raw,terms.join(", "));

const lines=['Template,Original keyword match %,PDF match %,Word match %,PDF pages'];
for(const id of names){
 const task=getDocument({data:await pdf(tailored,terms,true,id),isEvalSupported:false,standardFontDataUrl:process.cwd().replaceAll('\\','/')+'/node_modules/pdfjs-dist/standard_fonts/'});
 const p=await task.promise;let text='';
 for(let i=1;i<=p.numPages;i++)text+=' '+(await (await p.getPage(i)).getTextContent()).items.map(t=>t.str).join(' ');
 const w=(await mammoth.extractRawText({buffer:Buffer.from(await docx(tailored,terms,true,id))})).value;
 lines.push([id,score(raw),score(text),score(w),p.numPages].join(','));
 await task.destroy();
}
console.log(lines.join('\n'));writeFileSync('../CV-Monsoon-match.csv',lines.join('\n'));
