'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const {normalizeResource,conflicts}=require('./resource-keys.cjs');
const ACTIVE="'running','cancel_requested','uncertain'";
const valid=s=>typeof s==='string' && /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/.test(s);
class Coordinator {
  constructor(file,{maxActive=2}={}){
    if(!Number.isInteger(maxActive)||maxActive<1||maxActive>8)throw Error('invalid budget');
    this.db=new DatabaseSync(file);
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
      CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY CHECK(id=1),cap INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,kind TEXT NOT NULL,resources TEXT NOT NULL,
        state TEXT NOT NULL, token TEXT, result TEXT, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS locks(resource TEXT PRIMARY KEY,task TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT,task TEXT NOT NULL,
        state TEXT NOT NULL, note TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS receipts(dispatch_id TEXT PRIMARY KEY,task TEXT NOT NULL UNIQUE,payload TEXT NOT NULL);`);
    this.db.prepare('INSERT OR IGNORE INTO config VALUES(1,?)').run(maxActive);
    if(this.db.prepare('SELECT cap FROM config WHERE id=1').get().cap!==maxActive){
      this.db.close();throw Error('budget mismatch');
    }
    this.cap=maxActive;
  }
  tx(fn){this.db.exec('BEGIN IMMEDIATE');try{let v=fn();this.db.exec('COMMIT');return v}
    catch(e){this.db.exec('ROLLBACK');throw e}}
  event(id,state,note=''){this.db.prepare('INSERT INTO events(task,state,note,at) VALUES(?,?,?,?)').run(id,state,note,Date.now())}
  get(id){const t=this.db.prepare('SELECT * FROM tasks WHERE id=?').get(id);return t?{...t,resources:JSON.parse(t.resources)}:null}
  #prepareTask({id=randomUUID(),kind,resources}){
    if(!valid(id)||!valid(kind)||!Array.isArray(resources)||!resources.length||resources.length>16||resources.some(r=>!valid(r)))throw Error('invalid request');
    return {id,kind,keys:[...new Set(resources.map(normalizeResource))].sort()};
  }
  enqueue(item){
    const {id,kind,keys}=this.#prepareTask(item);
    return this.tx(()=>{let old=this.get(id);if(old){
      if(old.kind!==kind||JSON.stringify(old.resources)!==JSON.stringify(keys))throw Error('id conflict');
      return old;
    }
    this.db.prepare("INSERT INTO tasks VALUES(?,?,?,'queued',NULL,NULL,?)").run(id,kind,JSON.stringify(keys),Date.now());
    this.event(id,'queued');return this.get(id)});
  }
  // Trusted owner plan registration and all task inserts share one transaction.
  enqueueBatch(items,register){
    if(!Array.isArray(items)||items.length<1||items.length>6||typeof register!=='function')throw Error('invalid batch');
    const tasks=items.map(x=>this.#prepareTask(x));
    if(new Set(tasks.map(x=>x.id)).size!==tasks.length)throw Error('duplicate task');
    return this.tx(()=>{
      for(const {id,kind,keys} of tasks){
        if(this.get(id))throw Error('batch task exists');
        this.db.prepare("INSERT INTO tasks VALUES(?,?,?,'queued',NULL,NULL,?)").run(id,kind,JSON.stringify(keys),Date.now());
        this.event(id,'queued');
      }
      register();
      return tasks.map(x=>this.get(x.id));
    });
  }
  claim(admit=()=>true){return this.tx(()=>{
    const count=this.db.prepare(`SELECT count(*) n FROM tasks WHERE state IN (${ACTIVE})`).get().n;
    if(count>=this.cap)return null;
    const queued=this.db.prepare("SELECT id FROM tasks WHERE state='queued' ORDER BY created,rowid").all();
    for(const {id} of queued){
      const t=this.get(id);
      if(!admit(t))continue;
      const held=this.db.prepare('SELECT resource FROM locks').all();
      if(t.resources.some(r=>held.some(h=>conflicts(r,h.resource))))continue;
      for(const r of t.resources)this.db.prepare('INSERT INTO locks VALUES(?,?)').run(r,id);
      const token=randomUUID();
      this.db.prepare("UPDATE tasks SET state='running',token=? WHERE id=?").run(token,id);
      this.event(id,'running');return this.get(id);
    }
    return null;
  })}
  cancel(id){return this.tx(()=>{
    const t=this.get(id);if(!t)throw Error('not found');
    const next=t.state==='queued'?'cancelled':t.state==='running'?'cancel_requested':t.state;
    if(next!==t.state){this.db.prepare('UPDATE tasks SET state=? WHERE id=?').run(next,id);this.event(id,next)}
    return this.get(id);
  })}
  finish(id,token,state,note,receipt=null){
    if(!['succeeded','failed','cancelled'].includes(state)||typeof note!=='string'||!note||note.length>2048)throw Error('invalid outcome');
    return this.tx(()=>{
      const t=this.get(id);
      if(!t||!['running','cancel_requested'].includes(t.state)||t.token!==token)throw Error('stale claim');
      if(state==='cancelled'&&t.state!=='cancel_requested')throw Error('cancel not requested');
      if(receipt!==null){
        const body=JSON.stringify(receipt);
        if(!receipt||receipt.taskId!==id||!/^[a-f0-9]{64}$/.test(receipt.dispatchId)||body.length>2048)throw Error('invalid receipt');
        this.db.prepare('INSERT INTO receipts VALUES(?,?,?)').run(receipt.dispatchId,id,body);
      }
      return this.#terminal(id,state,note);
    });
  }
  // Trusted supervisor calls only after confirming the old worker is stopped.
  // Never run this automatically on startup: another connection may be alive.
  markUncertain(id,token,evidence){
    if(typeof evidence!=='string'||!evidence||evidence.length>2048)throw Error('evidence required');
    return this.tx(()=>{
      const t=this.get(id);
      if(!t||!['running','cancel_requested'].includes(t.state)||t.token!==token)throw Error('stale claim');
      this.db.prepare("UPDATE tasks SET state='uncertain',token=NULL,result=? WHERE id=?").run(evidence,id);
      this.event(id,'uncertain',evidence);return this.get(id);
    });
  }
  // Explicit reconciliation, after external outcome and worker-exit verification.
  reconcile(id,state,evidence){
    if(!['succeeded','failed','cancelled'].includes(state)||typeof evidence!=='string'||!evidence||evidence.length>2048)throw Error('evidence required');
    return this.tx(()=>{if(this.get(id)?.state!=='uncertain')throw Error('not uncertain');return this.#terminal(id,state,evidence)});
  }
  #terminal(id,state,note){
    this.db.prepare('UPDATE tasks SET state=?,token=NULL,result=? WHERE id=?').run(state,note,id);
    this.db.prepare('DELETE FROM locks WHERE task=?').run(id);this.event(id,state,note);return this.get(id);
  }
  receipt(id){const r=this.db.prepare("SELECT payload FROM receipts WHERE task=?").get(id);return r?JSON.parse(r.payload):null}
  history(id){return this.db.prepare('SELECT seq,state,note,at FROM events WHERE task=? ORDER BY seq').all(id)}
  close(){this.db.close()}
}
module.exports={Coordinator};
