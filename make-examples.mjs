import {samples} from './samples.mjs';
import {pdf,docx} from './exports.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {createCanvas} from '@napi-rs/canvas';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
const dir='public/examples/';
await mkdir(dir,{recursive:true});
for(const [id,{draft,skills}] of Object.entries(samples)){
 if(process.argv[2]&&id!==process.argv[2])continue;
 const bytes=await pdf(draft,skills,true,id);
 await writeFile(dir+id+'.pdf',bytes);
 await writeFile(dir+id+'.docx',await docx(draft,skills,true,id));
 const task=getDocument({data:bytes,standardFontDataUrl:process.cwd().replaceAll('\\','/')+'/node_modules/pdfjs-dist/standard_fonts/',isEvalSupported:false});
 const doc=await task.promise,page=await doc.getPage(1),viewport=page.getViewport({scale:1.25});
 const canvas=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));
 await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
 await writeFile(dir+id+'.png',canvas.toBuffer('image/png'));
 console.log(id,doc.numPages,(await page.getAnnotations()).length);
 await task.destroy();
}