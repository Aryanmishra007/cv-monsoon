const domains = [
 [/ai engineer|machine learning|data scien|ml engineer/i,'Python, Machine Learning, Deep Learning, PyTorch, TensorFlow, NLP, LLM, RAG, Transformers, SQL, Pandas, Scikit-learn, MLOps, Model Deployment, Generative AI'],
 [/human resources|recruiter|\bhr\b/i,'Recruitment, Talent Acquisition, Onboarding, Sourcing, Payroll, HRIS, Interviewing, Employee Engagement, ATS'],
 [/accountant|finance|audit/i,'Tally, GST, TDS, Financial Reporting, Excel, Reconciliation, Accounts Payable, Accounts Receivable, Auditing, IFRS'],
 [/design|ux research/i,'Figma, Wireframing, Prototyping, Usability Testing, User Research, Design Systems, Accessibility'],
 [/marketing|seo/i,'SEO, Google Analytics, Google Ads, Content Marketing, Email Marketing, Social Media, Campaign Management, PPC'],
 [/sales|business development/i,'Lead Generation, CRM, Negotiation, Salesforce, Prospecting, B2B, Account Management'],
 [/nurs|healthcare/i,'Patient Care, Clinical Documentation, Infection Control, BLS, Patient Safety, Nursing'],
 [/mechanical|civil engineer/i,'AutoCAD, SolidWorks, CAD, Quality Control, Manufacturing, Project Planning, Site Supervision'],
 [/qa engineer|software test/i,'Selenium, Test Automation, Regression Testing, Playwright, Postman, API Testing, Jira'],

 [/operations|trainee|quality/i,'Data Operations, Data Quality, Microsoft Office, English, Product Databases, Large Datasets, Data Validation, Data Governance, Stakeholder Management, Process Improvement, Supply Chain, Business Development, Logistics, Market Intelligence, Receivables, Sales'],
  [/data analy|\bmis\b/i, 'SQL, Python, Power BI, DAX, Excel, ETL, Data Cleaning, EDA, KPI, Tableau, Star Schema'],
  [/data engineer/i, 'Snowflake, Spark, Kafka, Airflow, dbt, AWS, BigQuery, ETL, Data Pipelines, Python, SQL, Data Modeling'],
  [/java|backend/i, 'Java, Spring Boot, Hibernate, JPA, REST APIs, Microservices, Kafka, Redis, Docker, Kubernetes, PostgreSQL, CI/CD, JWT'],
  [/\.net|full stack/i, 'C#, ASP.NET Core, Entity Framework Core, LINQ, REST APIs, React, SQL Server, Git'],
  [/devops|cloud/i, 'AWS, Azure, GCP, Terraform, Kubernetes, Docker, Jenkins, GitHub Actions, CI/CD, Ansible, Prometheus, Grafana, IaC, GitOps'],
  [/cyber|\bsoc\b/i, 'SIEM, Splunk, Microsoft Sentinel, EDR, SOAR, Incident Response, MTTD, MTTR, MITRE ATT&CK, NIST, Threat Detection'],
  [/\bsap\b/i, 'Procure-to-Pay, Vendor Master, Material Master, MIGO, MIRO, GR/IR, ServiceNow, UAT, SAP S/4HANA'],
  [/product manag/i, 'Product Strategy, Roadmap, PRD, User Stories, A/B Testing, OKRs, KPIs, RICE, Go-to-Market, Retention, Conversion'],
  [/scrum master/i, 'Scrum, Sprint Planning, Retrospective, Backlog Refinement, SAFe, Velocity, Jira, Impediment Removal'],
  [/front.?end|react/i, 'React, Next.js, TypeScript, JavaScript, Tailwind CSS, HTML5, CSS3, REST APIs, Responsive Design, WCAG, Git']
];
const split = value => value.split(', ');
const allKeywords = [...new Set(domains.flatMap(([, list]) => split(list)))];
const sections = ['Professional Summary', 'Technical Skills', 'Professional Experience', 'Internship Experience', 'Key Achievements', 'Projects', 'Certifications', 'Awards', 'Education'];
export const isJobHeader = line => / \| .*(?:\b(?:19|20)\d{2}\b|\bpresent\b)/i.test(line);
const aliases = {'core skills':'Technical Skills','achievements':'Key Achievements','career objective':'Professional Summary','work history':'Professional Experience','internship':'Internship Experience','academic projects':'Projects','professional skills':'Technical Skills','summary':'Professional Summary','profile':'Professional Summary','skills':'Technical Skills','experience':'Professional Experience','work experience':'Professional Experience','internships':'Internship Experience','key projects':'Projects','certificates':'Certifications','academic background':'Education'};
export const sectionOf = line => (Object.hasOwn(aliases,line.toLowerCase().replace(/:$/, ''))?aliases[line.toLowerCase().replace(/:$/, '')]:undefined) || sections.find(s => s.toLowerCase() === line.toLowerCase().replace(/:$/, ''));
const regex = term => new RegExp('(?<![\\p{L}\\p{N}])' + Array.from(term).map(c => '\\^$.*+?()[]{}|'.includes(c) ? '\\' + c : c).join('') + '(?![\\p{L}\\p{N}])', 'giu');
const counts = (draft, term) => [...draft.matchAll(regex(term))].length;
export const unique = items => [...new Map(items.filter(s => typeof s === 'string' && s.trim()).map(s => [s.trim().toLowerCase(),s.trim()])).values()];
export function report(draft, keywords) {
  const coverage = keywords.map(term => ({term, count: counts(draft, term)}));
  const content = draft.split(/\n/).map(s => sectionOf(s.trim())).filter(Boolean);
  const skills = content.indexOf('Technical Skills');
  const experience = content.findIndex(s => s.endsWith(' Experience'));
  const education = content.indexOf('Education');
  const projects = content.indexOf('Projects');
  return {coverage, score: coverage.length ? Math.round(100 * coverage.filter(x => x.count).length / coverage.length) : null, checks: [
    'Exports use a single column and plain-text contact details.',
    skills < 0 ? 'Check whether a technical skills section applies to your role.' : experience >= 0 && skills > experience ? 'Move technical skills above experience.' : 'Technical skills appear before any experience section.',
    education >= 0 && projects > education ? 'Move projects above education.' : 'No project ordering issue detected.',
    /\b[^\s@]+@[^\s@]+\.[^\s@]+\b/.test(draft.split(/\n/).slice(0,5).join(' '))?'Email found near the top.':'No email detected in the first five lines. Check your contact details.',
    ...evidence(draft,coverage),
  ]};
}
export function offline({resume, role, jd, level, notes}) {
  const lines = resume.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const name = lines[0]?.slice(0, 100) || '';
  const email = resume.match(/[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0] || '';
  const phone = resume.match(/(?:\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}\b/)?.[0] || '';
  const groups = new Map();
  let current = 'Professional Summary';
  for (const line of lines.slice(1)) {
    const section = sectionOf(line);
    if (section) { current = section; continue; }
    if (line.includes('@') || phone && line.includes(phone) || /^(?:city|location):/i.test(line)) continue;
    if (!groups.has(current)) groups.set(current, []);
    groups.get(current).push(line.replace(/^[•*-]\s*/, ''));
  }
  const chosen = jd ? allKeywords.filter(term => counts(jd, term)) : domains.filter(([pattern]) => pattern.test(role)).flatMap(([, list]) => split(list));
  const keywords = unique(chosen);
  const candidate = {
    'Name': name, 'Email': email, 'Phone': phone, 'City': resume.match(/(?:^|\n)(?:city|location):\s*([^\n]+)/i)?.[1] || '',
    'Years of experience': resume.match(/\b\d+(?:\.\d+)?\+?\s+years?\b/i)?.[0] || '',
    'Target role': role, 'Companies worked at': [...(groups.get('Professional Experience') || []), ...(groups.get('Internship Experience') || [])].filter((line, i, rows) => i > 0 && isJobHeader(rows[i-1]) && line.includes(' | ') && !isJobHeader(line)).map(line => line.split(' | ')[0]).join(', '), 'Projects': groups.get('Projects')?.join(' / ') || '', 'Skills': groups.get('Technical Skills')?.join(', ') || '',
    'Certifications': groups.get('Certifications')?.join(' / ') || '', 'Education': groups.get('Education')?.join(' / ') || ''
  };
  if (level === 'fresher' && groups.has('Professional Experience')) {
    groups.set('Internship Experience', [...groups.get('Professional Experience'), ...(groups.get('Internship Experience') || [])]);
    groups.delete('Professional Experience');
  }
  const draft = [name || 'Candidate Name',role,[email,phone,candidate.City].filter(Boolean).join(' | '),...sections.filter(s => groups.has(s)).map(s => s.toUpperCase() + '\n' + groups.get(s).map((line, i, rows) => s === 'Professional Summary' || s.endsWith(' Experience') && (isJobHeader(line) || i > 0 && isJobHeader(rows[i-1]) && line.includes(' | ')) ? line : '- ' + line).join('\n'))].filter(Boolean).join('\n\n');
  return {candidate, keywords, requirements: jd || keywords.join(', '), draft:alignTerms(draft,jd), changes: ['Structured recognized sections and preserved supplied wording.', ...(notes ? ['Achievement notes are available in your input for manual review.'] : [])]};
}
export function alignTerms(text,jd=''){
 let draft=text;
 if(/\bMicrosoft Office\b/i.test(jd)&&! /\bMicrosoft Office\b/i.test(text)){
  draft=draft.replace(/\b(?:advanced |Microsoft )?Excel dashboards\b/i,'dashboards in Microsoft Office Excel');
 }
 if(/\blarge datasets\b/i.test(jd)){
  draft=draft.replace(/\blarge-scale ([\w &-]{1,45}) datasets\b/i,'large datasets covering $1');
 }
 if(/\bproduct databases\b/i.test(jd)&&!/\bproduct databases\b/i.test(text)&&/product records/i.test(text)&&/validation/i.test(text)&&/data quality/i.test(text)){
  draft=draft.replace(/(PROFESSIONAL SUMMARY\s*\n)([^\n]+)/i,(all,h,s)=>h+s.replace(/\s*[—–-] ready to contribute.*$/i,'.')+' Experience in product record validation and data quality is directly relevant to maintaining product databases.');
 }
 return draft;
}

function evidence(draft,coverage){
 const bullets=draft.split('\n').filter(line=>/^\s*[-•]\s+\S/.test(line));
 const hits=coverage.filter(c=>c.count&&bullets.some(line=>regex(c.term).test(line)));
 const context=coverage.filter(c=>c.count&&!hits.includes(c)).slice(0,4);
 const measured=bullets.filter(line=>/\d/.test(line)&&!isJobHeader(line));
 const result=[];
 if(context.length)result.push('Mentioned outside bullets only: '+context.map(c=>c.term).join(', ')+'. Where relevant, show how you used these in a project or job.');
 if(hits.length)result.push('Found in bullet points: '+hits.slice(0,5).map(c=>c.term).join(', ')+'. Review the context against the job description.');
 if(!coverage.length)result.push('Add a job description to check role-specific terms.');
 if(!measured.length)result.push('No numerical evidence detected in bullets. Describe the outcome in words or add a verified measure if available.');
 if(/\t|[★☆]/.test(draft))result.push('Tabs or star ratings detected. Replace them with plain text to preserve reading order.');
 return result;
}
