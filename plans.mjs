export const plans=[
  {
    "name": "Resume Studio",
    "price": 60,
    "term": "2 resumes",
    "features": "Choose any two templates. PDF and Word included."
  },
  {
    "name": "Job search",
    "price": 89,
    "term": "7 days",
    "features": "Job search, role suggestions, application tracker and HR contacts"
  },
  {
    "name": "AI writing",
    "price": 99,
    "term": "7 days",
    "features": "AI coaching, interview practice and cover letters for 7 days"
  },
  {
    "name": "Full combo",
    "price": 499,
    "term": "1 month",
    "features": "All tools, 10 new resumes and keyword reviews"
  },
  {name:'Recruiter outreach',price:49,term:'7 days',features:'Search hiring contacts and prepare individual email drafts.'},
  {name:'Cover letters',price:39,term:'3 letters',features:'Tailored introductions for three applications.'},
  {name:'AI coach',price:69,term:'7 days',features:'Career guidance and interview practice.'},
  {name:'Resume check',price:29,term:'3 checks',features:'Keyword match and exported text review. No employer ATS score.'}
];
export const prices=new Map(plans.map(p=>[p.name,p.price*100]));


const overview={
 'Free preview':'View the template gallery without an account. Sign in for sample tools and support.',
 'Resume Studio':'Build and revise two resumes, compare layouts and download PDF or Word copies. Job tools are separate.',
 'Full combo':'All workspace services for one month, including 10 resume creations. Daily AI limits still apply.',
 'Job search':'Search job portals by title and city, track applications and find hiring contacts.',
 'AI writing':'Practice interview answers, ask the career coach and prepare cover letters during the seven-day period.',
 'Recruiter outreach':'Search by company or sector. Review an editable email draft before opening your mail app.',
 'Cover letters':'Create up to three letters using your role, experience and the employer’s details.',
 'AI coach':'Get career advice and feedback on interview answers. The shared limit is ten AI requests per day.',
 'Resume check':'Compare resume text with role or job keywords up to three times. No employer ATS score is promised.'
};
function card(p){
 return '<article><details><summary><strong>'+p.name+'</strong><b>₹'+p.price+' · '+p.term+'</b><span>View details</span></summary><p>'+overview[p.name]+'</p>'+(p.price?'<small>Preview only · Checkout unavailable</small>':'<a href="/preview#templates">Explore templates →</a>')+'</details></article>'
}
const main=['Resume Studio','Full combo'];
export const planCards='<div class="priceCards" aria-label="Plan comparison">'+card({name:'Free preview',price:0,term:'12 samples'})+plans.filter(p=>main.includes(p.name)).map(card).join('')+'</div><h3>Individual services &amp; bundles</h3><div class="extraPrices">'+plans.filter(p=>!main.includes(p.name)).map(card).join('')+'</div><p>Proposed pricing · Paid checkout is not available yet.</p>';
