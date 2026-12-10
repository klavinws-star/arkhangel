'use strict';
// Owner-only bounded read-only plans in the existing Coordinator database.
// Task receipts remain authoritative. No model loop, extra daemon or grants.
const {createHash}=require('node:crypto');
const sha=x=>createHash('sha256').update(x).digest('hex');
const hex32=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const key=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,23}$/.test(x);
const terminal=new Set(['succeeded','failed','cancelled']);
class WorkPlans{
 constructor(c,resourcesFor,{enabled=false,needsReview=()=>false,now=Date.now}={}){
  this.c=c;this.resourcesFor=resourcesFor;this.enabled=enabled;this.needsReview=needsReview;this.now=now;
  c.db.exec(`CREATE TABLE IF NOT EXISTS work_plans(id TEXT PRIMARY KEY, digest TEXT NOT NULL, goal TEXT NOT NULL, created INTEGER NOT NULL, deadline INTEGER NOT NULL, stopped INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS work_plan_steps(plan_id TEXT NOT NULL, step TEXT NOT NULL, task_id TEXT NOT NULL UNIQUE, depends TEXT NOT NULL, PRIMARY KEY(plan_id,step));
  CREATE TABLE IF NOT EXISTS work_plan_approvals(plan_id TEXT PRIMARY KEY,digest TEXT NOT NULL,approved_at INTEGER NOT NULL);`);
 }
 prepare(p){
  if(!this.enabled)throw Error('owner plans disabled');
  if(!p||Object.keys(p).sort().join()!=='budgetMs,goal,id,steps'||!hex32(p.id)||typeof p.goal!=='string'||!p.goal.trim()||p.goal.length>240||!Number.isSafeInteger(p.budgetMs)||p.budgetMs<10000||p.budgetMs>120000||!Array.isArray(p.steps)||p.steps.length<1||p.steps.length>6)throw Error('invalid plan');
  const seen=new Set(),items=[],steps=[];
  for(const s of p.steps){
   if(!s||Object.keys(s).sort().join()!=='after,kind,step'||!key(s.step)||seen.has(s.step)||!['file-inventory','app-review'].includes(s.kind)||!Array.isArray(s.after)||new Set(s.after).size!==s.after.length||s.after.some(d=>!seen.has(d)))throw Error('invalid dependency or task kind');
   const resources=this.resourcesFor(s.kind);if(!resources)throw Error('task kind not configured');
   const taskId=sha(JSON.stringify(['owner-plan-v1',p.id,s.step]));
   items.push({id:taskId,kind:s.kind,resources});steps.push({step:s.step,kind:s.kind,taskId,after:[...s.after]});seen.add(s.step);
  }
  const digest=sha(JSON.stringify([p.goal,p.budgetMs,steps]));
  return {items,steps,digest,plan:{id:p.id,goal:p.goal,budgetMs:p.budgetMs,steps:steps.map(s=>({step:s.step,kind:s.kind,after:s.after}))}};
 }
 has(id){return !!this.c.db.prepare('SELECT id FROM work_plans WHERE id=?').get(id)}
 create(p,approvalDigest){
  const prepared=this.prepare(p),{items,steps,digest}=prepared;
  if(approvalDigest!==undefined&&(typeof approvalDigest!=='string'||approvalDigest!==sha(JSON.stringify(['plan-proposal-v1',prepared.plan,items]))))throw Error('owner approval binding mismatch');
  const old=this.c.db.prepare('SELECT digest FROM work_plans WHERE id=?').get(p.id);
  if(old){if(approvalDigest!==undefined||old.digest!==digest)throw Error('plan identity conflict');return this.view(p.id)}
  const created=this.now();
  this.c.enqueueBatch(items,()=>{
   if(this.c.db.prepare('SELECT count(*) n FROM work_plans').get().n>=20||this.c.db.prepare('SELECT count(*) n FROM tasks').get().n>200)throw Error('plan capacity');
   this.c.db.prepare('INSERT INTO work_plans VALUES(?,?,?,?,?,0)').run(p.id,digest,p.goal,created,created+p.budgetMs);
   const insert=this.c.db.prepare('INSERT INTO work_plan_steps VALUES(?,?,?,?)');
   for(const s of steps)insert.run(p.id,s.step,s.taskId,JSON.stringify(s.after));
   if(approvalDigest!==undefined)this.c.db.prepare('INSERT INTO work_plan_approvals VALUES(?,?,?)').run(p.id,approvalDigest,created);
  });
  return this.view(p.id);
 }
 rows(id){return this.c.db.prepare('SELECT * FROM work_plan_steps WHERE plan_id=? ORDER BY rowid').all(id).map(s=>({step:s.step,taskId:s.task_id,after:JSON.parse(s.depends),task:this.c.get(s.task_id)}))}
 passed(s){
  if(s?.task?.state!=='succeeded')return false;
  const r=this.c.receipt(s.taskId);
  if(!r||r.taskId!==s.taskId||r.executionStopped!==true||r.outcome!=='normal')return false;
  if(s.task.kind==='file-inventory')return r.effect==='read-only-inventory'&&typeof r.rootPin==='string'&&/^[a-f0-9]{64}$/.test(r.rootPin)&&Array.isArray(r.files)&&r.files.length>0;
  if(s.task.kind==='app-review')return r.effect==='app-review-observed'&&Array.isArray(r.checks)&&r.checks.length===require('./app-review-runner.cjs').CHECKS.length&&r.checks.every((x,i)=>x.id===require('./app-review-runner.cjs').CHECKS[i]&&x.pass===true);
  return false;
 }
 blocked(rows){return rows.some(s=>!s.task||s.task.state==='uncertain'||this.needsReview(s.task)||(s.task.state==='succeeded'&&!this.passed(s)))}
 eligible(t){
  const s=this.c.db.prepare('SELECT plan_id FROM work_plan_steps WHERE task_id=?').get(t.id);if(!s)return true;
  const p=this.c.db.prepare('SELECT * FROM work_plans WHERE id=?').get(s.plan_id);
  if(!this.enabled||!p||p.stopped||this.now()>=p.deadline)return false;
  const rows=this.rows(p.id);if(this.blocked(rows))return false;
  const step=rows.find(x=>x.taskId===t.id);
  return !!step&&step.after.every(d=>this.passed(rows.find(x=>x.step===d)));
 }
 view(id){
  const p=this.c.db.prepare('SELECT * FROM work_plans WHERE id=?').get(id);if(!p)throw Error('plan missing');
  const rows=this.rows(id),review=this.blocked(rows),states=rows.map(s=>s.task?.state);
  const state=review?'requires_review':states.every(s=>s==='succeeded')?'succeeded':states.every(s=>terminal.has(s))?(p.stopped?'cancelled':states.includes('failed')?'failed':'incomplete'):p.stopped?'stopping':this.now()>=p.deadline?'budget_exhausted':states.some(s=>s==='running'||s==='cancel_requested')?'running':'queued';
  const approval=this.c.db.prepare('SELECT digest,approved_at FROM work_plan_approvals WHERE plan_id=?').get(id);
  return {id:p.id,goal:p.goal,state,created:p.created,deadline:p.deadline,stopRequested:!!p.stopped,...(approval?{approval:{source:'scoped-owner-confirmed-v1',digest:approval.digest,approvedAt:approval.approved_at}}:{}),steps:rows.map(s=>({step:s.step,taskId:s.taskId,kind:s.task?.kind,state:s.task?.state??'missing',after:s.after,receipt:this.c.receipt(s.taskId)}))};
 }
 list(){return this.c.db.prepare('SELECT id FROM work_plans ORDER BY created,rowid').all().map(p=>this.view(p.id))}
 stop(id){
  if(!this.enabled||!hex32(id)||!this.c.db.prepare('SELECT id FROM work_plans WHERE id=?').get(id))throw Error('plan unavailable');
  this.c.tx(()=>this.c.db.prepare('UPDATE work_plans SET stopped=1 WHERE id=?').run(id));
 }
 // The owner accepts stop-on-budget/failure at submission. Uncertain active
 // outcomes retain locks; never reconcile or claim stopped on a timer alone.
 sweep(cancel){
  if(!this.enabled)return;
  for(const p of this.c.db.prepare('SELECT * FROM work_plans').all()){
   const rows=this.rows(p.id),halt=p.stopped||this.now()>=p.deadline;
   for(const s of rows){
    if(!s.task||this.needsReview(s.task))continue;
    const failed=s.after.some(d=>['failed','cancelled'].includes(rows.find(x=>x.step===d)?.task?.state));
    if((halt||failed)&&s.task.state==='queued')cancel(s.task.id);
    else if(halt&&s.task.state==='running')cancel(s.task.id);
   }
  }
 }
}
module.exports={WorkPlans};
