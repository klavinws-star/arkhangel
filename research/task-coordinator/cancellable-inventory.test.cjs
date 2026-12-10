'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {Coordinator}=require('./coordinator.cjs'),{createClientLease}=require('./client-lease.cjs');
const {validateWorkspace,resourceKeys,grantHash,runPinnedInventory,runReport}=require('./workspace-report.cjs');
const {dispatchFor,settleReceipt}=require('./dispatch-contract.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
function setup(t,autoCleanup=true){
 const prior=JSON.parse(fs.readFileSync(process.env.ARK_LINK_TEST_CONFIG,'utf8')).inventory;
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-cancel-files-'))),root=path.join(dir,'docs');
 fs.mkdirSync(root);const names=prior.names;
 A(names.length>=2&&names.length<=4);
 for(const n of names){const target=path.join(root,n);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(prior.root,n),target)}
 const helper=fs.realpathSync.native(process.env.ARK_CANCEL_HELPER),guard=fs.realpathSync.native(process.env.ARK_CANCEL_GUARD);
 const p=spawnSync(helper,['--inspect-root'],{input:JSON.stringify({root}),encoding:'utf8',windowsHide:true,timeout:5000});A.equal(p.status,0,p.stderr);
 const cfg=validateWorkspace({root,rootPin:JSON.parse(p.stdout).rootPin,helper,sha256:process.env.ARK_CANCEL_HELPER_SHA,guard,guardSha256:process.env.ARK_CANCEL_GUARD_SHA,guardProtocol:2,names});
 const files=names.map(name=>{const b=fs.readFileSync(path.join(root,name));return {name,bytes:b.length,sha256:sha(b)}});
 const db=path.join(dir,'state.db'),c=new Coordinator(db);const cleanup=()=>{c.close();fs.rmSync(dir,{recursive:true,force:true})};if(autoCleanup)t.after(cleanup);
 return {c,db,cfg,files,root,cleanup}
}
test('actual file read checkpoint, scoped active cancellation, native proof and next inventory',async t=>{
 const {c,cfg,files,root,db}=setup(t),active=new Map();
 const lease=createClientLease({enabled:true,binding:{root:cfg.root,rootPin:cfg.rootPin,grantHash:grantHash(cfg)},submit:(kind,id)=>{
  const prior=c.get(id);const row=c.enqueue({id,kind,resources:resourceKeys(cfg)});return {code:prior?200:201,data:{id:row.id}};
 },cancel:id=>{
  if(!active.has(id))return false;
  c.cancel(id);active.get(id).abort();return true;
 },view:all=>all?c.db.prepare('SELECT * FROM tasks').all().map(row=>({...row,receipt:c.receipt(row.id)})):{}});
 const enqueue=requestId=>lease.call({action:'inventory',requestId}).data.id;
 const id=enqueue('1'.repeat(32)),next=enqueue('2'.repeat(32)),job=c.claim(),controller=new AbortController();
 A.equal(job.id,id);active.set(id,controller);
 const observed=[];
 await runPinnedInventory({coordinator:c,job,config:cfg,signal:controller.signal,onProgress:(file,i)=>{
  A.equal(i,0);A.deepEqual(file,files[0]);observed.push(file);
  A.equal(c.get(id).state,'running');A.equal(c.claim(),null);
  const x=lease.call({action:'cancel',id});A.deepEqual(x,{code:200,data:{id,state:'cancel_requested',outcome:'requested',cancellationRequested:true}});
  A.equal(c.claim(),null);
 }});
 active.delete(id);
 A.equal(observed.length,1);A.equal(c.get(id).state,'cancelled');
 const r=c.receipt(id);A.equal(r.executionStopped,true);A.equal(r.outcome,'cancelled');
 A(Number.isSafeInteger(r.proof.activeBefore)&&r.proof.activeBefore>0);
 A.deepEqual(r.proof,{guardProtocol:2,treeEmpty:true,rootExited:true,activeBefore:r.proof.activeBefore,filesRead:1});
 A.equal(Object.hasOwn(r,'files'),false);
 A.deepEqual(lease.call({action:'cancel',id}),{code:200,data:{id,state:'cancelled',outcome:'already_cancelled',cancellationRequested:false}});
 const second=c.claim();A.equal(second.id,next);
 await runPinnedInventory({coordinator:c,job:second,config:cfg});
 A.equal(c.get(next).state,'succeeded');A.deepEqual(c.receipt(next).files,files);
 for(const f of files)A.equal(sha(fs.readFileSync(path.join(root,f.name))),f.sha256);
 const reopened=new Coordinator(db);try{A.deepEqual(reopened.receipt(id),r);A.equal(reopened.get(id).state,'cancelled');A.deepEqual(reopened.receipt(next).files,files)}finally{reopened.close()}
 const evidence={result:'PASS',checkpoint:observed[0],cancelProof:r.proof,subsequentFiles:files.length,unchanged:true,persisted:true};
 if(process.env.ARK_CANCEL_EVIDENCE)fs.writeFileSync(process.env.ARK_CANCEL_EVIDENCE,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(evidence));
});
test('guard protocol is pinned; report denied; missing stop proof retains claim',async t=>{
 const {c,cfg}=setup(t);
 A.throws(()=>validateWorkspace({...cfg,guardProtocol:3}),/guard/);
 A.throws(()=>validateWorkspace({...cfg,guardSha256:'0'.repeat(64)}),/pin/);
 A.notEqual(grantHash(cfg),grantHash(Object.fromEntries(Object.entries(cfg).filter(([k])=>k!=='guardProtocol'))));
 const report=c.enqueue({kind:'file-report',resources:resourceKeys(cfg)}),j=c.claim();
 await A.rejects(runReport({coordinator:c,job:j,config:cfg}),/cannot write/);c.finish(report.id,j.token,'failed','explicitly denied before launch');
 const row=c.enqueue({kind:'file-inventory',resources:resourceKeys(cfg)}),job=c.claim(),d=dispatchFor(job,'file-inventory');c.cancel(row.id);
 const receipt={...d,executionStopped:true,effect:'read-only-inventory-discarded',outcome:'cancelled',configHash:grantHash(cfg),rootPin:cfg.rootPin,proof:{guardProtocol:2,treeEmpty:false,rootExited:true,activeBefore:1,filesRead:1},timing:{spawnMs:0,spawnToExitMs:0}};
 A.throws(()=>settleReceipt(c,job,d,receipt),/unverified/);A.equal(c.get(row.id).state,'cancel_requested');A.equal(c.receipt(row.id),null);
 c.enqueue({kind:'file-inventory',resources:resourceKeys(cfg)});A.equal(c.claim(),null);
});

