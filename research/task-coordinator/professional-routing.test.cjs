'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openManager}=require('./task-manager.cjs'),{loadCandidate,ProfessionalCatalog,MAX_PROFILES}=require('./professional-catalog.cjs'),{LearningRegistry}=require('./learning-registry.cjs');
const {makeAdvisory}=require('./import-advisory-profile.cjs');
test('real five-lab candidates, owner-only routing, exact source and restart',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_ROUTING_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-route-'))),db=path.join(dir,'state.db');
 let m,browser,ui=false;
 t.after(async()=>{if(browser)await browser.close();if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 const profiles=cfg.professional.map(loadCandidate);
 A.equal(profiles.length,6);A.equal(new Set(profiles.map(p=>p.id)).size,5);
 A.equal(profiles.find(p=>p.version==='0.19.0').members.length,64);
 A.equal(profiles.find(p=>p.version==='0.15.0').members.length,64);
 for(const key of ['image','paint','minecraft']){
  const derived=makeAdvisory(cfg.sources[key],key);
  const p=profiles.find(x=>x.hash===derived.hash);
  A(p);A.equal(p.sourceCommit,derived.sourceCommit);
  A.deepEqual(p.members.slice().sort(),[...derived.files.keys()].sort());
  for(const [name,b] of derived.files)A(p.read(name).equals(b),'derived byte mismatch');
 }
 const tampered=path.join(dir,'tampered');
 fs.cpSync(cfg.professional[3].root,tampered,{recursive:true});
 fs.appendFileSync(path.join(tampered,'SKILL.md'),'\nchanged');
 A.throws(()=>loadCandidate({...cfg.professional[3],root:tampered}),/bundle not approved/);
 const root=path.join(dir,'fixture');fs.mkdirSync(root);fs.writeFileSync(path.join(root,'README.md'),'isolated fixture');
 const probe=require('node:child_process').spawnSync(cfg.inventory.helper,['--inspect-root'],{input:JSON.stringify({root}),encoding:'utf8',windowsHide:true,timeout:5000});A.equal(probe.status,0);
 const inventoryConfig={...cfg.inventory,root,rootPin:JSON.parse(probe.stdout).rootPin,names:['README.md']};
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig,professionalConfig:cfg.professional,clientProvisioning:true};
 m=await openManager(opts);
 async function api(url,body,token=m.session){
  const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
  return {code:r.status,data:await r.json()};
 }
 const routes={'app-build':['app-builder','0.19.0'],'design-review':['ark.design-intelligence','0.15.0'],'image-generate':['ark.image-intelligence.advice','0.1.0'],'image-edit':['ark.image-intelligence.advice','0.1.0'],'artwork':['ark.paint.advice','0.1.0'],'minecraft-modpack':['ark.minecraft-engineering.advice','0.1.0']};
 const view=await api('/api/professional');A.equal(view.code,200);A.equal(view.data.candidates.length,6);
 const route=async kind=>api('/api/professional/route',{kind});
 for(const [kind,[id,version]] of Object.entries(routes)){
  const r=await route(kind);A.equal(r.code,200);const v=r.data;
  A.equal(v.status,'candidate-guidance');A.equal(v.primary.id,id);A.equal(v.primary.version,version);A.equal(v.primary.review,null);A.equal(v.active,false);A.deepEqual(v.executionGrants,[]);A.deepEqual(v.primary.grants,[]);A.deepEqual(v.missing,[]);
  A.equal(v.support.length,kind==='app-build'?1:0);
  if(kind==='app-build')A.equal(v.support[0].id,'ark.design-intelligence');
  const q=await api('/api/professional/read',{hash:v.primary.hash,member:'SKILL.md'});A.equal(q.code,200);A.equal(q.data.text,profiles.find(p=>p.hash===v.primary.hash).read('SKILL.md').toString('utf8').replace(/^\uFEFF/,''));
 }
 for(const body of [{kind:'unknown'},{kind:'__proto__'},{kind:'app-build',path:'x'},{kind:[]}]){
  A.equal((await api('/api/professional/route',body)).code,400);
 }
 A.equal((await api('/api/professional/route',{kind:'app-build'},null)).code,401);
 const issued=await api('/api/client/issue',{});A.equal(issued.code,201);
 A.equal((await api('/api/professional/route',{kind:'app-build'},issued.data.token)).code,401);
 A.equal((await api('/api/professional/read',{hash:profiles[0].hash,member:'../private.txt'})).code,400);
 A.equal((await api('/api/learning/activate',{expectedGeneration:0,hash:profiles[0].hash})).code,400);
 if(process.env.ARK_ROUTING_UI==='1'&&os.freemem()/1048576>=3072){
  const {chromium}=require(cfg.playwright);browser=await chromium.launch({executablePath:cfg.chrome,headless:true,timeout:5000});
  const page=await browser.newPage({viewport:{width:1100,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(m.url);A.equal(await page.locator('#professional-route').count(),0);
  await page.locator('#code').fill(m.session);await page.locator('#connect').click();
  await page.locator('#professional-kind').waitFor({state:'visible'});
  await page.locator('#professional-kind').selectOption('app-build');await page.locator('#professional-route').click();
  await page.locator('[data-route-profile="app-builder"]').waitFor({state:'visible'});
  A((await page.locator('#professional-route-result').textContent()).includes('0.19.0'));
  A.equal(await page.locator('[data-route-profile="ark.design-intelligence"]').count(),1);
  await page.locator('#professional-kind').selectOption('minecraft-modpack');await page.locator('#professional-route').click();
  await page.locator('[data-route-profile="ark.minecraft-engineering.advice"]').click();
  await page.locator('#professional-text').waitFor({state:'visible'});
  A((await page.locator('#professional-text').textContent()).includes('Original version: 0.20.0 experimental'));
  await page.setViewportSize({width:390,height:850});A(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));A.deepEqual(errors,[]);
  if(process.env.ARK_ROUTING_SCREENSHOT)await page.locator('#professional-route-result').screenshot({path:process.env.ARK_ROUTING_SCREENSHOT});
  await browser.close();browser=null;ui=true;
 }
 await m.close();m=null;
 const registry=new LearningRegistry(db);
 try{
  A.equal(registry.db.prepare('SELECT count(*) n FROM candidate_sources').get().n,6);
  A.equal(registry.db.prepare('SELECT count(*) n FROM active').get().n,0);
  A.throws(()=>new ProfessionalCatalog(registry,Array(MAX_PROFILES+1).fill(cfg.professional[0])),/bounded profile/);
  const empty=new ProfessionalCatalog(registry,[]);
  A.equal(empty.route('app-build').status,'unavailable');A.deepEqual(empty.route('app-build').missing,['app-builder','ark.design-intelligence']);
  // Only test-local trusted review: a rejected newer candidate cannot be selected.
  const newer=profiles.find(p=>p.version==='0.19.0');
  registry.review(newer.id,newer.hash,'rejected','a'.repeat(64));
  const catalog=new ProfessionalCatalog(registry,cfg.professional);
  A.equal(catalog.route('app-build').primary.version,'0.4.0');
  A.equal(registry.db.prepare('SELECT count(*) n FROM active').get().n,0);
 }finally{registry.close()}
 m=await openManager(opts);
 const again=await route('app-build');A.equal(again.code,200);A.equal(again.data.primary.version,'0.4.0');A.equal(again.data.active,false);
 console.log(JSON.stringify({result:'PASS',labs:5,candidates:6,routes:Object.keys(routes).length,sourceSnapshots:3,fullBundles:2,scopeDenied:true,rejectedExcluded:true,restart:true,ui,grants:0,active:0}));
});
