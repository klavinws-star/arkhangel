'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const {Coordinator}=require('./coordinator.cjs');
const {runFixture}=require('./native-bridge.cjs');
const helper=process.env.ARK_OWNED_FIXTURE,approvedHash=process.env.ARK_OWNED_FIXTURE_SHA;
function setup(t){const c=new Coordinator(':memory:',{maxActive:1});t.after(()=>c.close());c.enqueue({id:'job',kind:'native-fixture',resources:['native:fixture']});c.enqueue({id:'next',kind:'native-fixture',resources:['native:fixture']});return {c,job:c.claim()}}
test('native normal completion releases resource after proof',async t=>{
 const {c,job}=setup(t);const r=await runFixture({coordinator:c,job,helper,approvedHash});
 assert.equal(r.outcome,'normal');assert.equal(c.get('job').state,'succeeded');assert.equal(c.claim().id,'next');
});
test('native deadline confirms tree exit before resource release',async t=>{
 const {c,job}=setup(t);const r=await runFixture({coordinator:c,job,helper,approvedHash,mode:'tree',deadlineMs:1000});
 assert.equal(r.outcome,'deadline');assert.equal(c.get('job').state,'failed');assert.equal(c.claim().id,'next');
});
test('native cancellation confirms exit before release',async t=>{
 const {c,job}=setup(t);const r=await runFixture({coordinator:c,job,helper,approvedHash,mode:'tree',deadlineMs:5000,cancelAfterMs:350});
 assert.equal(r.outcome,'cancelled');assert.equal(c.get('job').state,'cancelled');assert.equal(c.claim().id,'next');
});
test('bad pin denies execution and leaves resource held',t=>{
 const {c,job}=setup(t);assert.throws(()=>runFixture({coordinator:c,job,helper,approvedHash:'0'.repeat(64)}),/unapproved helper/);
 assert.equal(c.get('job').state,'running');assert.equal(c.claim(),null);
});
