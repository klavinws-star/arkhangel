'use strict';
// This is owner review of a fixed synthetic QA package, never model learning
// or a production approval. Evidence is derived from the durable task ledger.
const {createHash}=require('node:crypto');
const {LearningRegistry}=require('./learning-registry.cjs');
const profile=require('./fixture-profile.cjs');
class OwnerLearning{
 constructor(db,coordinator){
  this.c=coordinator;this.r=new LearningRegistry(db);
  try{
   const old=this.r.db.prepare('SELECT hash FROM candidates WHERE id=? AND version=?').get(profile.id,profile.version);
   if(!old)this.r.propose(profile.id,profile.version,profile.hash);
   else if(old.hash!==profile.hash)throw Error('fixture version conflict');
  }catch(e){this.r.close();throw e}
 }
 evidence(taskId){
  const t=this.c.get(taskId),r=this.c.receipt(taskId);
  if(t?.kind!=='paint-fixture'||t.state!=='succeeded'||r?.taskId!==taskId||r.backend!=='paint-fixture'||r.skillHash!==profile.hash||r.executionStopped!==true||r.outcome!=='normal'||r.effect!=='verified-fixture-pixels')throw Error('matching successful fixture required');
  return createHash('sha256').update(JSON.stringify(r)).digest('hex');
 }
 view(){
  const candidate=this.r.db.prepare('SELECT id,version,hash,review,evidence FROM candidates WHERE id=? AND hash=?').get(profile.id,profile.hash);
  return {scope:'synthetic QA only',candidate,current:this.r.current(profile.id),history:this.r.db.prepare('SELECT seq,hash,generation,reason FROM promotions WHERE id=? ORDER BY seq DESC').all(profile.id)};
 }
 review(taskId,decision){if(typeof taskId!=='string')throw Error('task id required');this.r.review(profile.id,profile.hash,decision,this.evidence(taskId));return this.view()}
 activate(expectedGeneration){this.r.activate(profile.id,profile.hash,expectedGeneration,'explicit owner QA activation');return this.view()}
 close(){this.r.close()}
}
module.exports={OwnerLearning};
