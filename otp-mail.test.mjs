import assert from 'node:assert/strict';
import {otpMail} from './otp-mail.mjs';
for(const reset of [true,false]){
 const mail=otpMail('01234567',reset);
 assert(!mail.subject.includes('01234567'));
 for(const body of [mail.textContent,mail.htmlContent]){
  assert.equal(body.split('01234567').length,2);
  assert.match(body,/10 minutes/);
  assert.match(body,reset?/Reset your password/:/Sign in to CV Monsoon/);
  assert.match(body,/Never share/);
 }
}
assert.throws(()=>otpMail('<script>',false));
