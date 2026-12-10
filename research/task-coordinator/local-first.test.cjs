'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),os=require('node:os');
const {inspect}=require('./local-first-release.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('owner-only release preserves history and executes a real local task without a cloud grant',async t=>{
 const root=process.env.ARK_LOCAL_RELEASE,read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8').replace(/^\uFEFF/,''));
 const manifest=read('release-manifest.json'),cfg=read('manager-rehearsal.json'),live=read('manager-local.json');
 A.equal(manifest.remoteGrants,false);A.equal(cfg.allowClientGrant,false);A.equal(cfg.allowClientPlanProposals,false);A.equal(live.allowClientGrant,false);
 A.equal(Object.keys(read('owner-local.json')).length,5);
 for(const [f,h] of Object.entries(manifest.files))A.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'runtime',f))).digest('hex'),h);
 const source=path.join(root,'runtime'),backup=path.join(root,'pre-local.db');
 A.deepEqual(inspect(backup),manifest.prior);
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-local-first-'))),db=path.join(dir,'state.db');
 fs.copyFileSync(backup,db,fs.constants.COPYFILE_EXCL);
 const {openManager}=require(path.join(source,'task-manager.cjs'));
 const options={db,helper:cfg.helper,approvedHash:cfg.approvedHash,professionalConfig:cfg.professional,allowAppReview:true,allowWorkPlans:true,clientEnabled:false,clientProvisioning:false,allowClientPlanProposals:false};
 let m;
 t.after(async()=>{if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 m=await openManager(options);
 A.equal(m.clientSession,null);A.match(m.url,/^http:\/\/127\.0\.0\.1:\d+$/);
 async function api(url,body,token=m.session){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
  return {code:r.status,data:await r.json()}
 }
 const prior=(await api('/api/tasks')).data;
 A.equal(prior.tasks.length,14);A.equal(prior.tasks.filter(t=>t.receipt).length,13);
 A.equal(prior.enabled,false);A.equal(prior.health.client.canIssue,false);
 A.equal((await api('/api/client/issue',{})).code,409);
 A.equal((await api('/api/client',{action:'tasks'},'f'.repeat(64))).code,401);
 A.equal((await api('/api/professional')).data.candidates.length,6);
 const route=(await api('/api/professional/route',{kind:'app-build'})).data;
 A.equal(route.primary.version,'0.19.0');A.equal(route.support[0].version,'0.15.0');A.deepEqual(route.executionGrants,[]);
 A.equal((await api('/api/professional/route',{kind:'minecraft-modpack'},null)).code,401);
 const q=await api('/api/tasks',{kind:'native-check'});A.equal(q.code,201);
 A.equal((await api('/api/tasks')).data.tasks.find(t=>t.id===q.data.id).state,'queued');
 A.equal((await api('/api/resume',{})).code,200);
 let done;
 for(let i=0;i<100;i++){const x=(await api('/api/tasks')).data.tasks.find(t=>t.id===q.data.id);if(['succeeded','failed','cancelled','uncertain'].includes(x.state)){done=x;break}await delay(100)}
 A(done,'local task not terminal');A.equal(done.state,'succeeded');A(done.receipt);
 const snapshot=(await api('/api/tasks')).data.tasks;
 const old=(x)=>x.filter(t=>t.id!==q.data.id).map(t=>({id:t.id,state:t.state,history:t.history,receipt:t.receipt})).sort((a,b)=>a.id.localeCompare(b.id));
 A.deepEqual(old(snapshot),old(prior.tasks));
 await m.close();m=null;
 m=await openManager(options);
 const next=(await api('/api/tasks')).data.tasks;A.deepEqual(next.map(x=>({id:x.id,state:x.state,receipt:x.receipt})),snapshot.map(x=>({id:x.id,state:x.state,receipt:x.receipt})));
 A.equal((await api('/api/professional')).data.candidates.length,6);
 await m.close();m=null;
 A.deepEqual(inspect(backup),manifest.prior);
 console.log(JSON.stringify({result:'PASS',preservedTasks:14,preservedReceipts:13,realLocalTask:done.state,profiles:6,remoteGrantDenied:true,restart:true,originalSnapshotUnchanged:true}));
});
