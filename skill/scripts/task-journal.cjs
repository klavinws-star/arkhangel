'use strict';
const {DatabaseSync}=require('node:sqlite');const {createHash}=require('node:crypto');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
class Journal {
 constructor(file){this.db=new DatabaseSync(file);this.db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=2000; CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, target INTEGER NOT NULL, baseline INTEGER NOT NULL, status TEXT NOT NULL, dispatch TEXT UNIQUE, evidence TEXT); CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY, task TEXT NOT NULL, state TEXT NOT NULL, data TEXT NOT NULL)");}
 tx(fn){this.db.exec('BEGIN IMMEDIATE');try{let r=fn();this.db.exec('COMMIT');return r}catch(e){this.db.exec('ROLLBACK');throw e}}
 get(id){return this.db.prepare('SELECT * FROM tasks WHERE id=?').get(id)}
 event(id,state,data){this.db.prepare('INSERT INTO events(task,state,data) VALUES(?,?,?)').run(id,state,JSON.stringify(data))}
 submit(id,target,baseline){if(!/^[a-zA-Z0-9_-]{1,64}$/.test(id)||!Number.isSafeInteger(target)||target<1||target>64||!Number.isSafeInteger(baseline)||baseline<0)throw Error('invalid task');
  return this.tx(()=>{let old=this.get(id),fp=hash({id,target,baseline});if(old){if(old.fingerprint!==fp)throw Error('ID conflict');return old}this.db.prepare("INSERT INTO tasks VALUES(?,?,?,?,'queued',NULL,NULL)").run(id,fp,target,baseline);this.event(id,'queued',{});return this.get(id)})}
 claim(id){return this.tx(()=>{const t=this.get(id);if(!t||t.status!=='queued')throw Error('not claimable');const dispatch=hash({id,fp:t.fingerprint});this.db.prepare("UPDATE tasks SET status='running',dispatch=? WHERE id=?").run(dispatch,id);this.event(id,'dispatched',{dispatch});return this.get(id)})}
 // Called only by exclusive fixture owner, after proving old worker stopped.
 recoverStopped(id,dispatch,proof){if(!proof||proof.workerStopped!==true||proof.dispatch!==dispatch||!Number.isInteger(proof.exitCode))throw Error('exact stop evidence required');return this.tx(()=>{const t=this.get(id);if(!t||t.status!=='running'||t.dispatch!==dispatch)throw Error('not recoverable');this.db.prepare("UPDATE tasks SET status='unknown' WHERE id=?").run(id);this.event(id,'unknown',{reason:'owner proved old worker stopped',proof});return 1})}
 reconcile(id,dispatch,observe){const proof=observe();if(!proof||proof.dispatch!==dispatch||proof.workerStopped!==true||!Number.isSafeInteger(proof.items)||proof.items<0||typeof proof.source!=='string'||!proof.source.length)throw Error('observation missing');
  return this.tx(()=>{const t=this.get(id);if(!t||t.dispatch!==dispatch||!['running','unknown'].includes(t.status))throw Error('not reconcilable');const delta=proof.items-t.baseline;if(delta<0)throw Error('inconsistent observation');const status=delta>=t.target?'completed':delta>0?'partial':'blocked';this.db.prepare('UPDATE tasks SET status=?,evidence=? WHERE id=?').run(status,JSON.stringify(proof),id);this.event(id,status,{delta,proof});return this.get(id)})}
 close(){this.db.close()}
}
module.exports={Journal};
