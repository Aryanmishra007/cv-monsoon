import {cp,readFile,writeFile} from 'node:fs/promises';
const url=new URL(process.env.URL);
if(url.protocol!=='https:'||url.origin!==process.env.URL)throw Error('Production site URL required');
await cp('public','netlify-public',{recursive:true});
for(const file of ['netlify-public/robots.txt','netlify-public/sitemap.xml','dist/server/index.js']){
 const data=await readFile(file,'utf8');
 await writeFile(file,data.replaceAll('https://cv-monsoon.netlify.app',url.origin))
}

await cp('.local-site/modules','netlify-public/modules',{recursive:true});