test('actual loss of guard after first file checkpoint retains unknown task and lock',async t=>{
 const {c,cfg,files,root}=setup(t);
 const row=c.enqueue({kind:'file-inventory',resources:resourceKeys(cfg)}),job=c.claim();let observed=0;
 await A.rejects(runPinnedInventory({coordinator:c,job,config:cfg,onProgress:(f,i)=>{A.equal(i,0);A.deepEqual(f,files[0]);observed++;throw Error('test loss of host checkpoint handler')}}),/unconfirmed/);
 A.equal(observed,1);A.equal(c.get(row.id).state,'running');A.equal(c.receipt(row.id),null);
 const next=c.enqueue({kind:'file-inventory',resources:resourceKeys(cfg)});A.equal(c.claim(),null);A.equal(c.get(next.id).state,'queued');
 for(const f of files)A.equal(sha(fs.readFileSync(path.join(root,f.name))),f.sha256);
 console.log('PASS actual guard failure after real file checkpoint; no stop proof or replay');
});
test('actual manager HTTP scoped normal inventory and terminal cancellation with guard v2',async t=>{
 const {cfg,files,root,cleanup}=setup(t,false),original=JSON.parse(fs.readFileSync(process.env.ARK_LINK_TEST_CONFIG,'utf8'));
 let m; t.after(async()=>{if(m)await m.close();cleanup()});m=await require('./task-manager.cjs').openManager({db:path.join(path.dirname(root),'manager.db'),helper:original.helper,approvedHash:original.approvedHash,inventoryConfig:cfg,clientProvisioning:true});

 const api=async(url,body,token=m.session)=>{const r=await fetch(m.url+url,{method:'POST',headers:{Authorization:'Bearer '+token,Origin:m.url,'Content-Type':'application/json'},body:JSON.stringify(body)});return {code:r.status,data:await r.json()}};
 const grant=(await api('/api/client/issue',{})).data;
 const call=b=>api('/api/client',b,grant.token);
 const req={action:'inventory',requestId:'3'.repeat(32)},a=await call(req);A.equal(a.code,201);
 const repeat=await call(req);A.equal(repeat.data.id,a.data.id);A.equal(repeat.data.reused,true);
 let row;
 for(let i=0;i<100;i++){row=(await call({action:'tasks'})).data.tasks.find(x=>x.id===a.data.id);if(row.state==='succeeded')break;A(!row.needsReview);await new Promise(r=>setTimeout(r,50))}
 A.equal(row.state,'succeeded');A.deepEqual(row.receipt.files,files);
 A.deepEqual(await call({action:'cancel',id:row.id}),{code:200,data:{id:row.id,state:'succeeded',outcome:'already_finished',cancellationRequested:false}});
 A.equal((await api('/api/stop',{})).code,202);
 const q=await call({action:'inventory',requestId:'4'.repeat(32)});A.equal(q.code,201);
 A.equal((await call({action:'cancel',id:q.data.id})).data.state,'cancelled');
 A.equal((await call({action:'cancel',id:q.data.id})).data.outcome,'already_cancelled');
 console.log('PASS actual manager HTTP with pinned guard v2: normal, duplicate, terminal and queued cancellation');
});
