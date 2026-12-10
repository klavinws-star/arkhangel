'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openManager}=require('./task-manager.cjs');
const {reviewSpec,PROFILE,CHECKS}=require('./app-review-runner.cjs');
const {loadCandidate}=require('./professional-catalog.cjs'),{dispatchFor,settleReceipt}=require('./dispatch-contract.cjs'),{Coordinator}=require('./coordinator.cjs');
test('real manager refuses review by default, gates low resources and retains exact profile/assets fence',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8'));
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-review-gate-'))),db=path.join(dir,'state.db');
 let m;
 t.after(async()=>{if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,professionalConfig:cfg.professional,clientProvisioning:true,resourceSample:()=>({freeMiB:2500,totalMiB:16384,cpuBusy:20})};
 async function api(url,body,token=m.session){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
  return {code:r.status,data:await r.json()};
 }
 m=await openManager(opts);A.equal((await api('/api/tasks',{kind:'app-review'})).code,400);await m.close();m=null;
 await A.rejects(openManager({...opts,professionalConfig:[],allowAppReview:true}),/pinned App Builder reference unavailable/);
 m=await openManager({...opts,allowAppReview:true});
 const grant=(await api('/api/client/issue',{})).data;
 A.equal((await api('/api/client',{action:'app-review'},grant.token)).code,400);
 A.equal((await api('/api/tasks',{kind:'app-review',url:'any'})).code,400);
 const queued=await api('/api/tasks',{kind:'app-review'});A.equal(queued.code,201);
 const row=(await api('/api/tasks')).data.tasks.find(x=>x.id===queued.data.id);
 A.equal(row.state,'queued');A.equal(row.waitReason,'professional-browser-reserve');A.equal(row.receipt,null);
 A.equal((await api('/api/professional')).data.candidates.find(x=>x.hash===PROFILE).review,null);
 await m.close();m=null;
 m=await openManager(opts);const retained=(await api('/api/tasks')).data.tasks.find(x=>x.id===row.id);
 A.equal(retained.waitReason,'configuration-unavailable-or-changed');A.equal(retained.state,'queued');
 await api('/api/cancel',{id:row.id});
 console.log('PASS explicit opt-in, exact profile, client denied, low-memory queue, restart fence; no browser launched');
});
test('review receipt binds pinned guidance and assets, rejects incomplete findings',()=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8'));
 const items=cfg.professional.map(loadCandidate);
 const spec=reviewSpec({items},Buffer.from('actual panel A'),Buffer.from('script'));
 const changed=reviewSpec({items},Buffer.from('panel B'),Buffer.from('script'));
 A.notEqual(spec.binding,changed.binding);
 const c=new Coordinator(':memory:',{maxActive:1});
 try{
  const t=c.enqueue({kind:'app-review',resources:['app-review:'+spec.binding,'browser:offline']});
  const j=c.claim(),d=dispatchFor(j,'app-review');
  const checks=CHECKS.map((id,i)=>({id,pass:i!==0,detail:'synthetic receipt contract only'}));
  const r={...d,executionStopped:true,effect:'app-review-observed',outcome:'normal',spec,checks};
  A.throws(()=>settleReceipt(c,j,d,{...r,spec:changed}),/unverified/);
  A.throws(()=>settleReceipt(c,j,d,{...r,checks:checks.slice(1)}),/unverified/);
  A.throws(()=>settleReceipt(c,j,d,{...r,executionStopped:false}),/unverified/);
  A.equal(c.get(t.id).state,'running');
  settleReceipt(c,j,d,r);A.equal(c.get(t.id).state,'succeeded');A.equal(c.receipt(t.id).checks[0].pass,false);
 }finally{c.close()}
});
