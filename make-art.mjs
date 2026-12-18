import fs from 'node:fs';
const shapes={
brand:'M19 18H42L52 28V55H19Z M41 19V29H51 M26 37H39 M26 45L32 50L47 36',
studio:'M19 51L22 41L45 18L54 27L31 50Z M39 24L48 33 M22 41L31 50 M39 53H54',
templates:'M36 15L58 26L36 37L14 26Z M15 36L36 47L57 36 M15 46L36 57L57 46',
career:'M15 26H57V54H15Z M27 25V18H45V25 M15 35Q36 44 57 35 M36 36V44',
letter:'M15 21H57V52H15Z M16 23L36 39L56 23 M16 51L29 36 M56 51L43 36',
contacts:'M22 16H53V56H22Z M16 25H25 M16 36H25 M16 47H25 M32 46Q38 37 45 46 M38 26A5 5 0 1 0 38.1 26Z',
coach:'M16 20H55V47H35L23 56V47H16Z M36 25Q37 33 45 34Q37 35 36 43Q35 35 27 34Q35 33 36 25Z',
library:'M14 23H31L36 29H57V52H14Z M15 36H56 M28 44H42',
pricing:'M16 17H39L57 35L35 57L16 38Z M26 26H27 M34 43L43 34',
faq:'M27 28C27 15 48 16 46 29C45 35 36 34 36 42 M36 50V51',
account:'M36 15L54 23V35Q54 48 36 57Q18 48 18 35V23Z M27 35L34 42L46 29',
review:'M17 51V40 M27 51V32 M37 51V38 M47 51V24 M17 30L28 21L37 27L53 15'
};
fs.mkdirSync('public/art',{recursive:true});
for(const [i,[k,d]] of Object.entries(shapes).entries()){
 if(k==='brand')continue;
 const [light,dark]=[['#477eff','#152978'],['#18c5b4','#005660'],['#aa85ff','#462491'],['#429fff','#153677']][i%4];
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 88"><defs><linearGradient id="a" x2=".8" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs><g transform="translate(8 5) rotate(-6 36 36)"><rect y="6" width="72" height="72" rx="20" fill="${dark}"/><rect x="1" y="1" width="70" height="70" rx="19" fill="url(#a)" stroke="${light}" stroke-width="2"/><path d="M4 23Q5 4 23 4H51Q63 4 66 14Q36 12 4 35Z" fill="#fff" opacity=".14"/><g stroke-linecap="round" stroke-linejoin="round" stroke-width="4" fill="none"><path d="${d}" transform="translate(0 3)" stroke="#102357" opacity=".45"/><path d="${d}" stroke="white"/></g><circle cx="62" cy="60" r="8" fill="#084569"/><circle cx="62" cy="58" r="8" fill="#77ffdb"/><circle cx="60" cy="55" r="2" fill="white"/></g></svg>`;
 fs.writeFileSync(k==='brand'?'favicon.svg':'public/art/'+k+'.svg',svg);
}

// Preserve the standalone brand mark.
