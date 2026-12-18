import {separateVault} from './netlify-vault.mjs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const original=new DatabaseSync(':memory:');
const next=separateVault(original);
for(const t of ['resume_provider','resume_library','authenticator']){
  const schema='CREATE TABLE IF NOT EXISTS '+t+'(id INTEGER PRIMARY KEY, data TEXT)';
  original.exec(schema);
  original.prepare('INSERT INTO '+t+' VALUES (1,?)').run('old');
  next.prepare(schema).run();
  next.prepare('INSERT OR REPLACE INTO '+t+' VALUES (1,?)').run('new');
  next.prepare('UPDATE '+t+' SET data=?').run('changed');
  assert.equal(next.prepare('SELECT data FROM '+t).get().data,'changed');
  next.prepare('DELETE FROM '+t).run();
  assert.equal(original.prepare('SELECT data FROM '+t).get().data,'old');
}
for(const table of ['accounts','payu_orders']){
  original.exec('CREATE TABLE '+table+'(id INTEGER)');
  next.prepare('INSERT INTO '+table+' VALUES (1)').run();
  assert.equal(original.prepare('SELECT id FROM '+table).get().id,1);
}
