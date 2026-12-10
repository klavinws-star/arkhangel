'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomBytes,createHash,createHmac}=require('node:crypto'),{spawn,spawnSync}=require('node:child_process'),{once}=require('node:events'),{DatabaseSync}=require('node:sqlite');
const {openManager}=require('../task-manager.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex'),secret=()=>randomBytes(32).toString('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<120;i++){const x=await fn();if(x)return x;await sleep(100)}throw Error('bounded wait expired')}
test('actual two-Agent owner-ledger chain carries native active inventory stop proof',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_LINK_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-cloud-chain-'))),root=path.join(dir,'root'),home=path.join(dir,'home'),local=path.join(dir,'local'),temp=path.join(dir,'temp'),app=path.join(dir,'appdata');
 for(const d of [root,home,local,temp,app,path.join(home,'.arkhangel-desktop')])fs.mkdirSync(d,{recursive:true});
 const children=[];let manager;
 function child(exe,args,env){const p=spawn(exe,args,{env,windowsHide:true,stdio:['ignore','pipe','pipe']});const ended=once(p,'exit');let output='';p.stdout.on('data',b=>{output=(output+b).slice(-4096)});p.stderr.on('data',()=>{});const entry={p,ended,get output(){return output}};children.push(entry);return entry}
 t.after(async()=>{for(const {p,ended} of children.reverse()){if(p.exitCode===null&&p.signalCode===null)p.kill();await ended}if(manager)await manager.close();fs.rmSync(dir,{recursive:true,force:true})});
 const names=['README.md','REPORT_RECOVERY_QA.md','OWNER_SHELL_QA.md'];
 const expected=names.map(name=>{const b=fs.readFileSync(path.join(__dirname,'..',name));fs.writeFileSync(path.join(root,name),b);return {name,bytes:b.length,sha256:sha(b)}});
 Object.assign(cfg.inventory,{helper:fs.realpathSync.native(process.env.ARK_CANCEL_HELPER),sha256:process.env.ARK_CANCEL_HELPER_SHA,guard:fs.realpathSync.native(process.env.ARK_CANCEL_GUARD),guardSha256:process.env.ARK_CANCEL_GUARD_SHA,guardProtocol:2});
 A.equal(sha(fs.readFileSync(cfg.inventory.helper)),cfg.inventory.sha256);
 A.equal(sha(fs.readFileSync(cfg.inventory.guard)),cfg.inventory.guardSha256);
 const probe=spawnSync(cfg.inventory.helper,['--inspect-root'],{input:JSON.stringify({root}),encoding:'utf8',windowsHide:true,timeout:5000});A.equal(probe.status,0);
 const {rootPin}=JSON.parse(probe.stdout);
 const inventoryConfig={...cfg.inventory,root,rootPin,names};
 // In-process test observer holds only the first real file checkpoint.
 // No HTTP/MCP parameter, fake digest, altered deadline or owner credential.
 let arm=false,checkpoint=null,releaseCheckpoint=()=>{};
 manager=await openManager({db:path.join(dir,'task.db'),helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig,clientProvisioning:true,inventoryObserver:(id,file,index)=>{
  if(arm&&index===0){arm=false;checkpoint={id,file};return new Promise(resolve=>{releaseCheckpoint=resolve})}
 }});
 async function owner(url,body){const r=await fetch(manager.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+manager.session,...(body===undefined?{}:{Origin:manager.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});A(r.ok);return r.json()}
 const grant=await owner('/api/client/issue',{}),grantId=sha(grant.token);
 A.equal(grant.binding.rootPin,rootPin);
 const site=secret(),agentKey=secret(),dbPath=path.join(dir,'relay.db');
 const provision=new DatabaseSync(dbPath);provision.exec("PRAGMA journal_mode=DELETE;PRAGMA synchronous=FULL;PRAGMA user_version=1;CREATE TABLE relay_meta(singleton INTEGER PRIMARY KEY CHECK(singleton=1),owner TEXT NOT NULL,format TEXT NOT NULL CHECK(format='arkhangel-relay-outcomes-1'));CREATE TABLE relay_outcomes(digest TEXT PRIMARY KEY NOT NULL CHECK(length(digest)=64),state TEXT NOT NULL CHECK(state IN ('assigned','settled','unknown'))) WITHOUT ROWID;CREATE INDEX relay_state_idx ON relay_outcomes(state);INSERT INTO relay_meta VALUES(1,'','arkhangel-relay-outcomes-1');");provision.close();
 const env={USERPROFILE:home,HOME:home,LOCALAPPDATA:local,APPDATA:app,TEMP:temp,TMP:temp};
 for(const k of ['SystemRoot','WINDIR','SystemDrive','PATH','PATHEXT','COMSPEC','OS','PROCESSOR_ARCHITECTURE','NUMBER_OF_PROCESSORS'])if(process.env[k])env[k]=process.env[k];
 const relayFile=process.env.ARK_CLOUD_RELAY,agentExe=process.env.ARK_CLOUD_AGENT;
 A.equal(sha(fs.readFileSync(relayFile)),process.env.ARK_CLOUD_RELAY_SHA);A.equal(sha(fs.readFileSync(agentExe)),process.env.ARK_CLOUD_AGENT_SHA);
 const relay=child(process.env.ARK_BUN,[relayFile],{...env,ARKHANGEL_SITE_TOKEN:site,ARKHANGEL_AGENT_TOKEN:agentKey,ARKHANGEL_FULL_CONTROL:'disabled',ARKHANGEL_WRITE_PROPOSALS:'disabled',ARKHANGEL_PARALLEL_LANES:'enabled',ARKHANGEL_MAINTENANCE:'enabled',ARKHANGEL_TASK_LEDGER:'owner',ARKHANGEL_TASK_LINK_QA_GRANT:grantId});
 const port=await until(()=>{if(relay.p.exitCode!==null)throw Error('isolated Relay exited');return /QA_PORT=(\d+)/.exec(relay.output)?.[1]});
 const origin='http://127.0.0.1:'+port;
 // Disposable, randomly signed fixture token exercises the actual existing
 // verifier and scope enforcement. Not a real ChatGPT OAuth exchange.
 function token(scope,sub='owner'){const now=Math.floor(Date.now()/1000),body=Buffer.from(JSON.stringify({type:'access',iss:'http://127.0.0.1',aud:'http://127.0.0.1/mcp',sub,scope,iat:now,exp:now+120})).toString('base64url');return body+'.'+createHmac('sha256','arkhangel-oauth-v1:'+site).update(body).digest('base64url')}
 let seq=0;async function rpc(method,params,auth){const r=await fetch(origin+'/mcp',{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{})},body:JSON.stringify({jsonrpc:'2.0',id:++seq,method,params}),signal:AbortSignal.timeout(26000)});return {code:r.status,body:await r.json()}}
 const access=token('pc:tasks'),read=token('pc:read');
 const list=(await rpc('tools/list',{})).body.result.tools;
 A.equal(list.filter(x=>x.name.startsWith('direct_pc_qa_')).length,3);A(list.filter(x=>x.name.startsWith('direct_pc_qa_')).every(x=>x.securitySchemes[0].scopes[0]==='pc:tasks'));
 const args={grantId,requestId:'0123456789abcdef0123456789abcdef'};
 const call=(name,a,auth=access)=>rpc('tools/call',{name:'direct_pc_qa_'+name,arguments:a},auth);
 A.equal((await rpc('tools/call',{name:'direct_pc_qa_inventory',arguments:args})).code,401);
 A.equal((await call('inventory',args,read)).code,403);
 A.equal((await call('inventory',args,token('pc:tasks','other-owner'))).code,401);
 A.equal((await call('inventory',{...args,grantId:'0'.repeat(64)})).body.error.code,-32602);
 A.equal((await call('inventory',{...args,path:'not allowed'})).body.error.code,-32602);
 // Exercise the existing real Bridge and Desktop in their own temporary
 // profile; task methods still use the narrower owner-manager adapter.
 const bridgeExe=process.env.ARK_CLOUD_BRIDGE,desktopExe=process.env.ARK_CLOUD_DESKTOP;
 A.equal(sha(fs.readFileSync(bridgeExe)),process.env.ARK_CLOUD_BRIDGE_SHA);
 A.equal(sha(fs.readFileSync(desktopExe)),process.env.ARK_CLOUD_DESKTOP_SHA);
 const bridgeKey=secret();fs.writeFileSync(path.join(home,'.arkhangel-desktop','remote-bridge.key'),bridgeKey);
 const listener=require('node:net').createServer();
 await new Promise((resolve,reject)=>{listener.once('error',reject);listener.listen(0,'127.0.0.1',resolve)});
 const bridgePort=listener.address().port;await new Promise(r=>listener.close(r));
 const bridgeOrigin='http://127.0.0.1:'+bridgePort;
 const bridge=child(bridgeExe,['-listen','127.0.0.1:'+bridgePort,'-exe',desktopExe],env);
 const bridgeProbe={jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'status',arguments:{}}};
 await until(async()=>{if(bridge.p.exitCode!==null)throw Error('owned Bridge exited');try{return (await fetch(bridgeOrigin+'/mcp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(bridgeProbe),signal:AbortSignal.timeout(1000)})).status===401}catch{return false}});
 const agentConfig=path.join(home,'agent.json');fs.writeFileSync(agentConfig,JSON.stringify({server_url:origin,agent_token:agentKey,allowed_root:root}));
 const legacy=child(agentExe,['-config',agentConfig,'-local-test','-bridge',bridgeOrigin],env);
 const agent=child(agentExe,['-config',agentConfig,'-local-test','-bridge',bridgeOrigin,'-parallel-lanes','-maintenance-quiescence','-task-owner-ledger','-task-only','-task-link-qa'],{...env,ARK_QA_LINK_ORIGIN:manager.url,ARK_QA_LINK_TOKEN:grant.token,ARK_QA_LINK_ROOT:root,ARK_QA_LINK_ROOT_PIN:rootPin,ARK_QA_LINK_GRANT_HASH:grant.binding.grantHash});
 const diag=async()=>{const r=await fetch(origin+'/api/diagnostics/queue',{headers:{Authorization:'Bearer '+site}});A(r.ok);return r.json()};
 const journalPath=path.join(local,'ArkhangelCloudSupervisor','outcome-journal');
 await until(async()=>{if(agent.p.exitCode!==null)throw Error('isolated Agent exited');return (await diag()).maintenance.taskLinkReady});
 const parse=r=>{A.equal(r.code,200);A(!r.body.error);A.equal(r.body.result.isError,false,JSON.stringify(r.body.result));const envelope=JSON.parse(r.body.result.content[0].text);return JSON.parse(envelope.content[0].text)};
 const normalStatus=()=>rpc('tools/call',{name:'direct_pc_status',arguments:{}},read);
 const normal=await normalStatus();A.equal(normal.code,200);A.equal(normal.body.result.isError,false);A.match(JSON.stringify(normal.body.result),/0\.4\.4-rc\.1/);
 A.equal((await rpc('tools/call',{name:'direct_pc_status',arguments:{}},access)).code,403);
 const started=performance.now();
 const first=parse(await call('inventory',args));A.equal(first.accepted,true);A.equal(first.reused,false);A.equal(first.grantId,grantId);A.equal(first.requestId,args.requestId);
 const repeat=parse(await call('inventory',args));A.equal(repeat.id,first.id);A.equal(repeat.reused,true);
 const good=await until(async()=>{const d=await owner('/api/tasks');return d.tasks.find(x=>x.id===first.id&&x.state==='succeeded')});
 A.deepEqual(good.receipt.files,expected);A.equal(good.receipt.rootPin,rootPin);
 const observed=parse(await call('tasks',{grantId}));A.equal(observed.tasks.length,1);A.deepEqual(observed.tasks[0].receipt,good.receipt);
 const elapsed=Math.round(performance.now()-started);
 arm=true;
 const active=parse(await call('inventory',{grantId,requestId:'a'.repeat(32)}));
 const cp=await until(()=>checkpoint);
 A.equal(cp.id,active.id);A.deepEqual(cp.file,expected[0]);
 const beforeCancel=parse(await call('tasks',{grantId})).tasks.find(x=>x.id===active.id);
 A.equal(beforeCancel.state,'running');A.equal(beforeCancel.receipt,null);
 try{
  const request=parse(await call('cancel',{grantId,id:active.id}));
  A.deepEqual(request,{grantId,id:active.id,state:'cancel_requested',outcome:'requested',cancellationRequested:true});
  const stopped=await until(async()=>{const x=parse(await call('tasks',{grantId})).tasks.find(x=>x.id===active.id);return x.state==='cancelled'&&x});
  const local=(await owner('/api/tasks')).tasks.find(x=>x.id===active.id);
  A.deepEqual(stopped.receipt,local.receipt);
  A.equal(stopped.receipt.executionStopped,true);A.equal(stopped.receipt.outcome,'cancelled');A.equal(stopped.receipt.effect,'read-only-inventory-discarded');
  A.equal(stopped.receipt.rootPin,rootPin);A.equal(stopped.receipt.proof.guardProtocol,2);A.equal(stopped.receipt.proof.treeEmpty,true);A.equal(stopped.receipt.proof.rootExited,true);A(stopped.receipt.proof.activeBefore>0);A.equal(stopped.receipt.proof.filesRead,1);
  A(!Object.hasOwn(stopped.receipt,'files'));
  A.deepEqual(parse(await call('cancel',{grantId,id:active.id})),{grantId,id:active.id,state:'cancelled',outcome:'already_cancelled',cancellationRequested:false});
  for(const f of expected)A.equal(sha(fs.readFileSync(path.join(root,f.name))),f.sha256);
  console.log(JSON.stringify({activeStop:true,receiptMatches:true,proof:stopped.receipt.proof,checkpoint:cp.file.name}));
 }finally{releaseCheckpoint()}
 const following=parse(await call('inventory',{grantId,requestId:'b'.repeat(32)}));
 const next=await until(async()=>{const x=parse(await call('tasks',{grantId})).tasks.find(x=>x.id===following.id);return x.state==='succeeded'&&x});
 A.deepEqual(next.receipt.files,expected);
 await owner('/api/stop',{});
 const foreign=await owner('/api/tasks',{kind:'native-check'});
 const second=parse(await call('inventory',{grantId,requestId:'fedcba9876543210fedcba9876543210'}));
 A.notEqual(second.id,first.id);
 A.deepEqual(parse(await call('cancel',{grantId,id:first.id})),{grantId,id:first.id,cancellationRequested:false,state:'succeeded',outcome:'already_finished'});
 A.deepEqual(parse(await call('cancel',{grantId,id:second.id})),{grantId,id:second.id,cancellationRequested:true,state:'cancelled',outcome:'requested'});
 A.deepEqual(parse(await call('cancel',{grantId,id:second.id})),{grantId,id:second.id,cancellationRequested:false,state:'cancelled',outcome:'already_cancelled'});
 const scope=parse(await call('tasks',{grantId}));A.equal(scope.tasks.length,4);A(!scope.tasks.some(x=>x.id===foreign.id));
 A.equal(scope.tasks.find(x=>x.id===second.id).state,'cancelled');
 const ownerRows=(await owner('/api/tasks')).tasks;A.equal(ownerRows.find(x=>x.id===foreign.id).state,'queued');
 function relayRows(){const db=new DatabaseSync(dbPath,{readOnly:true});try{return db.prepare('SELECT digest,state FROM relay_outcomes').all()}finally{db.close()}}
 A.equal(relayRows().length,0);
 // No generic site execution route for the task tools.
 const generic=await fetch(origin+'/api/execute',{method:'POST',headers:{Authorization:'Bearer '+site,'Content-Type':'application/json'},body:JSON.stringify({name:'qa_inventory',arguments:args})});A.equal(generic.status,400);
 // A failed control acknowledgement is kept unknown, while the still-valid
 // grant may read its tasks on the explicitly negotiated read lane.
 const refused=await call('cancel',{grantId,id:'0'.repeat(64)});
 A.equal(refused.body.result.isError,true);
 A.equal(relayRows().length,0);
 const before=relayRows().map(r=>({...r}));
 const recovery=parse(await call('tasks',{grantId}));
 A.deepEqual(recovery.tasks,scope.tasks);
 const stillOnline=await normalStatus();A.equal(stillOnline.body.result.isError,false);A.match(JSON.stringify(stillOnline.body.result),/0\.4\.4-rc\.1/);
 A.deepEqual(relayRows().map(r=>({...r})),before);
 A.equal((await owner('/api/tasks')).tasks.length,5);

 await owner('/api/client/revoke',{});
 A.equal((await call('tasks',{grantId})).body.result.isError,true);
 A.equal((await call('inventory',{grantId,requestId:'1'.repeat(32)})).body.result.isError,true);
 A.equal(relayRows().length,0);
 A.equal((await owner('/api/tasks')).tasks.length,5);
 A.equal((await normalStatus()).body.result.isError,false);
 A.equal(legacy.p.exitCode,null);
 console.log(JSON.stringify({result:'PASS Windows owner ledger without a Relay volume',verifiedFiles:expected.length,inventoryAndReadbackMs:elapsed,localTasks:4,relayRows:0,revokedReadDenied:true,realChatGPTRegistration:false,activeStopReceipt:true,nextInventoryVerified:true}));
});
