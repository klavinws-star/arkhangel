'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {openManager}=require('./task-manager.cjs'),{snapshotInfo}=require('./local-backup.cjs'),{inspect}=require('./local-first-release.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms)),sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
test('local owner snapshot, actual durable history, authentication, browser, restart',async t=>{
 const release=process.env.ARK_LOCAL_RELEASE,cfg=JSON.parse(fs.readFileSync(path.join(release,'manager-rehearsal.json'),'utf8'));
 const prior=path.join(release,'pre-local.db'),priorHash=sha(prior),dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-backup-'))),db=path.join(dir,'state.db'),backups=path.join(dir,'backups');
 fs.copyFileSync(prior,db,fs.constants.COPYFILE_EXCL);fs.mkdirSync(backups);
 let m,browser;
 t.after(async()=>{if(browser)await browser.close();if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,professionalConfig:cfg.professional,allowAppReview:true,allowWorkPlans:true,localBackupDirectory:backups};
 await A.rejects(openManager({...opts,clientProvisioning:true,inventoryConfig:cfg.inventory}),/backup requires local-only/);
 m=await openManager(opts);
 async function api(url,body,credential=m.session,origin=m.url){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{...(credential?{Authorization:'Bearer '+credential}:{}),...(body===undefined?{}:{Origin:origin,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  return {code:r.status,data:await r.json()}
 }
 A.equal((await api('/api/tasks')).data.localBackupEnabled,true);
 A.equal((await api('/api/local/backups',{},null)).code,401);
 A.equal((await api('/api/local/backups',{},'f'.repeat(64))).code,401);
 A.equal((await api('/api/local/backups',{},m.session,'http://example.org')).code,403);
 A.equal((await api('/api/local/backups',{path:prior})).code,400);
 A.deepEqual(fs.readdirSync(backups),[]);
 const x=await api('/api/local/backups',{});A.equal(x.code,201);A.equal(x.data.status,'verified');A.equal(x.data.tasks,14);A.equal(x.data.receipts,13);
 const saved=path.join(backups,x.data.id,'manager.db');A.equal(sha(saved),x.data.sha256);A.deepEqual(inspect(saved),inspect(prior));
 A.equal((await api('/api/local/backups')).data.items[0].status,'recorded');
 const job=await api('/api/tasks',{kind:'native-check'});A.equal(job.code,201);A.equal((await api('/api/resume',{})).code,200);
 for(let i=0;i<100;i++){const row=(await api('/api/tasks')).data.tasks.find(t=>t.id===job.data.id);if(row.state==='succeeded')break;if(['failed','cancelled','uncertain'].includes(row.state))throw Error('task failed');await delay(100)}
 A.equal((await api('/api/tasks')).data.tasks.find(t=>t.id===job.data.id).state,'succeeded');
 let ui=false;
 if(process.env.ARK_BACKUP_UI==='1'&&os.freemem()/1048576>=3072){
  const {chromium}=require(cfg.playwright);browser=await chromium.launch({executablePath:cfg.chrome,headless:true,timeout:10000});
  const page=await browser.newPage({viewport:{width:1100,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(m.url);A(!(await page.locator('#backups').isVisible()));
  await page.locator('#code').fill(m.session);await page.locator('#connect').click();
  await page.locator('#backup-create').waitFor({state:'visible'});await page.locator('#backup-create').click();
  await page.waitForFunction(()=>document.querySelector('#backup-result').textContent.includes('Проверена копия'),null,{timeout:10000});
  await page.waitForFunction(()=>document.querySelectorAll('#backup-list .task').length===2,null,{timeout:5000});A.equal(await page.locator('#backup-list .task').count(),2);A.deepEqual(errors,[]);
  if(process.env.ARK_BACKUP_SCREENSHOT)await page.locator('#backups').screenshot({path:process.env.ARK_BACKUP_SCREENSHOT});
  await browser.close();browser=null;ui=true;
 }else A.equal((await api('/api/local/backups',{})).code,201);
 const items=(await api('/api/local/backups')).data.items;A.equal(items.length,2);
 const latest=items.find(a=>a.tasks===15);A(latest);A.equal(latest.receipts,14);
 const current=path.join(backups,latest.id,'manager.db');A.equal(snapshotInfo(current).sha256,latest.sha256);
 A.equal(sha(saved),x.data.sha256);A.equal(sha(prior),priorHash);
 await m.close();m=null;
 m=await openManager(opts);A.equal((await api('/api/local/backups')).data.items.length,2);
 A.equal((await api('/api/tasks')).data.tasks.length,15);
 await m.close();m=null;
 m=await openManager({...opts,localBackupDirectory:undefined});A.equal((await api('/api/tasks')).data.localBackupEnabled,false);A.equal((await api('/api/local/backups',{})).code,400);
 console.log(JSON.stringify({result:'PASS',historicalTasks:14,historicalReceipts:13,newLocalTask:true,verifiedSnapshots:2,ownerOnly:true,arbitraryPathDenied:true,restart:true,disabledMode:true,browser:ui,originalUnchanged:true}));
});
