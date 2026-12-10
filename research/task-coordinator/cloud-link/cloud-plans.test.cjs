'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomBytes,createHash,createHmac}=require('node:crypto'),{spawn,spawnSync}=require('node:child_process'),{once}=require('node:events'),{DatabaseSync}=require('node:sqlite');
const {openManager}=require('../task-manager.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex'),secret=()=>randomBytes(32).toString('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<120;i++){const x=await fn();if(x)return x;await sleep(100)}throw Error('bounded wait expired')}
test('actual owner-ledger MCP plan proposal and receipt transport',async t=>{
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
 const disabledAgent=process.env.ARK_PLAN_AGENT_DISABLED==='1',disabledRelay=process.env.ARK_PLAN_RELAY_DISABLED==='1',browserPlan=process.env.ARK_PLAN_BROWSER==='1';
 const professional=browserPlan?JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8')):null;
 if(browserPlan){A(os.freemem()/1048576>=3072,'browser reserve');process.env.PLAYWRIGHT_CORE=professional.playwright;process.env.CHROME_EXE=professional.chrome}
 manager=await openManager({db:path.join(dir,'task.db'),helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig,clientProvisioning:true,allowWorkPlans:true,allowClientPlanProposals:true,...(browserPlan?{professionalConfig:professional.professional,allowAppReview:true}:{})});
 async function owner(url,body){const r=await fetch(manager.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+manager.session,...(body===undefined?{}:{Origin:manager.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});A(r.ok);return r.json()}
 const grant=await owner('/api/client/issue',{}),grantId=sha(grant.token);
 A.equal(grant.binding.rootPin,rootPin);
 const site=secret(),agentKey=secret(),dbPath=path.join(dir,'relay.db');
 const provision=new DatabaseSync(dbPath);provision.exec("PRAGMA journal_mode=DELETE;PRAGMA synchronous=FULL;PRAGMA user_version=1;CREATE TABLE relay_meta(singleton INTEGER PRIMARY KEY CHECK(singleton=1),owner TEXT NOT NULL,format TEXT NOT NULL CHECK(format='arkhangel-relay-outcomes-1'));CREATE TABLE relay_outcomes(digest TEXT PRIMARY KEY NOT NULL CHECK(length(digest)=64),state TEXT NOT NULL CHECK(state IN ('assigned','settled','unknown'))) WITHOUT ROWID;CREATE INDEX relay_state_idx ON relay_outcomes(state);INSERT INTO relay_meta VALUES(1,'','arkhangel-relay-outcomes-1');");provision.close();
 const env={USERPROFILE:home,HOME:home,LOCALAPPDATA:local,APPDATA:app,TEMP:temp,TMP:temp};
 for(const k of ['SystemRoot','WINDIR','SystemDrive','PATH','PATHEXT','COMSPEC','OS','PROCESSOR_ARCHITECTURE','NUMBER_OF_PROCESSORS'])if(process.env[k])env[k]=process.env[k];
 const relayFile=process.env.ARK_CLOUD_RELAY,agentExe=process.env.ARK_CLOUD_AGENT;
 A.equal(sha(fs.readFileSync(relayFile)),process.env.ARK_CLOUD_RELAY_SHA);A.equal(sha(fs.readFileSync(agentExe)),process.env.ARK_CLOUD_AGENT_SHA);
 // Optional partial-cutover regression: old Relay and a rotated fixture grant.
 // Only disposable credentials and localhost are used; never read live variables.
 if(process.env.ARK_CUTOVER_OLD_RELAY){
  const oldRelay=process.env.ARK_CUTOVER_OLD_RELAY;
  A.equal(sha(fs.readFileSync(oldRelay)),process.env.ARK_CUTOVER_OLD_RELAY_SHA);
  const staleGrant=secret();A.notEqual(staleGrant,grantId);
  const prior=child(process.env.ARK_BUN,[oldRelay],{...env,ARKHANGEL_SITE_TOKEN:site,ARKHANGEL_AGENT_TOKEN:agentKey,ARKHANGEL_FULL_CONTROL:'disabled',ARKHANGEL_WRITE_PROPOSALS:'disabled',ARKHANGEL_PARALLEL_LANES:'enabled',ARKHANGEL_MAINTENANCE:'enabled',ARKHANGEL_TASK_LEDGER:'owner',ARKHANGEL_TASK_LINK_QA_GRANT:staleGrant});
  const priorPort=await until(()=>{if(prior.p.exitCode!==null)throw Error('old fixture Relay exited');return /QA_PORT=(\d+)/.exec(prior.output)?.[1]});
  const priorOrigin='http://127.0.0.1:'+priorPort;
  const params=new URLSearchParams({lane:'control',slot:'3',session:randomBytes(16).toString('hex'),taskRead:'1',taskCancel:'2',taskOwnerLedger:'1',taskOnly:'1',taskPlan:'1'});
  const poll=id=>{params.set('taskLink',id);return fetch(priorOrigin+'/api/agent/next?'+params,{headers:{Authorization:'Bearer '+agentKey},signal:AbortSignal.timeout(6000)})};
  const denied=await poll(grantId);A.equal(denied.status,403);A.match(JSON.stringify(await denied.json()),/Scoped task agent authorization required/);
  const matching=poll(staleGrant).catch(()=>null);
  await until(async()=>{const r=await fetch(priorOrigin+'/api/diagnostics/queue',{headers:{Authorization:'Bearer '+site}});A(r.ok);return (await r.json()).maintenance.taskLinkReady});
  prior.p.kill();await prior.ended;await matching;
  console.log('PASS old Relay: identical task-only poll denied after grant rotation, accepted with its configured fixture grant');
 }
 const relay=child(process.env.ARK_BUN,[relayFile],{...env,ARKHANGEL_SITE_TOKEN:site,ARKHANGEL_AGENT_TOKEN:agentKey,ARKHANGEL_FULL_CONTROL:'disabled',ARKHANGEL_WRITE_PROPOSALS:'disabled',ARKHANGEL_PARALLEL_LANES:'enabled',ARKHANGEL_MAINTENANCE:'enabled',ARKHANGEL_TASK_LEDGER:'owner',ARKHANGEL_TASK_LINK_QA_GRANT:grantId,...(disabledRelay?{}:{ARKHANGEL_TASK_PLANS:'enabled'})});
 const port=await until(()=>{if(relay.p.exitCode!==null)throw Error('isolated Relay exited');return /QA_PORT=(\d+)/.exec(relay.output)?.[1]});
 const origin='http://127.0.0.1:'+port;
 // Disposable, randomly signed fixture token exercises the actual existing
 // verifier and scope enforcement. Not a real ChatGPT OAuth exchange.
 function token(scope,sub='owner'){const now=Math.floor(Date.now()/1000),body=Buffer.from(JSON.stringify({type:'access',iss:'http://127.0.0.1',aud:'http://127.0.0.1/mcp',sub,scope,iat:now,exp:now+120})).toString('base64url');return body+'.'+createHmac('sha256','arkhangel-oauth-v1:'+site).update(body).digest('base64url')}
 let seq=0;async function rpc(method,params,auth){const r=await fetch(origin+'/mcp',{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{})},body:JSON.stringify({jsonrpc:'2.0',id:++seq,method,params}),signal:AbortSignal.timeout(26000)});return {code:r.status,body:await r.json()}}
 const access=token('pc:tasks'),read=token('pc:read');
 const list=(await rpc('tools/list',{})).body.result.tools;
 A.equal(list.filter(x=>x.name.startsWith('direct_pc_qa_')).length,disabledRelay?3:5);A(list.filter(x=>x.name.startsWith('direct_pc_qa_')).every(x=>x.securitySchemes[0].scopes[0]==='pc:tasks'));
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
 const agent=child(agentExe,['-config',agentConfig,'-local-test','-bridge',bridgeOrigin,'-parallel-lanes','-maintenance-quiescence','-task-owner-ledger','-task-only','-task-link-qa',...(disabledAgent?[]:['-task-plan-proposals'])],{...env,ARK_QA_LINK_ORIGIN:manager.url,ARK_QA_LINK_TOKEN:grant.token,ARK_QA_LINK_ROOT:root,ARK_QA_LINK_ROOT_PIN:rootPin,ARK_QA_LINK_GRANT_HASH:grant.binding.grantHash});
 const diag=async()=>{const r=await fetch(origin+'/api/diagnostics/queue',{headers:{Authorization:'Bearer '+site}});A(r.ok);return r.json()};
 const journalPath=path.join(local,'ArkhangelCloudSupervisor','outcome-journal');
 await until(async()=>{if(agent.p.exitCode!==null)throw Error('isolated Agent exited');return (await diag()).maintenance.taskLinkReady});
 const parse=r=>{A.equal(r.code,200);A(!r.body.error);A.equal(r.body.result.isError,false,JSON.stringify(r.body.result));const envelope=JSON.parse(r.body.result.content[0].text);return JSON.parse(envelope.content[0].text)};
 const normalStatus=()=>rpc('tools/call',{name:'direct_pc_status',arguments:{}},read);
 const normal=await normalStatus();A.equal(normal.code,200);A.equal(normal.body.result.isError,false);A.match(JSON.stringify(normal.body.result),/0\.4\.4-rc\.1/);
 A.equal((await rpc('tools/call',{name:'direct_pc_status',arguments:{}},access)).code,403);

 // Existing ordinary status and inventory remain usable with/without plan capability.
 const prior=parse(await call('inventory',args));
 const good=await until(async()=>{const r=parse(await call('tasks',{grantId}));return r.tasks.find(x=>x.id===prior.id&&x.state==='succeeded')});
 A.deepEqual(good.receipt.files,expected);
 const proposal={grantId,requestId:'a'.repeat(32),goal:browserPlan?'Verify engineering documents and audit the owner panel':'Verify stable engineering files with two ordered inventories',budgetMs:120000,steps:[{step:'first',kind:'file-inventory',after:[]},{step:'second',kind:browserPlan?'app-review':'file-inventory',after:['first']}]};
 if(disabledRelay||disabledAgent){
  const r=await call('plan_propose',proposal);
  A(r.body.error||r.body.result?.isError===true);A.equal((await owner('/api/tasks')).tasks.length,1);A.equal((await owner('/api/plan-proposals')).proposals.length,0);
  A.equal((await normalStatus()).body.result.isError,false);
  console.log(JSON.stringify({result:'PASS plans disabled or not negotiated',disabledRelay,disabledAgent,ordinaryStatus:true,inventoryVerified:true}));return;
 }
 const listPlans=async()=>parse(await call('plan_list',{grantId})).planResult.proposals;
 A.deepEqual(await listPlans(),[]);
 A.equal((await rpc('tools/call',{name:'direct_pc_qa_plan_propose',arguments:proposal})).code,401);
 A.equal((await call('plan_propose',proposal,read)).code,403);
 A.equal((await call('plan_propose',{...proposal,grantId:'0'.repeat(64)})).body.error.code,-32602);
 for(const bad of [{...proposal,path:'no'},{...proposal,budgetMs:9999},{...proposal,steps:[{step:'a',kind:'native-check',after:[]}]},{...proposal,steps:[{step:'a',kind:'file-inventory',after:['later']}]},{...proposal,steps:[{step:'a',kind:'file-inventory',after:[],command:'no'}]}]){
  A.equal((await call('plan_propose',bad)).body.error.code,-32602);
 }
 A((await call('plan_approve',{grantId,id:'0'.repeat(32)})).body.error);
 const generic=await fetch(origin+'/api/execute',{method:'POST',headers:{Authorization:'Bearer '+site,'Content-Type':'application/json'},body:JSON.stringify({name:'qa_plan_propose',arguments:proposal})});A.equal(generic.status,400);
 const p=parse(await call('plan_propose',proposal)).planResult;
 A.equal(p.status,'pending');A.equal(p.result,null);
 A.equal((await owner('/api/tasks')).tasks.length,1);
 A.deepEqual(parse(await call('plan_propose',proposal)).planResult,p);
 A.equal((await call('plan_propose',{...proposal,goal:'Changed'})).body.result.isError,true);
 A.deepEqual(await listPlans(),[p]);
 const ownerProposal=(await owner('/api/plan-proposals')).proposals[0];A.deepEqual(ownerProposal,p);
 const accepted=await owner('/api/plan-proposals/decide',{id:p.id,digest:p.digest,decision:'approve'});
 A.equal(accepted.status,'approved');

 const final=await until(async()=>{const x=(await listPlans()).find(x=>x.id===p.id);return x.result?.state==='succeeded'&&x});
 A.equal(final.result.approval.digest,p.digest);A.equal(final.result.approval.source,'scoped-owner-confirmed-v1');
 A.deepEqual(final.result.steps[0].receipt.files,expected);
 if(browserPlan){A.equal(final.result.steps[1].receipt.checks.length,10);A(final.result.steps[1].receipt.checks.every(c=>c.pass))}else A.deepEqual(final.result.steps[1].receipt.files,expected);
 A.deepEqual(final,(await owner('/api/plan-proposals')).proposals[0]);
 A.deepEqual(parse(await call('plan_propose',proposal)).planResult,final);
 const rows=(await owner('/api/tasks')).tasks,first=rows.find(x=>x.id===final.result.steps[0].taskId),second=rows.find(x=>x.id===final.result.steps[1].taskId);
 A.equal(rows.length,3);A(first.history.find(x=>x.state==='succeeded').at<=second.history.find(x=>x.state==='running').at);
 const refused=parse(await call('plan_propose',{...proposal,requestId:'b'.repeat(32)})).planResult;
 A.equal((await owner('/api/plan-proposals/decide',{id:refused.id,digest:refused.digest,decision:'reject'})).status,'rejected');
 A.equal((await listPlans()).find(x=>x.id===refused.id).result,null);
 await owner('/api/stop',{});
 const foreign=await owner('/api/plans',{id:'f'.repeat(32),goal:'Independent owner work',budgetMs:120000,steps:[{step:'foreign',kind:'file-inventory',after:[]}]});
 const queued=parse(await call('plan_propose',{...proposal,requestId:'c'.repeat(32)})).planResult;
 await owner('/api/plan-proposals/decide',{id:queued.id,digest:queued.digest,decision:'approve'});
 A(!(await listPlans()).some(x=>x.id===foreign.id));
 A.equal(parse(await call('tasks',{grantId})).tasks.length,1);
 await owner('/api/client/revoke',{});
 // Relay still knows the old grant/session, but the local manager has revoked it.
 // A real scoped read reproduces the generic error seen during a partial cutover.
 const staleRead=await call('tasks',{grantId});
 A.equal(staleRead.body.result.isError,true);
 A.match(JSON.stringify(staleRead.body.result),/Local bridge request failed/);
 console.log('PASS stale manager binding reproduces live generic scoped-read error');
 A.equal((await call('plan_list',{grantId})).body.result.isError,true);
 const ownerProposals=(await owner('/api/plan-proposals')).proposals;
 A(ownerProposals.find(x=>x.id===queued.id).result.steps.every(x=>x.state==='cancelled'));
 A.equal((await owner('/api/plans')).plans.find(x=>x.id===foreign.id).steps[0].state,'queued');
 A.equal((await normalStatus()).body.result.isError,false);
 console.log(JSON.stringify({result:'PASS actual isolated owner-ledger MCP plans',toolCount:5,verifiedFiles:expected.length,orderedInventories:browserPlan?1:2,auditChecks:browserPlan?10:0,exactConsent:true,ownerReceiptsMatch:true,scopeDenied:true,revokeStopsOwnOnly:true,ordinaryStatus:true,realChatGPTRegistration:false}));
});
