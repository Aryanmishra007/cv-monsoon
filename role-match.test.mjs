import {offline,report} from './engine.mjs';
import assert from 'node:assert/strict';
assert.equal(report('JavaScript MySQL paid',['Java','SQL','AI']).score,0);
for(const [role,jd] of Object.entries({'AI Engineer':'Python, RAG, PyTorch, LLM, SQL','Data Analyst':'Excel, SQL, Python, Tableau, Power BI','Recruiter':'Payroll, Onboarding, Recruitment, HRIS, Sourcing','Accountant':'Tally, GST, Excel, TDS, Reconciliation','Marketing':'SEO, PPC, Google Ads, Google Analytics, Email Marketing','Nurse':'Patient Care, Nursing, BLS, Patient Safety, Infection Control','QA Engineer':'Selenium, Test Automation, Regression Testing, Playwright, Postman'})){
 const resume='Example Candidate\nTechnical Skills\n'+jd.split(', ').slice(0,4).join(', ');
 const d=offline({role,resume,jd,notes:''});
 const result=report(d.draft,d.keywords);
 console.log(role,result.score,result.coverage.length);
 assert.equal(result.score,80);
}
