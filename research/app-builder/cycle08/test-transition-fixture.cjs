'use strict';
// Same assertions on baseline/candidate/regression. Skip is an explicit negative control.
const {test}=require('node:test'),assert=require('node:assert/strict');
const variant=process.env.ARK_FIXTURE_VARIANT||'baseline';
function merge(a,b){if(variant==='baseline')return a.concat(b);const out=[...new Set(a.concat(b))];return variant==='regression'?out.sort():out}
test('duplicate items removed',{skip:variant==='skipped'},()=>assert.deepEqual(merge(['a'],['a','b']),['a','b']));
test('preserve first occurrence order',()=>assert.deepEqual(merge(['b'],['a']),['b','a']));
