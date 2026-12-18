import {onePage} from './layout.mjs';
import {samples} from './samples.mjs';
import {pdf} from './exports.mjs';
import {PDFDocument} from 'pdf-lib';
import assert from 'node:assert/strict';
assert.equal(onePage({experience:'2018 - 2020\n2020 - 2022\n2022 - 2024'}),false);
assert.equal(onePage({experience:'2022 - 2024\n2022 - 2024'}),true);
for(const [key,s] of Object.entries(samples)){
const pages=(await PDFDocument.load(await pdf(s.draft,s.skills,onePage({resume:s.draft}),key))).getPageCount();
console.log(key,pages)}
