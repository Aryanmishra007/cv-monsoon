import {pdf,docx} from './exports.mjs';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {layout} from './layout.mjs';
import {fileBreak,design} from './page-plan.mjs';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
for(const count of [9,26,39]){
 const draft=['Example Candidate','Data Analyst','test@example.com','Professional Experience','Data Analyst | 2018 - Present',
 ...Array.from({length:count},(_,i)=>'- Task'+String(i).padStart(2,'0')+' '+('Built dashboards and automated quality checks for regional sales reporting. ').repeat(i%3+1)),
 'Education','BSc Mathematics'].join('\n');
 const rows=layout(draft,'classic');
 const split=fileBreak(rows,design(false,'classic'),[],false,'classic');
 assert(split>0);
 const zip=await JSZip.loadAsync(await docx(draft,[],false,'classic'));
 const xml=await zip.file('word/document.xml').async('string');
 assert.equal(xml.split('<w:pageBreakBefore/>').length,2);
 assert(xml.split('<w:pageBreakBefore/>')[1].includes(rows[split].text.split(' ')[0]));
 const task=getDocument({data:await pdf(draft,[],false,'classic'),standardFontDataUrl:process.cwd().replaceAll('\\','/')+'/node_modules/pdfjs-dist/standard_fonts/'});
 const doc=await task.promise;
 assert.equal(doc.numPages,2);
 const heights=[],texts=[];
 for(const i of [1,2]){
 const items=(await (await doc.getPage(i)).getTextContent()).items.filter(x=>x.str.trim()&&x.transform[5]>15);
 const ys=items.map(x=>x.transform[5]);
 heights.push(Math.round(Math.max(...ys)-Math.min(...ys)));
 texts.push(items.map(x=>x.str).join(' '));
 }
 console.log(count,heights);
 assert(Math.abs(heights[0]-heights[1])<85);
 assert(texts[1].includes(rows[split].text.split(' ')[0]));
 assert.equal(texts.join(' ').match(/Task\d+/g).length,count);
 await task.destroy();
}
