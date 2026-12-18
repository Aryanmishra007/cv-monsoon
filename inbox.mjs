export const proposedInbox='cvmonsoon.support@gmail.com';
export function publicInbox(env){
 const email=String(env.PUBLIC_SUPPORT_EMAIL||'').trim();
 return /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)?email:''
}
export function addInbox(html,env){
 const email=publicInbox(env);
 if(!email)return html;
 const link='<a href="mailto:'+email+'">'+email+'</a>';
 return html.replace('</footer>',link+'</footer>').replace('<div class="signupNote">','<div class="signupNote">Support · '+link+'<br>');
}
