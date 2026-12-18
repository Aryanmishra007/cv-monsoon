import assert from 'node:assert/strict';
import {parseSections,serialize} from './sections.mjs';
const draft='Example Name\nSales Associate\n\nSKILLS\nSales\n\nPROJECTS\n- Local project';
const rows=parseSections(draft);
assert.equal(serialize(rows),draft);
assert.equal(rows.length,3);
assert.equal(parseSections(serialize([rows[0],rows[2],rows[1]]))[1].heading,'PROJECTS');

import {report} from './engine.mjs';
const feedback=report(draft,['Sales','project']).checks.join(' ');
assert.match(feedback,/outside bullets only: Sales/);
assert.match(feedback,/Found in bullet points: project/);
assert.match(feedback,/No email/);
