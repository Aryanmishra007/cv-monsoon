import {gradeReview,roundScore,questionsFor} from './interview.mjs';
import assert from 'node:assert/strict';
const parsed=gradeReview('4,3,2,3 | Good example. Describe your contribution.');
assert.equal(roundScore(Array(5).fill(parsed)),75);
assert.equal(roundScore([parsed]),null);
assert.throws(()=>gradeReview('90%'));
assert.throws(()=>gradeReview('5,4,3,1 | invalid'));
for(const role of ['Designer','AI Engineer','Sales','Data analyst']){
 const a=questionsFor(role,'How would you test a product?\nHow would you test a product?');
 assert.equal(a.ai,1);
 assert.equal(new Set([...a.items,...questionsFor(role,'',1,a.items).items]).size,10);
}
console.log('Round scoring and question rotation passed');
