export function retention(original,output){
 const words=s=>s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[];
 const source=words(original),available=new Map();
 for(const w of words(output))available.set(w,(available.get(w)||0)+1);
 let matches=0;
 for(const w of source)if(available.get(w)>0){matches++;available.set(w,available.get(w)-1)}
 return source.length?Math.round(100*matches/source.length):null;
}
