'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{createHash}=require('node:crypto');
const {Coordinator}=require('./coordinator.cjs'),{WorkPlans}=require('./work-plans.cjs'),{openManager}=require('./task-manager.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const id='0'.repeat(32);
const plan={id,goal:'Проверить инженерный интерфейс и доказательства исходных файлов',budgetMs:30000,steps:[{step:'inventory',kind:'file-inventory',after:[]},{step:'review',kind:'app-review',after:['inventory']}]};
test('atomic registration, identity conflicts, dependency gate, deadline and unknown stop',t=>{
 const c=new Coordinator(':memory:');t.after(()=>c.close());let clock=1000;
 const p=new WorkPlans(c,k=>['fixture:'+k],{enabled:true,now:()=>clock});
 A.throws(()=>p.create({...plan,steps:[{step:'bad',kind:'app-review',after:['later']}]}),/dependency/);
 A.equal(c.db.prepare('SELECT count(*) n FROM tasks').get().n,0);
 const a=p.create(plan);A.equal(a.steps.length,2);A.deepEqual(p.create(plan),a);
 A.throws(()=>p.create({...plan,goal:'different'}),/conflict/);
 const first=c.claim(x=>p.eligible(x));A.equal(first.id,a.steps[0].taskId);
 A.equal(c.claim(x=>p.eligible(x)),null);
 c.markUncertain(first.id,first.token,'fixture unresolved');
 A.equal(p.view(id).state,'requires_review');
 clock=40000;p.sweep(i=>c.cancel(i));A.equal(c.get(first.id).state,'uncertain');
 A.equal(c.get(a.steps[1].taskId).state,'cancelled');
 A.equal(c.claim(x=>p.eligible(x)),null);
 A.equal(c.db.prepare('SELECT count(*) n FROM locks').get().n,1);
});
test('failed dependency never executes; batch rollback and disabled plans are fenced',t=>{
 const c=new Coordinator(':memory:');t.after(()=>c.close());
 const p=new WorkPlans(c,k=>['fixture:'+k],{enabled:true});
 A.throws(()=>c.enqueueBatch([{id:'atomic',kind:'native-check',resources:['fixture:a']}],()=>{throw Error('injected')}),/injected/);
 A.equal(c.get('atomic'),null);
 const a=p.create(plan);const first=c.claim(x=>p.eligible(x));c.finish(first.id,first.token,'failed','fixture failed');
 p.sweep(i=>c.cancel(i));A.equal(p.view(id).state,'failed');A.equal(c.get(a.steps[1].taskId).state,'cancelled');A.equal(c.claim(x=>p.eligible(x)),null);
 const disabled=new WorkPlans(c,k=>['fixture:'+k]);A.throws(()=>disabled.create({...plan,id:'1'.repeat(32)}),/disabled/);
});
test('actual owner multi-step plan, native inventory then Chromium review, persisted receipts and replay',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8'));
 A(os.freemem()/1048576>=3072,'physical browser reserve');
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-work-plan-'))),db=path.join(dir,'state.db');
 process.env.PLAYWRIGHT_CORE=cfg.playwright;process.env.CHROME_EXE=cfg.chrome;
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,professionalConfig:cfg.professional,allowAppReview:true,allowWorkPlans:true,clientProvisioning:true};
 let m=await openManager(opts);t.after(async()=>{if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 async function api(url,body,token=m.session){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});return {code:r.status,data:await r.json()};
 }
 const grant=(await api('/api/client/issue',{})).data;
 A.equal((await api('/api/plans',plan,grant.token)).code,401);
 const a=await api('/api/plans',plan);A.equal(a.code,200);
 const duplicate=await api('/api/plans',plan);A.deepEqual(duplicate.data.steps.map(x=>x.taskId),a.data.steps.map(x=>x.taskId));
 let row;
 for(let i=0;i<180;i++){row=(await api('/api/plans')).data.plans[0];A.notEqual(row.state,'requires_review');if(row.state==='succeeded')break;await delay(100)}
 A.equal(row.state,'succeeded');const [inv,review]=row.steps;
 const files=cfg.inventory.names.map(name=>{const b=fs.readFileSync(path.join(cfg.inventory.root,name));return {name,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')}});
 A.deepEqual(inv.receipt.files,files);A(review.receipt.checks.every(x=>x.pass));A.equal(review.receipt.checks.length,10);
 const tasks=(await api('/api/tasks')).data.tasks;A.equal(tasks.length,2);
 const first=tasks.find(x=>x.id===inv.taskId),second=tasks.find(x=>x.id===review.taskId);
 A(first.history.find(x=>x.state==='succeeded').at<=second.history.find(x=>x.state==='running').at);
 await m.close();m=null;m=await openManager(opts);
 A.deepEqual((await api('/api/plans')).data.plans[0],row);
 A.deepEqual((await api('/api/plans',plan)).data,row);
 A.equal((await api('/api/tasks')).data.tasks.length,2);
 const evidence={result:'PASS',goal:row.goal,files:files.length,reviewChecks:review.receipt.checks.length,dependencyConfirmed:true,persisted:true,duplicateDenied:true,modelAutonomy:false};
 if(process.env.ARK_PLAN_EVIDENCE)fs.writeFileSync(process.env.ARK_PLAN_EVIDENCE,JSON.stringify({evidence,plan:row},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(evidence));
});

test('audit findings and missing proof block dependent work, even with a succeeded task',t=>{
 const c=new Coordinator(':memory:');t.after(()=>c.close());
 const p=new WorkPlans(c,k=>['fixture:'+k],{enabled:true});
 const a=p.create({...plan,steps:[{step:'review',kind:'app-review',after:[]},{step:'inventory',kind:'file-inventory',after:['review']}]});
 const j=c.claim(x=>p.eligible(x));A.equal(j.id,a.steps[0].taskId);
 // An intentionally incomplete synthetic receipt is not a real audit.
 c.finish(j.id,j.token,'succeeded','fixture incomplete evidence',{taskId:j.id,dispatchId:'b'.repeat(64),executionStopped:true,outcome:'normal',effect:'app-review-observed',checks:[{id:'unauthorized-read-denied',pass:false}]});
 A.equal(p.view(id).state,'requires_review');A.equal(c.claim(x=>p.eligible(x)),null);
 p.stop(id);p.sweep(i=>c.cancel(i));A.equal(c.get(a.steps[1].taskId).state,'cancelled');
 A.equal(p.view(id).state,'requires_review');
});
test('real owner plan verifies stable pinned documents twice, resumes only by owner and persists evidence',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8'));
 A(os.freemem()/1048576>=1280,'physical native reserve');
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-file-plan-'))),db=path.join(dir,'state.db');
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,allowWorkPlans:true,clientProvisioning:true};
 let m=await openManager(opts);t.after(async()=>{if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 async function api(url,body,token=m.session){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});return {code:r.status,data:await r.json()};
 }
 const request={id:'2'.repeat(32),goal:'Verify engineering document stability with two ordered independent inventories',budgetMs:120000,steps:[{step:'before',kind:'file-inventory',after:[]},{step:'after',kind:'file-inventory',after:['before']}]};
 const grant=(await api('/api/client/issue',{})).data;
 A.equal((await api('/api/plans',request,grant.token)).code,401);
 A.equal((await api('/api/plans', {...request,steps:[{step:'bad',kind:'native-check',after:[]}]})).code,400);
 A.equal((await api('/api/stop',{})).code,202);
 const a=await api('/api/plans',request);A.equal(a.code,200);A(a.data.steps.every(x=>x.state==='queued'));
 await m.close();m=null;m=await openManager(opts);await delay(600);
 A((await api('/api/plans')).data.plans[0].steps.every(x=>x.state==='queued'));
 A.equal((await api('/api/resume',{})).code,200);
 let row;
 for(let i=0;i<180;i++){row=(await api('/api/plans')).data.plans[0];A.notEqual(row.state,'requires_review');if(row.state==='succeeded')break;await delay(100)}
 A.equal(row.state,'succeeded');
 const files=cfg.inventory.names.map(name=>{const b=fs.readFileSync(path.join(cfg.inventory.root,name));return {name,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')}});
 A.deepEqual(row.steps[0].receipt.files,files);A.deepEqual(row.steps[1].receipt.files,files);
 const tasks=(await api('/api/tasks')).data.tasks;
 const first=tasks.find(x=>x.id===row.steps[0].taskId),second=tasks.find(x=>x.id===row.steps[1].taskId);
 A(first.history.find(x=>x.state==='succeeded').at<=second.history.find(x=>x.state==='running').at);
 const again=await api('/api/plans',request);A.deepEqual(again.data,row);A.equal((await api('/api/tasks')).data.tasks.length,2);
 await m.close();m=null;m=await openManager({...opts,allowWorkPlans:false});
 A.deepEqual((await api('/api/plans')).data.plans[0],row);
 A.equal((await api('/api/plans',request)).code,409);
 const evidence={result:'PASS',goal:row.goal,files:files.length,independentInventories:2,dependencyConfirmed:true,ownerResumeRequired:true,duplicateDenied:true,persisted:true,modelAutonomy:false};
 if(process.env.ARK_FILE_PLAN_EVIDENCE)fs.writeFileSync(process.env.ARK_FILE_PLAN_EVIDENCE,JSON.stringify({evidence,plan:row},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(evidence));
});
