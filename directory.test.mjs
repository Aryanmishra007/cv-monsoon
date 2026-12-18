import assert from 'node:assert/strict';
import {hiringDirectory as rows} from './directory.mjs';
import {readFileSync} from 'node:fs';
assert.ok(rows.length>=100);
assert.equal(new Set(rows.map(r=>r[1].toLowerCase())).size,rows.length);
const client=readFileSync('.local-site/app.js','utf8');
for(const [name,email,kind,url] of rows){
 assert.ok(name&&kind&&/^https?:/.test(url)&&/^\S+@\S+\.\S+$/.test(email),name);
 assert.ok(!client.includes(email),name);
}
console.log(rows.length,'unique application emails and source links. No email addresses in client script.');
