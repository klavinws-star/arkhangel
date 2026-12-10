'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openManager}=require('./task-manager.cjs'),{Coordinator}=require('./coordinator.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f){for(let i=0;i<80;i++){const x=await f();if(x)return x;await delay(50)}throw Error('deadline')}
test('real manager confines audit credential to a running review; no owner data or mutation',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8'));
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-review-access-'))),db=path.join(dir,'state.db');
 // A synthetic unrelated task demonstrates that owner history is not shared.
 const initial=new Coordinator(db);initial.enqueue({id:'unrelated-owner-probe',kind:'private-probe',resources:['private:probe']});initial.close();
 let m,observed,invocations=0;
 t.after(async()=>{if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,professionalConfig:cfg.professional,clientProvisioning:true,allowAppReview:true,
  resourceSample:()=>({freeMiB:4096,totalMiB:16384,cpuBusy:20}),
  // Trusted test seam: no browser, no worker process, no fabricated audit receipt.
  reviewExecutor:async args=>{invocations++;observed=args;await new Promise(r=>{if(args.signal.aborted)r();else args.signal.addEventListener('abort',r,{once:true})});throw Error('deliberately missing review receipt')}
 };
 m=await openManager(opts);
 async function api(url,body,token=m.session){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
  return {code:r.status,data:await r.json()};
 }
 const grant=(await api('/api/client/issue',{})).data;
 const q=await api('/api/tasks',{kind:'app-review'});A.equal(q.code,201);
 A.equal((await api('/api/tasks')).data.tasks.find(x=>x.id===q.data.id).state,'queued');
 await api('/api/resume',{});await until(()=>observed);
 const audit=observed.reviewCode;A(/^[a-f0-9]{64}$/.test(audit));A.notEqual(audit,m.session);A.notEqual(audit,grant.token);
 A.equal(observed.session,undefined);A.equal(observed.profiles,undefined);
 const own=await api('/api/tasks',undefined,audit);A.equal(own.code,200);A.equal(own.data.readOnly,true);A.deepEqual(own.data.tasks,[]);A.deepEqual(own.data.catalog,[]);A.equal(own.data.health.client,undefined);
 const catalog=await api('/api/professional',undefined,audit);A.equal(catalog.code,200);A.equal(catalog.data.candidates.length,2);
 A(catalog.data.candidates.every(x=>x.grants.length===0&&x.active===false&&x.review===null&&x.evidence===undefined));
 const learning=await api('/api/learning',undefined,audit);A.equal(learning.code,200);A.deepEqual(learning.data.history,[]);A.equal(learning.data.candidate.evidence,undefined);
 for(const [url,body] of [['/api/tasks',{kind:'native-check'}],['/api/resume',{}],['/api/stop',{}],['/api/cancel',{id:'unrelated-owner-probe'}],['/api/client/issue',{}],['/api/client/revoke',{}],['/api/client',{action:'inventory'}],['/api/learning/activate',{expectedGeneration:0}],['/api/professional/read',{hash:catalog.data.candidates[0].hash,member:'SKILL.md'}],['/api/professional/route',{kind:'app-build'}]]){
  A.equal((await api(url,body,audit)).code,403,url);
 }
 A.equal((await api('/api/tasks?extra=1',undefined,audit)).code,403);
 A.equal((await api('/api/client',{action:'status'},grant.token)).code,200);
 const snapshot=(await api('/api/tasks')).data;
 A(snapshot.tasks.some(x=>x.id==='unrelated-owner-probe'&&x.state==='queued'));
 A.equal(snapshot.tasks.find(x=>x.id===q.data.id).state,'running');
 A.equal((await api('/api/cancel',{id:q.data.id})).code,200);
 A.equal((await api('/api/tasks',undefined,audit)).code,401);
 const unresolved=await until(async()=>{const r=(await api('/api/tasks')).data.tasks.find(x=>x.id===q.data.id);return r.needsReview?r:null});
 A.equal(unresolved.state,'cancel_requested');A.equal(unresolved.receipt,null);
 await m.close();m=null;
 m=await openManager(opts);A.equal((await api('/api/tasks',undefined,audit)).code,401);
 await api('/api/resume',{});await delay(300);
 A.equal(invocations,1);
 const preserved=(await api('/api/tasks')).data.tasks.find(x=>x.id===q.data.id);
 A.equal(preserved.state,'cancel_requested');A.equal(preserved.needsReview,true);A.equal(preserved.receipt,null);
 console.log('PASS actual HTTP authorization, separate read-only audit, revocation on cancel, retained unresolved task; no browser or model run');
});
