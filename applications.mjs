import {sql,nowSec} from './activity.mjs';
export async function applications(env,data){
 const owner=env.customerId;
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'private,no-store'}});
 if(!owner||!(env.accessUntil>nowSec()))return reply({error:'Access required'},403);
 const q=(s,...a)=>sql(env,s,...a);
 await q('CREATE TABLE IF NOT EXISTS applications_cv(owner TEXT,company TEXT COLLATE NOCASE,position TEXT COLLATE NOCASE,stage TEXT,updated INTEGER,PRIMARY KEY(owner,company,position))').run();
 if(data.action!=='list'){
 const company=String(data.company||'').trim(),position=String(data.position||'').trim();
 if(!company||company.length>90||!position||position.length>100)return reply({error:'Check the company and role.'},400);
 if(data.action==='add')await q("INSERT OR IGNORE INTO applications_cv SELECT ?,?,?,'Saved',? WHERE (SELECT count(*) FROM applications_cv WHERE owner=?)<100",owner,company,position,nowSec(),owner).run();
 else if(data.action==='remove')await q('DELETE FROM applications_cv WHERE owner=? AND company=? AND position=?',owner,company,position).run();
 else if(data.action==='update'&&['Saved','Applied','Interview','Offer','Closed'].includes(data.stage))await q('UPDATE applications_cv SET stage=?, updated=? WHERE owner=? AND company=? AND position=?',data.stage,nowSec(),owner,company,position).run();
 else return reply({error:'Invalid status'},400);
 }
 return reply({items:(await q('SELECT company,position,stage FROM applications_cv WHERE owner=? ORDER BY updated DESC,company LIMIT 100',owner).all()).results});
}
