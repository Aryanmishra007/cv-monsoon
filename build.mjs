import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {build} from 'esbuild';

await mkdir('.local-site',{recursive:true});
await mkdir('dist/server',{recursive:true});
await Promise.all([
  copyFile('password.js','.local-site/password.js'),
  copyFile('index.html','.local-site/index.html'),
  copyFile('style.css','.local-site/style.css'),
  copyFile('favicon.svg','.local-site/favicon.svg'),
  copyFile('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs','.local-site/pdf.worker.mjs'),
  build({entryPoints:['app.mjs'],banner:{js:`if(!document.getElementById('openEditor')){const u=new URL(location.href);if(!u.searchParams.has('workspaceUpdate')){u.searchParams.set('workspaceUpdate','34');location.replace(u.href)}else{document.body.prepend('Workspace updated. Please reopen CV Monsoon.')}throw new Error('Reloading outdated workspace')}`},outdir:'.local-site',splitting:true,chunkNames:'modules/[name]-[hash]',bundle:true,minify:true,format:'esm',target:'es2022',logLevel:'warning'})
]);
const assetFiles=['password.js','index.html','style.css','app.js','pdf.worker.mjs','favicon.svg'];
const assets=Object.fromEntries(await Promise.all(assetFiles.map(async name=>[name,await readFile('.local-site/'+name,'utf8')])));
assets['about.html']=await readFile('about.html','utf8');
await build({
  entryPoints:['worker.mjs'],outfile:'dist/server/index.js',bundle:true,minify:true,format:'esm',target:'es2022',logLevel:'warning',
  plugins:[{name:'embedded-assets',setup(builder){
    builder.onResolve({filter:/^virtual:assets$/},()=>({path:'assets',namespace:'site'}));
    builder.onLoad({filter:/.*/,namespace:'site'},()=>({contents:'export default '+JSON.stringify(assets),loader:'js'}));
  }}]
});
