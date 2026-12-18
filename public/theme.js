(()=>{
 const root=document.documentElement,system=matchMedia('(prefers-color-scheme: dark)');
 let choice;
 try{choice=localStorage.getItem('cv-theme')}catch{}
 const toggle=document.createElement('button');
 toggle.className='themeSwitch';toggle.type='button';
 function paint(){
 const dark=choice==='night';
 root.dataset.theme=dark?'night':'day';
 toggle.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>')+'</svg>';
 toggle.setAttribute('aria-label',dark?'Switch to day mode':'Switch to night mode');
 }
 paint();
 toggle.onclick=()=>{choice=root.dataset.theme==='night'?'day':'night';paint();try{localStorage.setItem('cv-theme',choice)}catch{}};
 system.addEventListener('change',paint);
 document.addEventListener('DOMContentLoaded',()=>document.querySelector('header')?.append(toggle));
})();
