import {Footer,PageNumber,ExternalHyperlink,AlignmentType, BorderStyle, Document, LevelFormat, Packer, Paragraph, Tab, TabStopType, TextRun} from 'docx';
import {PDFString,PDFDocument, StandardFonts, rgb} from 'pdf-lib';
import {isJobHeader,sectionOf} from './engine.mjs';

import {layout,segments} from './layout.mjs';
import {design,plan,fileBreak} from './page-plan.mjs';
export async function docx(draft, keywords, compact,template) {
  const s = design(compact,template);
  if(template==='classic'&&compact===true&&draft.length<2050&&draft.split('\n').length<36){
    Object.assign(s,{body:22,heading:24,before:235,after:95,bullet:46,job:115,title:24});
  }
  const rows=layout(draft,template);
  const split=fileBreak(rows,s,keywords,compact,template);
  const children = rows.map(({kind,text,date},index) => {
    const contactLength=kind==='contact'?segments({kind,text}).map(p=>p.text).join('').length:0;
    const run = (value,bold=false,italics=false) => new TextRun({text:value,font:s.font,color:'000000',size:kind==='contact'?Math.max(14,Math.min(17,Math.floor(1830/Math.max(1,contactLength)))):['name','title','heading'].includes(kind)?s[kind]:s.body,bold,italics});
    const centered = !s.left && ['name','title','contact'].includes(kind);
    const paragraph = {keepLines:true,pageBreakBefore:index===split,spacing:{after:0,before:0},children:[run(text,kind === 'name' || kind === 'title' || kind === 'heading' || kind === 'job')]};
    if (centered) paragraph.alignment = AlignmentType.CENTER;
    if (kind === 'heading'||template==='campus'&&kind==='contact') Object.assign(paragraph,{border:{bottom:{style:BorderStyle.SINGLE,size:8,color:'000000'}},spacing:{before:s.before,after:s.after},keepNext:true});
    if (kind === 'job') Object.assign(paragraph,{children:[run(text,true),new TextRun({children:[new Tab(),date],font:s.font,color:'000000',size:s.body,italics:true})],tabStops:[{type:TabStopType.RIGHT,position:s.width-2*s.margin}],spacing:{before:s.job,after:8},keepNext:true});
    if (kind === 'bullet') Object.assign(paragraph,{numbering:{reference:'bullets',level:0},spacing:{before:s.bullet,after:s.bullet},children:[]});
    if(kind!=='job')paragraph.children=segments({kind,text},keywords).map(p=>p.href?new ExternalHyperlink({link:p.href,children:[run(p.text)]}):run(p.text,p.bold,kind==='company'));
    if(kind==='company')paragraph.keepNext=true;
    return new Paragraph(paragraph);
  });
  const margin = Object.fromEntries(['top','bottom','left','right'].map(key => [key,s.margin]));
  const document = new Document({numbering:{config:[{reference:'bullets',levels:[{level:0,format:LevelFormat.BULLET,text:'•',alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:s.indent,hanging:s.hanging}}}}]}]},sections:[{footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({font:'Arial',size:16,children:['Page ',PageNumber.CURRENT,' of ',PageNumber.TOTAL_PAGES]})]})]})},properties:{page:{size:{width:s.width,height:s.height},margin:{...margin,bottom:Math.max(430,s.margin),footer:180}}},children}]});
  return new Uint8Array(await (await Packer.toBlob(document)).arrayBuffer());
}
export async function pdf(draft, keywords, compact,template,retry=true) {
  const s = design(compact,template);
  if(template==='classic'&&compact===true&&draft.length<2050&&draft.split('\n').length<36){
    Object.assign(s,{body:22,heading:24,before:235,after:95,bullet:46,job:115,title:24});
  }
  const document = await PDFDocument.create();
  const styles = await Promise.all((s.serif?[StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,StandardFonts.TimesRomanItalic]:[StandardFonts.Helvetica,StandardFonts.HelveticaBold,StandardFonts.HelveticaOblique]).map(f => document.embedFont(f)));
  const [normal,bold,italic] = styles;
  const rows=layout(draft,template);
  const {records,split,wrap}=plan(rows,s,keywords,compact,template,styles);
  const margin=s.margin/20,width=s.width/20,heightPt=s.height/20;
  let page, y;
  function ensure(height) {
    if (!page || y - height < Math.max(21,margin)) {page = document.addPage([width,heightPt]); y = heightPt-margin;}
  }
  for (const [idx,{kind,text,date}] of rows.entries()) {
    if(idx===split&&document.getPageCount()===1)page=null;
    const {size,centered,bullet,heading,left,space,dateText,dateWidth,lines}=records[idx];
    ensure(size + space + (heading ? 15 : 0));
    y -= space;
    lines.forEach((line,index) => {
      ensure(size+2);
      y -= size;
      let x = centered ? (width-line.reduce((sum,t)=>sum+t.w,0))/2 : left;
      if (bullet && !index) page.drawText('•',{x:left-s.hanging/20,y,font:normal,size});
      for(const {value,font,w,href} of line){
        page.drawText(value,{x,y,font,size});
        if(href){
          const annotation=document.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,y-2,x+w,y+size],Border:[0,0,0],A:{S:'URI',URI:PDFString.of(encodeURI(href).replace(/%25([a-f0-9]{2})/gi,'%$1'))}});
          page.node.addAnnot(document.context.register(annotation));
        }
        x+=w;
      }
      if (!index && dateText && dateWidth < 180) page.drawText(dateText,{x:width-margin-dateWidth,y,font:italic,size});
      y -= 2;
    });
    if (dateText && dateWidth >= 180) {
      for (const line of wrap([{text:dateText}],size,width-2*margin)) {
        ensure(size+2); y -= size;
        let x = width-margin-line.reduce((sum,t)=>sum+t.w,0);
        for (const {value,font,w} of line) {page.drawText(value,{x,y,font,size});x += w;}
        y -= 2;
      }
    }
    if (heading || template==='campus'&&kind==='contact') {
      y-=1.5;
      page.drawLine({start:{x:margin,y},end:{x:width-margin,y},color:rgb(0,0,0),thickness:.7});
      y -= s.after/20;
    }
  }
  if(retry&&document.getPageCount()>(compact?1:2))return pdf(draft,keywords,2,template,false);
  document.getPages().forEach((p,i)=>{const label='Page '+(i+1)+' of '+document.getPageCount();p.drawText(label,{font:normal,size:8,x:(width-normal.widthOfTextAtSize(label,8))/2,y:9})});
  return document.save();
}
export function fileName(draft, ext) {
  const [name,role] = draft.split(/\n/).map(s => s.trim()).filter(Boolean);
  const clean = s => (s || '').normalize('NFKD').replace(/[^a-z0-9]/gi,'').slice(0,80);
  return (clean(name?.split(/\s+/)[0]) || 'Candidate')+'_'+(clean(role) || 'TargetRole')+'_Resume.'+ext;
}
