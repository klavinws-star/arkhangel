'use strict';
// A single manager-lifetime proposal scope. No execution before owner consent.
// Only the existing durable WorkPlans engine creates actual task records.
const {randomBytes,createHash}=require('node:crypto');
const sha=x=>createHash('sha256').update(x).digest('hex');
const hex32=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
class PlanIntake{
 constructor(plans,{enabled=false,now=Date.now}={}){
  this.plans=plans;this.enabled=enabled;this.now=now;
  this.scope=randomBytes(32).toString('hex');this.pending=new Map();this.revoked=false;
 }
 fingerprint(p){const v=this.plans.prepare(p);return {plan:v.plan,digest:sha(JSON.stringify(['plan-proposal-v1',v.plan,v.items])),resources:v.items.map(i=>({kind:i.kind,resources:i.resources}))}}
 expire(r){if(r.status==='pending'&&this.now()>=r.expires)r.status='expired'}
 view(r){this.expire(r);return {id:r.plan.id,digest:r.digest,plan:structuredClone(r.plan),resources:structuredClone(r.resources),status:r.status,expires:r.expires,result:r.status==='approved'?this.plans.view(r.plan.id):null}}
 list(){return [...this.pending.values()].map(r=>this.view(r))}
 propose(b){
  if(!this.enabled||this.revoked)throw Error('plan proposals unavailable');
  if(!b||Object.keys(b).sort().join()!=='action,budgetMs,goal,requestId,steps'||b.action!=='plan_propose'||!hex32(b.requestId))throw Error('invalid plan proposal');
  const id=sha(JSON.stringify(['scoped-plan-v1',this.scope,b.requestId])).slice(0,32);
  const v=this.fingerprint({id,goal:b.goal,budgetMs:b.budgetMs,steps:b.steps});
  const old=this.pending.get(id);
  if(old){if(old.digest!==v.digest)throw Error('proposal identity conflict');return this.view(old)}
  if(this.pending.size>=8||this.plans.has(id))throw Error('proposal capacity or identity conflict');
  const r={...v,status:'pending',expires:this.now()+600000};
  this.pending.set(id,r);return this.view(r);
 }
 decide(b){
  if(!this.enabled||this.revoked||!b||Object.keys(b).sort().join()!=='decision,digest,id'||!hex32(b.id)||!['approve','reject'].includes(b.decision))throw Error('invalid owner decision');
  const r=this.pending.get(b.id);
  if(!r||r.digest!==b.digest)throw Error('proposal missing or changed');
  this.expire(r);
  if(r.status!=='pending')throw Error('proposal no longer pending');
  if(b.decision==='reject'){r.status='rejected';return this.view(r)}
  if(this.fingerprint(r.plan).digest!==r.digest||this.plans.has(b.id))throw Error('proposal binding changed');
  this.plans.create(r.plan,r.digest);
  r.status='approved';return this.view(r);
 }
 revoke(){
  this.revoked=true;
  for(const r of this.pending.values()){
   if(r.status==='pending'){r.status='revoked';continue}
   if(r.status!=='approved')continue;
   const v=this.plans.view(r.plan.id);
   if(v.steps.some(s=>['queued','running','cancel_requested'].includes(s.state)))this.plans.stop(r.plan.id);
  }
 }
}
module.exports={PlanIntake};
