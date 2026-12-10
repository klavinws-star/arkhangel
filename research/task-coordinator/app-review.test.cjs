'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openManager}=require('./task-manager.cjs'),{PROFILE,CHECKS}=require('./app-review-runner.cjs');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('owner queues a real app review using the pinned candidate workflow; durable findings',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8'));
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-app-review-'))),db=path.join(dir,'state.db');
 process.env.PLAYWRIGHT_CORE=cfg.playwright;process.env.CHROME_EXE=cfg.chrome;
 let m;
 t.after(async()=>{if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,professionalConfig:cfg.professional,clientProvisioning:true};
 m=await openManager(opts);
 async function api(url,body,token=m.session){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
  return {code:r.status,data:await r.json()};
 }
 A.equal((await api('/api/tasks',{kind:'app-review'})).code,400);
 await m.close();m=null;
 A.equal(os.freemem()/1048576>=3072,true,'physical browser reserve');
 m=await openManager({...opts,allowAppReview:true});
 const grant=(await api('/api/client/issue',{})).data;
 A.equal((await api('/api/client',{action:'app-review'},grant.token)).code,400);
 A.equal((await api('/api/tasks',{kind:'app-review',url:'https://example.com'})).code,400);
 const queued=await api('/api/tasks',{kind:'app-review'});A.equal(queued.code,201);
 let row;
 for(let i=0;i<180;i++){
  const data=(await api('/api/tasks')).data;
  row=data.tasks.find(x=>x.id===queued.data.id);
  if(row.state==='succeeded')break;
  if(row.needsReview||row.state==='failed'||row.state==='cancelled')throw Error('review unconfirmed: '+JSON.stringify(row));
  await wait(100);
 }
 A.equal(row.state,'succeeded');const receipt=row.receipt;
 A.equal(receipt.effect,'app-review-observed');A.equal(receipt.executionStopped,true);A.equal(receipt.spec.profileHash,PROFILE);
 A.deepEqual(receipt.checks.map(x=>x.id),CHECKS);
 const findings=receipt.checks.filter(x=>!x.pass);
 if(process.env.ARK_REVIEW_ALL_PASS==='1')A.deepEqual(findings,[]);
 console.log(JSON.stringify({result:'review completed',profile:receipt.spec.profileHash,checks:receipt.checks,passCount:receipt.checks.length-findings.length,findings:findings.length,independentModelComparison:false}));
 A.equal((await api('/api/professional')).data.candidates.find(x=>x.hash===PROFILE).review,null);
 await m.close();m=null;
 m=await openManager({...opts,allowAppReview:true});
 const restored=(await api('/api/tasks')).data.tasks.find(x=>x.id===row.id);
 A.deepEqual(restored.receipt,receipt);
 if(process.env.ARK_REVIEW_EVIDENCE)fs.writeFileSync(process.env.ARK_REVIEW_EVIDENCE,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
});
