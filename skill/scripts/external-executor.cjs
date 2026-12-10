'use strict';
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite'),{randomUUID,createHash}=require('node:crypto'),{TaskExecutor}=require('./task-executor.cjs');
const ownerModule=process.env.MCLAB_OWNER_LEASE||'D:/ArkhangelDevelopment/EngineeringLab/public-worktree/research/task-coordinator/owner-lease.cjs';
const {acquireOwner}=require(ownerModule);const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
class ExternalExecutor{
 constructor(dir){this.file=path.join(dir,'jobs.db');this.worldFile=path.join(dir,'world.db');this.j=new DatabaseSync(this.file);this.w=new DatabaseSync(this.worldFile);for(const d of [this.j,this.w])d.exec('PRAGMA busy_timeout=2000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
 this.j.exec("CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,fp TEXT,plan TEXT,status TEXT,dispatch TEXT UNIQUE,pid INTEGER,cancel INTEGER DEFAULT 0,baseline INTEGER,rev INTEGER,receipt TEXT);");
 this.w.exec("CREATE TABLE IF NOT EXISTS world(id INTEGER PRIMARY KEY,items INTEGER,rev INTEGER); INSERT OR IGNORE INTO world VALUES(1,0,0); CREATE TABLE IF NOT EXISTS effects(dispatch TEXT PRIMARY KEY,delta INTEGER,rev INTEGER);");}
 tx(d,fn){d.exec('BEGIN IMMEDIATE');try{let r=fn();d.exec('COMMIT');return r}catch(e){d.exec('ROLLBACK');throw e}}
 get(id){return this.j.prepare('SELECT * FROM jobs WHERE id=?').get(id)}
 observe(dispatch){const d=new DatabaseSync(this.worldFile,{readOnly:true});try{return this.txRead(d,()=>({dispatch,...d.prepare('SELECT items,rev FROM world WHERE id=1').get(),effect:d.prepare('SELECT delta,rev FROM effects WHERE dispatch=?').get(dispatch)||null}))}finally{d.close()}}
 txRead(d,fn){d.exec('BEGIN');try{return fn()}finally{d.exec('ROLLBACK')}}
 submit(plan){if(!plan||typeof plan.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(plan.id)||!Number.isInteger(plan.target)||plan.target<1||plan.target>64||!Array.isArray(plan.steps)||plan.steps.length<1||plan.steps.length>12||plan.steps.some(s=>!Number.isInteger(s)||s<1||s>16))throw Error('invalid plan');let p={id:plan.id,target:plan.target,steps:plan.steps.slice()},fp=hash(p);return this.tx(this.j,()=>{let t=this.get(p.id);if(t){if(t.fp!==fp)throw Error('conflicting id');return t}this.j.prepare("INSERT INTO jobs(id,fp,plan,status) VALUES(?,?,?,'queued')").run(p.id,fp,JSON.stringify(p));return this.get(p.id)})}
 acquire(){return acquireOwner(this.file)}
 claim(id){return this.tx(this.j,()=>{const t=this.get(id);if(!t||t.status!=='queued'||this.j.prepare("SELECT id FROM jobs WHERE status IN ('running','unknown')").get())throw Error('busy or unresolved');const w=this.observe('none');this.j.prepare("UPDATE jobs SET status='running',dispatch=?,pid=?,baseline=?,rev=? WHERE id=?").run(randomUUID(),process.pid,w.items,w.rev,id);return this.get(id)})}
 cancel(id){return this.tx(this.j,()=>{const t=this.get(id);if(!t||!['queued','running'].includes(t.status))throw Error('not cancellable');this.j.prepare("UPDATE jobs SET cancel=1,status=? WHERE id=?").run(t.status==='queued'?'cancelled':'running',id);return this.get(id)})}
 async prepare(t){const e=new TaskExecutor();return e.start(JSON.parse(t.plan),async({units})=>({actual:units}));}
 effect(t,delta){return this.tx(this.j,()=>{const q=this.get(t.id);if(!q||q.dispatch!==t.dispatch||q.pid!==process.pid||q.status!=='running')throw Error('wrong owner');if(q.cancel)return false;this.tx(this.w,()=>{const w=this.w.prepare('SELECT items,rev FROM world WHERE id=1').get();if(w.rev!==q.rev||w.items!==q.baseline)throw Error('world changed');this.w.prepare('INSERT INTO effects VALUES(?,?,?)').run(t.dispatch,delta,w.rev+1);this.w.prepare('UPDATE world SET items=items+?,rev=rev+1 WHERE id=1').run(delta)});return true})}
 // Caller must hold lease; recovery additionally requires witnessed child process exit.
 resolve(t,obs,exitProof){return this.tx(this.j,()=>{const q=this.get(t.id);if(!q||q.dispatch!==t.dispatch||!['running','unknown'].includes(q.status))throw Error('stale task');if(exitProof){if(exitProof.pid!==q.pid||exitProof.dispatch!==q.dispatch||!Number.isInteger(exitProof.code))throw Error('wrong exit proof')}else if(q.pid!==process.pid)throw Error('wrong worker');
 const fresh=this.observe(q.dispatch);if(hash(obs)!==hash(fresh))throw Error('stale observation');let status;
 if(fresh.effect&&fresh.rev===q.rev+1&&fresh.effect.rev===fresh.rev&&fresh.items-q.baseline===fresh.effect.delta){let delta=fresh.effect.delta;status=delta>=JSON.parse(q.plan).target?'completed':q.cancel?'cancelled_partial':delta?'partial':'blocked'}
 else if(!fresh.effect&&fresh.rev===q.rev&&fresh.items===q.baseline){status=q.cancel?'cancelled':exitProof?'aborted_no_effect':'unknown'}
 else status='unknown';
 this.j.prepare('UPDATE jobs SET status=?,receipt=? WHERE id=?').run(status,JSON.stringify({observation:fresh,exitProof:exitProof||null,cancelRequested:!!q.cancel}),q.id);return this.get(q.id)})}
 close(){this.j.close();this.w.close()}
}
module.exports={ExternalExecutor,ownerModule};
