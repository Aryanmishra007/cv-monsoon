export function otpMail(code,reset){
 if(!/^\d{8}$/.test(code))throw Error('Invalid code format');
 const purpose=reset?'Reset your password':'Sign in to CV Monsoon';
 const instruction=reset?'Enter this code on the password reset page. Your password stays the same until you choose a new one.':'Enter this code in the CV Monsoon sign-in window you opened.';
 const safety='Never share this code. If you did not request it, ignore this email.';
 return {
  subject:reset?'Reset your CV Monsoon password':'Your CV Monsoon sign-in code',
  textContent:[purpose,instruction,code,'Expires in 10 minutes.',safety].join('\n\n'),
  htmlContent:`<!doctype html><html lang="en"><body style="margin:0;background:#f4f7fa;color:#172d42;font:16px/1.55 Arial,sans-serif"><div style="max-width:480px;margin:24px auto;background:white;border-top:4px solid #08776b;padding:24px"><strong style="color:#07675d">CV Monsoon</strong><h1 style="font-size:23px;margin:20px 0 8px">${purpose}</h1><p>${instruction}</p><div style="padding:16px 0;text-align:center;background:#edf7f5;border-radius:8px;font:bold 26px monospace;letter-spacing:2px">${code}</div><p style="text-align:center;font-size:14px">Expires in 10 minutes.</p><p style="border-top:1px solid #dae4ea;padding-top:16px;color:#43576b;font-size:14px">${safety}</p></div></body></html>`
 };
}
