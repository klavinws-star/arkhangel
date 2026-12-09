'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const {Coordinator}=require('./coordinator.cjs');
const {dispatchFor,settleReceipt}=require('./dispatch-contract.cjs');
function setup(t,backend='native-fixture'){
 const c=new Coordinator(':memory:');t.after(()=>c.close());c.enqueue({id:'job',kind:'fixture',resources:['fixture:x']});c.enqueue({id:'next',kind:'fixture',resources:['fixture:x']});const job=c.claim(),d=dispatchFor(job,backend);return {c,job,d}
}
test('missing, stale and incomplete receipts retain lock',t=>{
 const {c,job,d}=setup(t);const good={...d,executionStopped:true,effect:'synthetic-no-external-effect',outcome:'normal',interrupted:false,rootCode:0};
 for(const r of [null,{...good,dispatchId:'stale'},{...good,taskId:'next'},{...good,executionStopped:false},{...good,effect:'external-write-unverified'}]){
  A.throws(()=>settleReceipt(c,job,d,r));A.equal(c.get(job.id).state,'running');A.equal(c.claim(),null);
 }
 A.equal(settleReceipt(c,job,d,good).state,'succeeded');A.throws(()=>settleReceipt(c,job,d,good),/stale/);A.equal(c.claim().id,'next');
});
test('Paint requires independent effect evidence as well as closed browser',t=>{
 const {c,job,d}=setup(t,'paint-fixture');
 const r={...d,executionStopped:true,effect:'verified-fixture-pixels',outcome:'normal',skillHash:require('./fixture-profile.cjs').hash,inside:[255,0,0,255],outside:[255,255,255,255]};
 A.throws(()=>settleReceipt(c,job,d,{...r,outside:[0,0,0,255]}),/unverified/);
 A.equal(c.claim(),null);A.equal(settleReceipt(c,job,d,r).state,'succeeded');
});

test('receipt and terminal transition are atomic and durable',t=>{
 const {c,job,d}=setup(t);const good={...d,executionStopped:true,effect:'synthetic-no-external-effect',outcome:'normal',interrupted:false,rootCode:0};
 c.db.exec("CREATE TRIGGER reject_terminal BEFORE INSERT ON events WHEN NEW.state='succeeded' BEGIN SELECT RAISE(ABORT,'injected settlement failure'); END");
 A.throws(()=>settleReceipt(c,job,d,good),/injected settlement failure/);A.equal(c.receipt(job.id),null);A.equal(c.claim(),null);
 c.db.exec('DROP TRIGGER reject_terminal');settleReceipt(c,job,d,good);A.deepEqual(c.receipt(job.id),good);A.equal(c.claim().id,'next');
});
