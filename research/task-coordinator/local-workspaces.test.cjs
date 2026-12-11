'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{createHash,randomBytes}=require('node:crypto');
const {openManager}=require('./task-manager.cjs'),{provision,validateRegistry}=require('./local-workspaces.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms)),sha=b=>createHash('sha256').update(b).digest('hex'),rid=()=>randomBytes(16).toString('hex');
test('registered projects use separate guarded queues, durable real receipts and bounded export',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_WORKSPACE_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-projects-'))),db=path.join(dir,'state.db');
 const roots=['first','second'].map(x=>path.join(dir,x));roots.forEach(x=>fs.mkdirSync(x));
 const bytes=['first project content','second project content'];roots.forEach((x,i)=>fs.writeFileSync(path.join(x,'README.md'),bytes[i]));
 const projects=roots.map((root,i)=>provision({id:['first','second'][i],label:['First project','Second project'][i],root,names:['README.md']},cfg.inventory));
 A.throws(()=>validateRegistry([projects[0],{...projects[0],id:'alias'}],cfg.inventory),/overlapping/);
 A.throws(()=>validateRegistry([{...projects[0],names:['../outside']}],cfg.inventory),/invalid input/);
 let m,browser,releaseHold,held=null;let hold=new Promise(r=>releaseHold=r);
 t.after(async()=>{releaseHold();if(browser)await browser.close();if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 const base={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,localWorkspaces:projects,resourceSample:()=>({freeMiB:4096,totalMiB:16384,cpuBusy:20}),inventoryObserver:id=>id===held?hold:undefined};
 await A.rejects(openManager({...base,clientProvisioning:true}),/workspaces require local-only/);
 m=await openManager(base);
 async function api(url,body,credential=m.session,origin=m.url){
  const res=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{...(credential?{Authorization:'Bearer '+credential}:{}),...(body===undefined?{}:{Origin:origin,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
  return {code:res.status,data:await res.json()}
 }
 async function wait(fn){for(let i=0;i<60;i++){const x=await fn();if(x)return x;await delay(50)}throw Error('deadline')}
 const rows=async()=> (await api('/api/tasks')).data.tasks;
 const task=async id=>(await rows()).find(t=>t.id===id);
 const enqueue=(id,requestId=rid())=>api('/api/local/workspaces/inventory',{id,requestId});
 A.equal((await api('/api/local/workspaces')).data.items.length,2);
 A.equal((await api('/api/local/workspaces',undefined,null)).code,401);
 A.equal((await api('/api/local/workspaces/inventory',{id:'first',requestId:rid()},null)).code,401);
 A.equal((await api('/api/local/workspaces/inventory',{id:'first',requestId:rid()},m.session,'http://example.org')).code,403);
 A.equal((await api('/api/local/workspaces/inventory',{id:'first',requestId:rid(),path:roots[0]})).code,400);
 A.equal((await enqueue('unknown')).code,400);
 // Pause explicitly; observe scheduler with one held real native checkpoint.
 await api('/api/stop',{});
 const req=rid(),a=await enqueue('first',req);A.equal(a.code,201);held=a.data.id;
 const repeat=await enqueue('first',req);A.equal(repeat.code,200);A.equal(repeat.data.id,held);
 const b=await enqueue('first'),c=await enqueue('second');A.equal(b.code,201);A.equal(c.code,201);
 await delay(1100);await api('/api/resume',{});
 const other=await wait(async()=>{const x=await task(c.data.id);return x.state==='succeeded'?x:null});
 A.equal(other.receipt.files[0].sha256,sha(bytes[1]));
 A.equal((await task(held)).state,'running');A.equal((await task(b.data.id)).state,'queued');
 releaseHold();await wait(async()=>{const x=await task(b.data.id);return x.state==='succeeded'?x:null});
 const done=await task(held);A.equal(done.state,'succeeded');A.equal(done.receipt.files[0].sha256,sha(bytes[0]));A.equal(done.receipt.rootPin,projects[0].rootPin);
 A.equal((await rows()).length,3);A.equal((await task(b.data.id)).receipt.files[0].sha256,sha(bytes[0]));
 let ui=false;
 if(process.env.ARK_WORKSPACE_UI==='1'&&os.freemem()/1048576>=3072){
  const {chromium}=require(cfg.playwright);browser=await chromium.launch({executablePath:cfg.chrome,headless:true,timeout:10000});
  const page=await browser.newPage({viewport:{width:1100,height:850},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(m.url);A(!(await page.locator('#local-workspaces').isVisible()));
  await page.locator('#code').fill(m.session);await page.locator('#connect').click();
  await page.locator('[data-workspace-id="first"]').waitFor();await page.locator('#workspace-filter').selectOption('first');
  await page.waitForFunction(()=>[...document.querySelectorAll('#tasks article[data-workspace]')].filter(e=>!e.hidden).length===2);
  const event=page.waitForEvent('download');await page.locator('[data-receipt-id="'+held+'"]').click();const dl=await event;
  const downloaded=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));A.deepEqual(downloaded.receipt,done.receipt);A.equal(downloaded.workspace,'first');
  if(process.env.ARK_WORKSPACE_SCREENSHOT)await page.locator('#local-workspaces').screenshot({path:process.env.ARK_WORKSPACE_SCREENSHOT});
  await page.locator('[data-workspace-id="second"]').click();await page.waitForFunction(()=>document.querySelector('#workspace-result').textContent.includes('Задача зарегистрирована'));
  await wait(async()=>{const r=await rows();return r.length===4&&r.every(x=>x.state==='succeeded')});
  A.deepEqual(errors,[]);await browser.close();browser=null;ui=true;
 }
 const saved=await rows();await m.close();m=null;
 m=await openManager(base);A.deepEqual((await rows()).map(t=>[t.id,t.state,t.receipt]),saved.map(t=>[t.id,t.state,t.receipt]));
 A.equal((await enqueue('first',req)).code,200);
 await m.close();m=null;
 fs.renameSync(roots[0],roots[0]+'-old');fs.mkdirSync(roots[0]);fs.writeFileSync(path.join(roots[0],'README.md'),'replacement');
 m=await openManager(base);await api('/api/resume',{});const bad=await enqueue('first');
 const denied=await wait(async()=>{const x=await task(bad.data.id);return x.needsReview?x:null});
 A.equal(denied.receipt,null);A.equal(fs.readFileSync(path.join(roots[0],'README.md'),'utf8'),'replacement');
 const still=await enqueue('second');await wait(async()=>{const x=await task(still.data.id);return x.state==='succeeded'?x:null});
 A.equal((await task(still.data.id)).receipt.files[0].sha256,sha(bytes[1]));
 A.equal(fs.readFileSync(path.join(roots[1],'README.md'),'utf8'),bytes[1]);
 console.log(JSON.stringify({result:'PASS',projects:2,parallelDistinctRoot:true,sameRootSerialized:true,retryIdempotent:true,ownerOnly:true,rootReplacementDenied:true,unrelatedProjectContinues:true,restart:true,browser:ui,sourceUnmodified:true}));
});
