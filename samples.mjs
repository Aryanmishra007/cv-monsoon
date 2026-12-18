const examples={
 graduate:['Neha Verma','Graduate Trainee','Operations','Excel, Power BI, SQL','order volumes','4 branches','BBA, Management'],
 specialist:['Vikram Roy','Data Engineer','Data','Python, SQL, Airflow','pipeline delays','12 workflows','B.Tech, Computer Science'],
 portfolio:['Isha Malik','Product Designer','Design','Figma, Prototyping, User research','onboarding completion','3 products','B.Des, Product Design'],
 ledger:['Rohan Joshi','Audit Associate','Finance','Excel, SAP, Reconciliation','invoice discrepancies','5 branches','B.Com, Accounting'],
 research:['Tara Sen','Research Associate','Research','R, Python, Tableau','survey responses','8 districts','MSc, Statistics'],
 impact:['Arjun Jain','Program Manager','Operations','Excel, Jira, Budgeting','delivery delays','6 teams','MBA, Management'],
 classic:['Ananya Rao','Management Trainee','Operations','Excel, Power BI, SQL','store sales','8 stores','BBA, Business Administration'],
 executive:['Kabir Shah','Operations Manager','Operations','Capacity planning, Excel, Lean','fulfilment times','3 distribution centres','MBA, Operations'],
 brief:['Meera Sen','Financial Analyst','Finance','Financial modelling, Excel, Power Query','operating expenses','6 cost centres','B.Com, Finance'],
 tech:['Dev Kumar','Software Engineer','Engineering','TypeScript, PostgreSQL, React','API latency','12 endpoints','B.Tech, Computer Science'],
 campus:['Riya Das','Graduate Analyst','Analytics','SQL, Python, Excel','customer retention','4 product categories','B.Sc, Statistics'],
 advisory:['Nisha Patel','Strategy Consultant','Strategy','Market research, Power BI, Excel','market share','5 regions','MBA, Strategy']
};
export const samples=Object.fromEntries(Object.entries(examples).map(([id,[name,role,team,tools,metric,scope,degree]])=>{
 const student=['classic','campus','graduate'].includes(id);
 const tech=id==='tech';
 const experience=student?'INTERNSHIP EXPERIENCE':'PROFESSIONAL EXPERIENCE';
 const project=tech?'Service health dashboard':'Performance review dashboard';
 const skills=tools.split(', ');
 const draft=[name,role,'Mumbai, India | '+name.split(' ')[0].toLowerCase()+'@example.org | https://example.org/portfolio',
 'PROFESSIONAL SUMMARY',
 student?'Recent graduate with hands-on experience translating weekly operating data into clear, usable reports. Built a dashboard to track '+metric+' across '+scope+'.':
 role+' with experience measuring '+metric+' across '+scope+'. Works with product and operations teams to define reporting standards, investigate exceptions and track results.',
 'TECHNICAL SKILLS','Tools: '+tools,'Methods: '+(tech?'Integration testing, API design, query optimisation':'Variance analysis, forecasting, stakeholder reporting'),
 experience,(student?team+' Intern':role)+' | '+(student?'Jan 2025 - May 2025':'Jul 2023 - Present'),'Northfield Example Labs | Mumbai',
 '- Built a reporting workflow in '+skills[0]+' to compare '+metric+' across '+scope+' and flag unusual changes for review.',
 '- Reduced weekly preparation time from 4 hours to 90 minutes by replacing manual checks with reusable validation rules.',
 '- Worked with 3 team leads to agree on definitions for 7 metrics and document the review process.',
 ...(student?[]:[team+' Associate | Jun 2021 - Jun 2023','Example Systems | Pune','- Investigated recurring data gaps in weekly reports and coordinated fixes with the teams responsible for each source.','- Prepared monthly performance summaries for 6 stakeholders, highlighting risks and documenting follow-up actions.']),
 'PROJECTS',project+' | 2025','- Used '+skills[1]+' to organise 12 months of records into a searchable view, with comparisons by month and category.',
 '- Added checks for missing entries and duplicate records, resolving 38 discrepancies before the final review.',
 'KEY ACHIEVEMENTS','- Presented findings to a panel of 5 reviewers and incorporated their feedback into the next release.',
 'EDUCATION',degree+' | '+(student?'2025':'2021'),'Example Institute of Management and Technology | Mumbai',
 'CERTIFICATIONS','- '+team+' Foundations | Example Learning Academy | 2024'].join('\n');
 return [id,{draft,skills}];
}));