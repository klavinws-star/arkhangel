'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {acquireOwner}=require('./owner-lease.cjs');
function dir(t){const d=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-lease-')));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d}
test('exclusive owner, case alias and release',t=>{
 const db=path.join(dir(t),'state.db'),release=acquireOwner(db);
 try{A.throws(()=>acquireOwner(db),/lease unavailable/);if(process.platform==='win32')A.throws(()=>acquireOwner(path.join(path.dirname(db),'STATE.db')),/lease unavailable/)}
 finally{release()}
 acquireOwner(db)();
});
test('reject hardlink and legacy marker',t=>{
 const d=dir(t),db=path.join(d,'state.db');fs.writeFileSync(db,'fixture');
 fs.linkSync(db,path.join(d,'alias.db'));A.throws(()=>acquireOwner(db),/unsafe QA file/);
 fs.unlinkSync(path.join(d,'alias.db'));fs.writeFileSync(db+'.owner','legacy');A.throws(()=>acquireOwner(db),/legacy owner/);
});
test('reject junction parent and linked sidecar',t=>{
 const d=dir(t),real=path.join(d,'real'),alias=path.join(d,'alias');fs.mkdirSync(real);
 fs.symlinkSync(real,alias,process.platform==='win32'?'junction':'dir');
 A.throws(()=>acquireOwner(path.join(alias,'state.db')),/canonical QA directory/);
 const db=path.join(real,'state.db'),side=db+'-wal';fs.writeFileSync(side,'fixture');fs.linkSync(side,path.join(real,'copy'));
 A.throws(()=>acquireOwner(db),/unsafe QA file/);
});
