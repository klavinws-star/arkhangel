'use strict';
const {DatabaseSync}=require('node:sqlite');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
class LearningRegistry{
 constructor(file){
  this.db=new DatabaseSync(file);this.db.exec(`PRAGMA busy_timeout=5000;PRAGMA journal_mode=WAL;PRAGMA synchronous=FULL;
  CREATE TABLE IF NOT EXISTS candidates(id TEXT NOT NULL,version TEXT NOT NULL,hash TEXT NOT NULL,review TEXT,evidence TEXT,PRIMARY KEY(id,version),UNIQUE(id,hash));
  CREATE TABLE IF NOT EXISTS active(id TEXT PRIMARY KEY,hash TEXT NOT NULL,generation INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS promotions(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL,hash TEXT NOT NULL,generation INTEGER NOT NULL,reason TEXT NOT NULL);`);
 }
 tx(fn){this.db.exec('BEGIN IMMEDIATE');try{const v=fn();this.db.exec('COMMIT');return v}catch(e){try{this.db.exec('ROLLBACK')}catch{}throw e}}
 propose(id,version,hash){
  if(typeof id!=='string'||!(/^[a-z][a-z0-9._-]{0,95}$/).test(id)||typeof version!=='string'||!(/^\d+\.\d+\.\d+$/).test(version)||!hex(hash))throw Error('invalid candidate');
  return this.tx(()=>{this.db.prepare('INSERT INTO candidates(id,version,hash) VALUES(?,?,?)').run(id,version,hash)});
 }
 // Only trusted reviewer may call this, never the proposing skill/model.
 review(id,hash,decision,evidence){
  if(!['approved','rejected'].includes(decision)||!hex(hash)||!hex(evidence))throw Error('invalid review');
  return this.tx(()=>{if(this.db.prepare('UPDATE candidates SET review=?,evidence=? WHERE id=? AND hash=? AND review IS NULL').run(decision,evidence,id,hash).changes!==1)throw Error('candidate missing or reviewed')});
 }
 current(id){return this.db.prepare('SELECT hash,generation FROM active WHERE id=?').get(id)||null}
 activate(id,hash,expectedGeneration,reason){
  if(!hex(hash)||!Number.isSafeInteger(expectedGeneration)||expectedGeneration<0||typeof reason!=='string'||!reason||reason.length>256)throw Error('invalid promotion');
  return this.tx(()=>{
   const candidate=this.db.prepare('SELECT review FROM candidates WHERE id=? AND hash=?').get(id,hash);
   if(candidate?.review!=='approved')throw Error('review required');
   const old=this.current(id);if((old?.generation||0)!==expectedGeneration)throw Error('stale generation');
   if(old?.hash===hash)throw Error('already active');
   const generation=expectedGeneration+1;
   this.db.prepare('INSERT INTO active VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET hash=excluded.hash,generation=excluded.generation').run(id,hash,generation);
   this.db.prepare('INSERT INTO promotions(id,hash,generation,reason) VALUES(?,?,?,?)').run(id,hash,generation,reason);
   return this.current(id);
  });
 }
 close(){this.db.close()}
}
module.exports={LearningRegistry};
