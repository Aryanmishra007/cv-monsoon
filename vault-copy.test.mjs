import assert from 'node:assert/strict';
import {randomBytes,createCipheriv} from 'node:crypto';
import {copyEncryptedField} from './vault-copy.mjs';
const key=()=>randomBytes(32).toString('base64');
const a=key(),b=key();
for(const [table,field,aad] of [['resume_library','payload','["resume","u",1]'],['authenticator','sealed','totp:1'],['resume_provider','cipher',null]]){
  const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',Buffer.from(a,'base64'),iv);
  if(aad)c.setAAD(Buffer.from(aad));
  const data=Buffer.concat([iv,c.update(randomBytes(256)),c.final(),c.getAuthTag()]).toString('base64');
  const row=Object.freeze({owner:'u',id:1,[field]:data});
  const next=await copyEncryptedField(table,row,a,b);
  assert.notEqual(next[field],data);
  await copyEncryptedField(table,next,b,a);
  await assert.rejects(copyEncryptedField(table,row,key(),b));
  await assert.rejects(copyEncryptedField(table,{...row,id:2},a,b));
}
