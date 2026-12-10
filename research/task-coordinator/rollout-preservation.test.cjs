'use strict';
// Rehearsal only. Never open the live DB for writing or stop a live service.
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {openManager}=require('./task-manager.cjs');
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('real owner history survives update and rollback on isolated backup copies; no grant adoption',async t=>{
 const backup=process.env.ARK_ROLLOUT_BACKUP,oldSource=process.env.ARK_ROLLOUT_OLD_SOURCE;
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_ROLLOUT_CONFIG,'utf8'));
 A(path.isAbsolute(backup)&&path.isAbsolute(oldSource));A.equal(sha(backup),process.env.ARK_ROLLOUT_BACKUP_SHA);
 const src=new DatabaseSync(backup,{readOnly:true});let prior;
 try{
  A.equal(src.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  prior=src.prepare('SELECT id,state FROM tasks ORDER BY id').all();
  A(prior.length>0&&prior.every(x=>['succeeded','failed','cancelled'].includes(x.state)));
  A.equal(src.prepare('SELECT count(*) n FROM locks').get().n,0);
 }finally{src.close()}
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-rollout-'))),next=path.join(dir,'next.db'),old=path.join(dir,'rollback.db');
 fs.copyFileSync(backup,next,fs.constants.COPYFILE_EXCL);fs.copyFileSync(backup,old,fs.constants.COPYFILE_EXCL);
 const options={helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,clientProvisioning:true};
 let m;t.after(async()=>{if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 async function api(url,body,token=m.session){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});return {code:r.status,data:await r.json()};
 }
 const read=async()=>{const r=await api('/api/tasks');A.equal(r.code,200);return r.data.tasks.sort((a,b)=>a.id.localeCompare(b.id))};
 // The old release must be able to open the unchanged backup, not a DB
 // containing new plan rows whose dependency semantics it cannot enforce.
 m=await require(path.join(oldSource,'task-manager.cjs')).openManager({...options,db:old});
 const previous=await read();A.deepEqual(previous.map(x=>({id:x.id,state:x.state})),prior.map(x=>({...x})));
 const oldReceipts=previous.filter(x=>x.receipt).map(x=>x.receipt);A(oldReceipts.length>0);await m.close();m=null;
 m=await openManager({...options,db:next});const migrated=await read();
 A.deepEqual(migrated.map(x=>({id:x.id,state:x.state,history:x.history,receipt:x.receipt})),previous.map(x=>({id:x.id,state:x.state,history:x.history,receipt:x.receipt})));
 const grant=(await api('/api/client/issue',{})).data;
 A.deepEqual((await api('/api/client',{action:'tasks'},grant.token)).data.tasks,[]);
 const foreign=await api('/api/client',{action:'cancel',id:prior[0].id},grant.token);A.equal(foreign.code,409);
 const request={action:'inventory',requestId:'99887766554433221100ffeeddccbbaa'};
 const fresh=await api('/api/client',request,grant.token);A.equal(fresh.code,201);
 const repeat=await api('/api/client',request,grant.token);A.equal(repeat.data.id,fresh.data.id);A.equal(repeat.data.reused,true);
 A(!prior.some(x=>x.id===fresh.data.id));
 const cancelled=await api('/api/client',{action:'cancel',id:fresh.data.id},grant.token);A.equal(cancelled.data.state,'cancelled');
 const repeated=await api('/api/client',{action:'cancel',id:fresh.data.id},grant.token);A.equal(repeated.data.outcome,'already_cancelled');
 const final=await read();A.deepEqual(final.filter(x=>prior.some(p=>p.id===x.id)).map(x=>({id:x.id,state:x.state,history:x.history,receipt:x.receipt})),previous.map(x=>({id:x.id,state:x.state,history:x.history,receipt:x.receipt})));
 await m.close();m=null;
 A.equal(sha(backup),process.env.ARK_ROLLOUT_BACKUP_SHA);
 console.log(JSON.stringify({result:'PASS',originalTasks:prior.length,originalReceipts:oldReceipts.length,exactHistory:true,oldReleaseRollbackCopy:true,newGrantNoOldTaskAccess:true,cancelV2:true,originalBackupUnchanged:true,productionDeployment:false}));
});
