'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{createHash}=require('node:crypto');
const {openManager}=require('./task-manager.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('actual professional browser review and guarded file inventory share an adaptive queue',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8'));
 A(os.freemem()/1048576>=3072,'physical browser reserve');
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-professional-parallel-')));
 process.env.PLAYWRIGHT_CORE=cfg.playwright;process.env.CHROME_EXE=cfg.chrome;
 const m=await openManager({db:path.join(dir,'state.db'),helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,professionalConfig:cfg.professional,allowAppReview:true});
 t.after(async()=>{await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 async function api(url,body){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+m.session,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
  A(r.ok);return r.json();
 }
 let health;
 for(let i=0;i<24;i++){
  health=(await api('/api/tasks')).health.admission;
  if(health.limit===2&&health.freeMiB>=3072)break;
  await delay(500);
 }
 A.equal(health.limit,2,'actual healthy admission; do not override CPU/RAM');
 A(health.freeMiB>=3072);
 const review=await api('/api/tasks',{kind:'app-review'});
 const inv=await api('/api/tasks',{kind:'file-inventory'});
 let rows;
 for(let i=0;i<180;i++){
  rows=(await api('/api/tasks')).tasks;
  A(rows.every(x=>!x.needsReview));
  if(rows.length===2&&rows.every(x=>x.state==='succeeded'))break;
  await delay(100);
 }
 A.equal(rows.length,2);A(rows.every(x=>x.state==='succeeded'));
 const a=rows.find(x=>x.id===review.id),b=rows.find(x=>x.id===inv.id);
 A(a.receipt.checks.every(x=>x.pass));A.equal(a.receipt.checks.length,10);
 const files=cfg.inventory.names.map(name=>{const bytes=fs.readFileSync(path.join(cfg.inventory.root,name));return {name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}});
 A.deepEqual(b.receipt.files,files);
 const interval=x=>[x.history.find(y=>y.state==='running').at,x.history.find(y=>y.state==='succeeded').at];
 const [as,ae]=interval(a),[bs,be]=interval(b),overlap=Math.min(ae,be)-Math.max(as,bs);
 A(overlap>0,'actual task-active intervals must overlap');
 const evidence={result:'PASS',reviewChecks:a.receipt.checks.length,verifiedFiles:files.length,overlapMs:overlap,reviewActiveMs:ae-as,inventoryActiveMs:be-bs,initialAdmission:{freeMiB:health.freeMiB,cpuBusy:health.cpuBusy,limit:health.limit},actualHostTelemetry:true,independentGuiSession:false};
 if(process.env.ARK_PARALLEL_EVIDENCE)fs.writeFileSync(process.env.ARK_PARALLEL_EVIDENCE,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(evidence));
});
