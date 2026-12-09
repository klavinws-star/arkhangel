'use strict';
// Separate SQLite rollback-journal writer transaction: OS file locks are
// released on process death. Never delete or replace the lease database.
const fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
function validateFile(p){
 try{const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1)throw Error('unsafe QA file');if(fs.realpathSync.native(p).toLowerCase()!==path.resolve(p).toLowerCase())throw Error('noncanonical QA file')}
 catch(e){if(e.code!=='ENOENT')throw e}
}
function acquireOwner(db){
 if(!path.isAbsolute(db)||!/^[-a-zA-Z0-9_]+\.db$/.test(path.basename(db)))throw Error('absolute dedicated QA database required');
 const parent=path.dirname(db);
 if(fs.realpathSync.native(parent).toLowerCase()!==path.resolve(parent).toLowerCase())throw Error('canonical QA directory required');
 const leasePath=db+'.lease.db';
 for(const p of [db,leasePath])for(const suffix of ['','-wal','-shm','-journal'])validateFile(p+suffix);
 if(fs.existsSync(db+'.owner'))throw Error('legacy owner marker requires explicit review');
 const lease=new DatabaseSync(leasePath);
 try{
  lease.exec('PRAGMA busy_timeout=0; PRAGMA journal_mode=DELETE; BEGIN IMMEDIATE;');
 }catch(e){lease.close();throw Error('QA owner lease unavailable',{cause:e})}
 let closed=false;
 return ()=>{if(closed)return;closed=true;try{lease.exec('ROLLBACK')}finally{lease.close()}};
}
module.exports={acquireOwner};
