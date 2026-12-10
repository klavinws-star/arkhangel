'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openManager}=require('./task-manager.cjs'),{loadCandidate}=require('./professional-catalog.cjs'),{LearningRegistry}=require('./learning-registry.cjs');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('real App Builder versioned candidate catalog and owner-only guidance',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-profile-'))),db=path.join(dir,'state.db');
 let m,browser;
 t.after(async()=>{if(browser)await browser.close();if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 const profiles=cfg.professional;A.equal(profiles.length,2);
 const snapshots=profiles.map(loadCandidate);
 A.deepEqual(snapshots.map(p=>p.version),['0.3.0','0.4.0']);
 A.deepEqual(snapshots.map(p=>p.members.length),[17,18]);
 A(!snapshots[0].members.includes('references/native-windows.md'));A(snapshots[1].members.includes('references/native-windows.md'));
 A(snapshots[1].declared.includes('native-build'));
 const changed=path.join(dir,'tampered');fs.cpSync(profiles[1].root,changed,{recursive:true});
 fs.appendFileSync(path.join(changed,'SKILL.md'),'\nChanged bytes.\n');
 A.throws(()=>loadCandidate({...profiles[1],root:changed}),/bundle not approved/);
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,professionalConfig:profiles,clientProvisioning:true};
 m=await openManager(opts);
 async function api(url,body,token=m.session){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
  return {code:r.status,data:await r.json()};
 }
 const view=await api('/api/professional');A.equal(view.code,200);A.equal(view.data.candidates.length,2);
 for(const p of view.data.candidates){A.deepEqual(p.grants,[]);A.equal(p.active,false);A.equal(p.review,null)}
 const {hash}=view.data.candidates[1],member='references/native-windows.md';
 const read=await api('/api/professional/read',{hash,member});A.equal(read.code,200);
 A.equal(read.data.text,fs.readFileSync(path.join(profiles[1].root,member),'utf8').replace(/^\uFEFF/,''));
 A.equal((await api('/api/professional/read',{hash,member:'../private.txt'})).code,400);
 A.equal((await api('/api/professional/read',{hash:'0'.repeat(64),member:'SKILL.md'})).code,400);
 const grant=(await api('/api/client/issue',{})).data;
 A.equal((await api('/api/professional',undefined,grant.token)).code,401);
 A.equal((await api('/api/professional/read',{hash,member},grant.token)).code,401);
 A.equal((await api('/api/learning/activate',{expectedGeneration:0,hash})).code,400);
 let ui=false;
 if(process.env.ARK_PROFILE_UI==='1'&&os.freemem()/1048576>=3072){
  const {chromium}=require(cfg.playwright);browser=await chromium.launch({executablePath:cfg.chrome,headless:true,timeout:5000});
  const page=await browser.newPage({viewport:{width:1100,height:850}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(m.url);
  await page.locator('#code').fill(m.session);await page.locator('#connect').click();
  await page.locator('[data-profile="0.4.0"][data-member="references/native-windows.md"]').click();
  await page.locator('#professional-text').waitFor({state:'visible'});
  A((await page.locator('#professional-text').textContent()).includes(read.data.text));A.deepEqual(errors,[]);
  if(process.env.ARK_PROFILE_SCREENSHOT)await page.screenshot({path:process.env.ARK_PROFILE_SCREENSHOT,fullPage:true});
  await browser.close();browser=null;ui=true;
 }
 await m.close();m=null;
 const r=new LearningRegistry(db);
 try{
  A.equal(r.current('app-builder'),null);
  A.equal(r.db.prepare('SELECT count(*) n FROM candidate_sources WHERE id=?').get('app-builder').n,2);
  A.throws(()=>r.registerSource('app-builder','0.4.0',hash,'0'.repeat(40)),/provenance conflict/);
 }finally{r.close()}
 m=await openManager(opts);
 A.equal((await api('/api/professional')).data.candidates[1].hash,hash);
 A.equal((await api('/api/client',{action:'status'},grant.token)).code,401);
 console.log(JSON.stringify({result:'PASS',versions:snapshots.map(p=>({id:p.id,version:p.version,members:p.members.length,hash:p.hash,sourceCommit:p.sourceCommit})),ownerGuidanceUI:ui,independentQuality:false,executionGrants:0}));
});
