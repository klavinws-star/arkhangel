'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const mode=process.env.ARK_REPAIR_FIXTURE;
test('target behavior',()=>{if(mode==='broken-harness')throw new TypeError('Fixture dependency missing');assert.equal(mode==='fixed'?2:1,2)});
test('preserved behavior',()=>assert.equal(2+2,4));
