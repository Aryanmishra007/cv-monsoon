import {timingSafeEqual} from 'node:crypto';

// Server-side only. Returns a new ciphertext without modifying the source.
export async function copyEncryptedField(table,row,oldKey,newKey){
  const keys=[oldKey,newKey].map(k=>{
    const bytes=Buffer.from(k,'base64');
    if(bytes.length!==32||bytes.toString('base64')!==k)throw Error('Invalid key');
    return bytes;
  });
  if(timingSafeEqual(...keys))throw Error('Keys must differ');
  let field,aad;
  if(table==='resume_library'&&row.owner&&row.id){
    field='payload';aad=JSON.stringify(['resume',row.owner,row.id]);
  }else if(table==='authenticator'&&row.id){
    field='sealed';aad='totp:'+row.id;
  }else if(table==='resume_provider'&&row.id===1){
    field='cipher';
  }else throw Error('Unsupported record');
  const packet=Buffer.from(row[field],'base64');
  if(packet.length<29||packet.toString('base64')!==row[field])throw Error('Invalid packet');
  const params=iv=>({name:'AES-GCM',iv,...(aad?{additionalData:Buffer.from(aad)}:{})});
  const [source,target]=await Promise.all(keys.map(k=>crypto.subtle.importKey('raw',k,'AES-GCM',false,['encrypt','decrypt'])));
  const plain=Buffer.from(await crypto.subtle.decrypt(params(packet.subarray(0,12)),source,packet.subarray(12)));
  try{
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const encrypted=await crypto.subtle.encrypt(params(iv),target,plain);
    const check=Buffer.from(await crypto.subtle.decrypt(params(iv),target,encrypted));
    try{if(!timingSafeEqual(plain,check))throw Error('Copy verification failed')}
    finally{check.fill(0)}
    return {...row,[field]:Buffer.concat([iv,Buffer.from(encrypted)]).toString('base64')};
  }finally{plain.fill(0)}
}
