// Store only a digest and an opaque request ID, never the resume text.
export function retryKeys(){
 const pending=new Map();
 return async(route,body)=>{
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(route+'\n'+body));
  const key=Array.from(new Uint8Array(bytes)).join('.');
  const id=pending.get(key)||crypto.randomUUID();
  pending.set(key,id);
  return {id,finish(){if(pending.get(key)===id)pending.delete(key)}};
 }
}
