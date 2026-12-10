'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const {Coordinator}=require('./coordinator.cjs'),{createClientLease}=require('./client-lease.cjs'),{runFixture}=require('./native-bridge.cjs');
const binding=Object.freeze({root:'fixture',rootPin:'a'.repeat(64),grantHash:'b'.repeat(64)});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function setup(t){
 const c=new Coordinator(':memory:',{maxActive:2}),aborts=new Map();let calls=0;
 t.after(()=>c.close());
 const lease=createClientLease({enabled:true,binding,submit:(kind,id)=>{
  const old=c.get(id),row=c.enqueue({id,kind,resources:['fixture:readonly']});
  return {code:old?200:201,data:{id:row.id}};
 },cancel:id=>{
  calls++;const row=c.get(id);if(row.state==='queued'){c.cancel(id);return true}
  if(!aborts.has(id))return false;
  c.cancel(id);aborts.get(id).abort();return true
 },view:all=>all?c.db.prepare('SELECT * FROM tasks').all().map(row=>({...row,needsReview:['running','cancel_requested','uncertain'].includes(row.state)&&!aborts.has(row.id)})):{}});
 let next=0;
 const enqueue=()=>lease.call({action:'inventory',requestId:(++next).toString(16).padStart(32,'0')}).data.id;
 const cancel=id=>lease.call({action:'cancel',id});
 function expect(id,state,outcome,requested=false){A.deepEqual(cancel(id),{code:200,data:{id,state,outcome,cancellationRequested:requested}})}
 return {c,lease,aborts,enqueue,cancel,expect,calls:()=>calls}
}
test('real SQLite lifecycle: queued, succeeded, failed, uncertain and foreign task states',t=>{
 const {c,enqueue,cancel,expect,calls,aborts}=setup(t);
 const queued=enqueue();expect(queued,'cancelled','requested',true);expect(queued,'cancelled','already_cancelled');A.equal(c.history(queued).length,2);
 for(const state of ['succeeded','failed']){
  const id=enqueue(),job=c.claim();A.equal(job.id,id);c.finish(id,job.token,state,'test fixture definitive outcome');
  const history=c.history(id);expect(id,state,'already_finished');A.deepEqual(c.history(id),history);
 }
 const id=enqueue(),job=c.claim();A.equal(job.id,id);
 // Lost executor proof: keep the claim and lock.
 expect(id,'running','requires_review');
 c.markUncertain(id,job.token,'fixture unresolved outcome');expect(id,'uncertain','requires_review');
 const waiting=enqueue();A.equal(c.claim(),null);A.equal(c.get(waiting).state,'queued');
 c.enqueue({id:'other-owner',kind:'private',resources:['fixture:other']});
 A.deepEqual(cancel('other-owner'),cancel('missing'));A.equal(cancel('other-owner').code,409);A.equal(c.get('other-owner').state,'queued');
 A.equal(calls(),1);A.equal(aborts.size,0);
});
test('real native tree cancellation uses scope contract and waits for stop proof',async t=>{
 const {c,enqueue,expect,calls,aborts}=setup(t);
 const id=enqueue(),job=c.claim(),controller=new AbortController();A.equal(job.id,id);aborts.set(id,controller);
 const finished=runFixture({coordinator:c,job,helper:process.env.ARK_OWNED_FIXTURE,approvedHash:process.env.ARK_OWNED_FIXTURE_SHA,mode:'tree',deadlineMs:5000,signal:controller.signal});
 try{
  await delay(350);A.equal(c.get(id).state,'running');
  const next=enqueue();A.equal(c.claim(),null);
  expect(id,'cancel_requested','requested',true);expect(id,'cancel_requested','already_requested');
  A.equal(c.claim(),null);
  const proof=await finished;A.equal(proof.treeEmpty,true);A.equal(proof.outcome,'cancelled');A.equal(c.receipt(id).executionStopped,true);
  aborts.delete(id);expect(id,'cancelled','already_cancelled');
  A.equal(c.claim().id,next);A.equal(calls(),1);
 }finally{controller.abort();await finished.catch(()=>{})}
});
