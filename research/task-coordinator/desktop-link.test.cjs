'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process'),{once}=require('node:events'),{createInterface}=require('node:readline'),{createHash}=require('node:crypto');
const {openManager}=require('./task-manager.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){const r=await fn();if(r)return r;await wait(100)}throw Error('deadline')}
test('actual Desktop MCP and owner panel share a single manager and scoped lease',async t=>{
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-desktop-link-'))),root=path.join(dir,'root'),home=path.join(dir,'qa-home'),db=path.join(dir,'state.db');
 fs.mkdirSync(root);fs.mkdirSync(path.join(home,'.arkhangel-desktop'),{recursive:true});
 const names=['README.md','REPORT_RECOVERY_QA.md','OWNER_SHELL_QA.md'];
 const expected=names.map(name=>{const b=fs.readFileSync(path.join(__dirname,name));fs.writeFileSync(path.join(root,name),b);return {name,bytes:b.length,sha256:sha(b)}});
 const base=JSON.parse(fs.readFileSync(process.env.ARK_LINK_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
 const helper=base.inventory.helper;
 A.equal(sha(fs.readFileSync(helper)),base.inventory.sha256);
 const p=spawnSync(helper,['--inspect-root'],{input:JSON.stringify({root}),encoding:'utf8',windowsHide:true,timeout:5000});
 A.equal(p.status,0);const {rootPin}=JSON.parse(p.stdout);
 const inventoryConfig={...base.inventory,root,rootPin,names};
 const settings=path.join(home,'.arkhangel-desktop','settings.json');
 function permissions(patch={}){fs.writeFileSync(settings,JSON.stringify({enabled:true,files_read:true,processes:true,confirm_process:false,allowed_roots:[root],...patch}))}
 permissions();
 let m,child,browser,exit;
 async function closeChild(){
  if(!child)return;
  child.stdin.end();let timer;
  const r=await Promise.race([exit,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Desktop EOF timeout')),10000)})]).finally(()=>clearTimeout(timer));
  A.equal(r[0],0);child=null;
 }
 t.after(async()=>{if(browser)await browser.close();if(child){child.stdin.end();await exit}if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 const opts={db,helper:base.helper,approvedHash:base.approvedHash,inventoryConfig,resourceSample:()=>({freeMiB:4096,totalMiB:16384,cpuBusy:20})};
 m=await openManager(opts);A.equal(m.clientSession,null);await m.close();m=null;
 m=await openManager({...opts,clientProvisioning:true});
 A.equal(m.clientSession,null);
 const owner=async(url,body)=>{const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+m.session,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});A(r.ok);return r.json()};
 const status=()=>owner('/api/tasks');
 const grant=await owner('/api/client/issue',{});
 A(/^[a-f0-9]{64}$/.test(grant.token));A.notEqual(grant.token,m.session);
 A.equal(grant.binding.root,root);A.equal(grant.binding.rootPin,rootPin);
 const second=await fetch(m.url+'/api/client/issue',{method:'POST',headers:{Authorization:'Bearer '+m.session,Origin:m.url,'Content-Type':'application/json'},body:'{}'});
 A.equal(second.status,409);
 const requestClient=async(url,body,token=grant.token)=>fetch(m.url+url,{method:'POST',headers:{Authorization:'Bearer '+token,Origin:m.url,'Content-Type':'application/json'},body:JSON.stringify(body)});
 A.equal((await requestClient('/api/resume',{})).status,401);
 A.equal((await requestClient('/api/client',{action:'status'},m.session)).status,401);
 A.equal((await requestClient('/api/client',{action:'inventory',root:'any'})).status,400);
 A.equal((await requestClient('/api/client',{action:'report'})).status,400);
 const exe=process.env.ARK_LINK_DESKTOP;
 A(path.isAbsolute(exe));A.equal(sha(fs.readFileSync(exe)),process.env.ARK_LINK_DESKTOP_SHA);
 const env={USERPROFILE:home};for(const k of ['SystemRoot','WINDIR','SystemDrive','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
 const deny=spawnSync(exe,['mcp-qa-link'],{env,input:'',encoding:'utf8',windowsHide:true,timeout:5000});A.equal(deny.status,2);
 const nested=path.join(root,'nested');fs.mkdirSync(nested);
 for(const wrong of [{ARK_QA_LINK_ROOT:nested},{ARK_QA_LINK_ROOT_PIN:'0'.repeat(64)},{ARK_QA_LINK_GRANT_HASH:'0'.repeat(64)}]){
  const rejected=spawn(exe,['mcp-qa-link'],{env:{...env,ARK_QA_LINK_ORIGIN:m.url,ARK_QA_LINK_TOKEN:grant.token,ARK_QA_LINK_ROOT:root,ARK_QA_LINK_ROOT_PIN:rootPin,ARK_QA_LINK_GRANT_HASH:grant.binding.grantHash,...wrong},stdio:['pipe','ignore','ignore'],windowsHide:true});
  const ended=once(rejected,'exit');rejected.stdin.end();
  let timer;const result=await Promise.race([ended,new Promise((_,fail)=>{timer=setTimeout(()=>{rejected.kill();fail(Error('denial timeout'))},8000)})]).finally(()=>clearTimeout(timer));
  A.equal(result[0],2);
 }
 const std=spawnSync(exe,['mcp'],{env,input:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})+'\n',encoding:'utf8',windowsHide:true,timeout:5000});
 A.equal(std.status,0);A.equal(JSON.parse(std.stdout).result.tools.length,16);
 child=spawn(exe,['mcp-qa-link'],{env:{...env,ARK_QA_LINK_ORIGIN:m.url,ARK_QA_LINK_TOKEN:grant.token,ARK_QA_LINK_ROOT:root,ARK_QA_LINK_ROOT_PIN:rootPin,ARK_QA_LINK_GRANT_HASH:grant.binding.grantHash},stdio:['pipe','pipe','pipe'],windowsHide:true});
 exit=once(child,'exit');child.stderr.resume();child.stdin.on('error',()=>{});
 const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();let seq=0;
 async function rpc(method,params){
  const id=++seq;child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');let timer;
  const x=await Promise.race([lines.next(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Desktop MCP timeout')),8000)})]).finally(()=>clearTimeout(timer));
  A(!x.done);A(!x.value.includes(m.session)&&!x.value.includes(grant.token));const r=JSON.parse(x.value);A.equal(r.id,id);return r;
 }
 async function call(name,args={}){
  const r=await rpc('tools/call',{name,arguments:args});A(!r.error);A.equal(r.result.isError,false,JSON.stringify(r.result));return JSON.parse(r.result.content[0].text);
 }
 async function denied(name,args={}){const r=await rpc('tools/call',{name,arguments:args});A(r.error||r.result.isError)}
 await rpc('initialize',{protocolVersion:'2025-11-25'});
 const list=(await rpc('tools/list',{})).result.tools;A.equal(list.length,5);A(list.some(x=>x.name==='qa_inventory'));
 await denied('run_powershell',{command:'unused'});await denied('status');
 const health=await call('qa_status');A.equal(health.client.configured,true);
 await denied('qa_inventory',{path:'any'});await denied('qa_inventory',[]);
 permissions({confirm_process:true});await denied('qa_inventory');permissions({files_read:false});await denied('qa_tasks');permissions();
 await denied('qa_inventory',{requestId:'invalid'});
 const requestId='0123456789abcdef0123456789abcdef';
 // Discard the first actual HTTP response. The same request through the Go
 // MCP path must resolve the already-created task, not execute a second one.
 const lost=await requestClient('/api/client',{action:'inventory',requestId});A.equal(lost.status,201);await lost.arrayBuffer();
 const first=await call('qa_inventory',{requestId});A.equal(first.reused,true);
 const {id}=first;A.equal(id.length,64);
 const duplicate=await call('qa_inventory',{requestId});A.equal(duplicate.id,id);A.equal(duplicate.reused,true);
 A.equal((await call('qa_tasks')).tasks.length,1);
 const good=await until(async()=> (await call('qa_tasks')).tasks.find(x=>x.id===id&&x.state==='succeeded'));
 A.deepEqual(good.receipt.files,expected);A.equal(good.receipt.rootPin,rootPin);
 A.equal((await status()).tasks.find(x=>x.id===id).receipt.dispatchId,good.receipt.dispatchId);
 await owner('/api/stop',{});
 const own=await owner('/api/tasks',{kind:'native-check'});const pending=await call('qa_inventory');
 await wait(600);A.equal((await status()).tasks.find(x=>x.id===pending.id).waitReason,'owner-paused');
 A(!(await call('qa_tasks')).tasks.some(x=>x.id===own.id));await denied('qa_cancel',{id:own.id});
 let ui=false;
 if(process.env.ARK_LINK_UI==='1'&&os.freemem()/1048576>=3072){
  const {chromium}=require(base.playwright);browser=await chromium.launch({executablePath:base.chrome,headless:true,timeout:5000});
  const page=await browser.newPage({viewport:{width:1100,height:850}});await page.goto(m.url);
  await page.locator('#code').fill(m.session);await page.locator('#connect').click();
  await page.locator('#client-revoke').click();
  await until(async()=> (await status()).health.client.revoked);
  await browser.close();browser=null;ui=true;
 }else await owner('/api/client/revoke',{});
 A.equal((await status()).tasks.find(x=>x.id===pending.id).state,'cancelled');
 A.equal((await status()).tasks.find(x=>x.id===own.id).state,'queued');
 await denied('qa_inventory');await closeChild();
 await owner('/api/resume',{});await until(async()=> (await status()).tasks.find(x=>x.id===own.id&&x.state==='succeeded'));
 console.log(JSON.stringify({result:'PASS',nativeDesktopTools:list.length,verifiedFiles:expected,ownerRevocationUI:ui,sharedTaskId:id}));
});
