'use strict';
// Local owner-visible QA panel. No arbitrary commands, paths or model endpoint.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {randomBytes,timingSafeEqual}=require('node:crypto');
const {Coordinator}=require('./coordinator.cjs');
const {runFixture}=require('./native-bridge.cjs');
const {runPaint}=require('./paint-runner.cjs');
const {Admission}=require('./admission.cjs');
const {taskTiming}=require('./task-timing.cjs');
const {runInventory,validateConfig,configHash}=require('./inventory-runner.cjs');
const BASE_CATALOG=Object.freeze({
 'paint-fixture':Object.freeze({resource:'browser:offline',title:'Offline Paint',skill:'arkhangel.paint-fixture 0.1.0',workspace:'browser-offline'}),
 'native-check':Object.freeze({mode:'normal',deadlineMs:2000,resource:'native:fixture',title:'Native verification'}),
 'native-timeout':Object.freeze({mode:'tree',deadlineMs:3000,resource:'native:fixture',title:'Owned tree / timeout'}),
 'native-cancel':Object.freeze({mode:'tree',deadlineMs:9000,resource:'native:fixture',title:'Owned tree / cancellation'})
});
async function openManager({db,helper,approvedHash,port=0,resourceSample,inventoryConfig,clientEnabled=false,clientProvisioning=false,professionalConfig=[],allowAppReview=false,allowWorkPlans=false,allowClientPlanProposals=false,localBackupDirectory,localWorkspaces,localEditor,projectTree,reviewExecutor,inventoryObserver}){
 if(!path.isAbsolute(helper)||!(/^[a-f0-9]{64}$/.test(approvedHash)))throw Error('reviewed absolute helper required');
 if(!path.isAbsolute(db))throw Error('absolute QA database required');
 const inventory=inventoryConfig===undefined?null:validateConfig(inventoryConfig);
 if(typeof clientEnabled!=='boolean'||typeof clientProvisioning!=='boolean'||((clientEnabled||clientProvisioning)&&(!inventory?.rootPin||!inventory?.guard)))throw Error('explicit guarded client grant required');
 if(inventoryObserver!==undefined&&(!inventory||inventory.guardProtocol!==2||typeof inventoryObserver!=='function'))throw Error('trusted inventory observer requires guard v2');
 if(typeof allowClientPlanProposals!=='boolean'||allowClientPlanProposals&&(!allowWorkPlans||!(clientProvisioning||clientEnabled)))throw Error('explicit owner plan proposal opt-in required');
 if(typeof allowAppReview!=='boolean'||typeof allowWorkPlans!=='boolean')throw Error('explicit professional task opt-in required');
 let CATALOG=Object.freeze({...BASE_CATALOG,...(inventory?{'file-inventory':Object.freeze({title:inventory.rootPin?'Pinned file inventory':'File inventory (legacy QA)',workspace:inventory.rootPin?'pinned-read-only':'registered-read-only',resources:Object.freeze(['fs:qa-inventory','inventory:'+configHash(inventory)])})}:{})});
 const workspaceRegistry=require("./local-workspaces.cjs");
 if(localWorkspaces!==undefined&&(clientEnabled||clientProvisioning||allowClientPlanProposals))throw Error("workspaces require local-only manager");
 const projects=workspaceRegistry.validateRegistry(localWorkspaces,inventory);
 const projectFor=t=>workspaceRegistry.match(projects,t);
 const resourcesFor=kind=>Object.hasOwn(CATALOG,kind)?(CATALOG[kind].resources||[CATALOG[kind].resource]):null;
 const matches=t=>!!projectFor(t)||JSON.stringify(typeof t.resources==='string'?JSON.parse(t.resources):t.resources)===JSON.stringify(resourcesFor(t.kind));
 const html=fs.readFileSync(path.join(__dirname,'task-manager.html'));
 const js=fs.readFileSync(path.join(__dirname,'task-manager-ui.js'));
 if(localBackupDirectory!==undefined&&(clientEnabled||clientProvisioning||allowClientPlanProposals))throw Error('backup requires local-only manager');
 const backups=require('./local-backup.cjs').createLocalBackup({directory:localBackupDirectory,db});
 const editModule=require('./local-editor.cjs');
 if(localEditor!==undefined){if(clientEnabled||clientProvisioning||allowClientPlanProposals)throw Error('editor requires local-only manager');editModule.validateScope(localEditor,[inventory?.root,...projects.map(p=>p.config.root),...professionalConfig.map(p=>p.root),localBackupDirectory,db,helper])}
 if(projectTree!==undefined&&!localEditor)throw Error('project tree requires local editor');
 const release=require('./owner-lease.cjs').acquireOwner(db);
 let c,learning,professional,editor;
 try{c=new Coordinator(db,{maxActive:2});learning=new (require('./owner-learning.cjs').OwnerLearning)(db,c);professional=new (require('./professional-catalog.cjs').ProfessionalCatalog)(learning.r,professionalConfig);editor=editModule.createLocalEditor(c,localEditor,projectTree)}catch(e){learning?.close();c?.close();release();throw e}
 const appReview=require('./app-review-runner.cjs');
 const reviewAccess=require('./review-access.cjs').createReviewAccess(c);
 const executeReview=reviewExecutor??appReview.runAppReview;
 const review=allowAppReview?appReview.reviewSpec(professional,html,js):null;
 if(allowAppReview&&!review){learning.close();c.close();release();throw Error('pinned App Builder reference unavailable')}
 if(review)CATALOG=Object.freeze({...CATALOG,'app-review':Object.freeze({title:'Application review / App Builder',skill:'app-builder 0.4.0 (candidate evaluation)',workspace:'local read-only browser',resources:Object.freeze(['app-review:'+review.binding,'browser:offline'])})});
 const admission=new Admission({sample:resourceSample});
 const activeKinds=()=>[...active.keys()].map(id=>c.get(id).kind);
 const session=randomBytes(32).toString('hex'),active=new Map(),faults=new Set();
 let enabled=false,closing=false,stopping=false,pausedByOwner=c.db.prepare("SELECT count(*) n FROM tasks").get().n>0;
 const needsReview=t=>faults.has(t.id)||(['running','cancel_requested','uncertain'].includes(t.state)&&!active.has(t.id));
 let plans;
 try{plans=new (require('./work-plans.cjs').WorkPlans)(c,kind=>kind==='file-inventory'&&(!inventory?.rootPin||!inventory?.guard)?null:resourcesFor(kind),{enabled:allowWorkPlans,needsReview})}
 catch(e){learning.close();c.close();release();throw e}
 const list=()=>c.db.prepare('SELECT id,kind,resources,state,result,created FROM tasks ORDER BY created DESC,rowid DESC LIMIT 200').all().map(t=>({...t,resources:JSON.parse(t.resources),title:CATALOG[t.kind]?.title||t.kind,skill:CATALOG[t.kind]?.skill||null,workspace:workspaceRegistry.idFrom(t)||CATALOG[t.kind]?.workspace||'native-fixture',needsReview:faults.has(t.id)||(['running','cancel_requested','uncertain'].includes(t.state)&&!active.has(t.id)),receipt:c.receipt(t.id),waitReason:t.state==="queued"?(!matches(t)?"configuration-unavailable-or-changed":pausedByOwner?"owner-paused":admission.reason(t.kind,activeKinds())||"resource-or-queue"):null,history:c.history(t.id),timing:taskTiming(c.history(t.id))}));
 async function runReview(job,signal){
  if(signal.aborted)throw Error('review cancelled before launch');
  const reviewCode=reviewAccess.open(job);
  try{return await executeReview({coordinator:c,job,signal,origin:'http://127.0.0.1:'+server.address().port,reviewCode,spec:review})}
  finally{reviewAccess.close(job)}
 }
 function pump(){
  if(!enabled||closing||stopping)return;
  for(;;){
   const job=c.claim(t=>matches(t)&&plans.eligible(t)&&!admission.reason(t.kind,activeKinds()));if(!job)return;
   const descriptor=Object.hasOwn(CATALOG,job.kind)?CATALOG[job.kind]:null;
   if(!descriptor||!matches(job)){faults.add(job.id);continue}
   const abort=new AbortController();active.set(job.id,abort);
   Promise.resolve().then(()=>job.kind==='file-inventory'?(projectFor(job)?require('./workspace-report.cjs').runPinnedInventory({coordinator:c,job,config:projectFor(job).config,workspaceId:projectFor(job).id,signal:abort.signal,onProgress:inventoryObserver?(file,index)=>inventoryObserver(job.id,file,index):undefined}):runInventory({coordinator:c,job,config:inventory,signal:abort.signal,onProgress:inventoryObserver?(file,index)=>inventoryObserver(job.id,file,index):undefined})):job.kind==='app-review'?runReview(job,abort.signal):job.kind==='paint-fixture'?runPaint({coordinator:c,job,signal:abort.signal}):runFixture({coordinator:c,job,helper,approvedHash,mode:descriptor.mode,deadlineMs:descriptor.deadlineMs,signal:abort.signal}))
    .catch(()=>faults.add(job.id)).finally(()=>{active.delete(job.id);if(stopping&&active.size===0)stopping=false;try{pump()}catch{enabled=false}});
  }
 }
 function enqueue(kind,id){
  if(stopping||closing)return {code:409,data:{error:'stop pending'}};
  if(!Object.hasOwn(CATALOG,kind))return {code:400,data:{error:'invalid kind'}};
  if(id!==undefined){
   const existing=c.get(id);
   if(existing){
    if(existing.kind!==kind||!matches(existing))return {code:409,data:{error:'request identity conflict'}};
    return {code:200,data:{id:existing.id,reused:true,state:existing.state}};
   }
  }
  if(list().length>=200)return {code:409,data:{error:'QA task limit reached'}};
  const t=c.enqueue({id,kind,resources:resourcesFor(kind)});if(!pausedByOwner)enabled=true;pump();return {code:201,data:{id:t.id}};
 }
 function cancelOwned(id){
  const t=c.get(id);if(!t)return false;
  if(t.state==='queued')c.cancel(id);
  else if(active.has(id)){c.cancel(id);active.get(id).abort()}
  else return false;
  return true;
 }
 const intake=new (require('./plan-intake.cjs').PlanIntake)(plans,{enabled:allowClientPlanProposals});
 const client=require('./client-lease.cjs').createClientLease({enabled:clientEnabled,provisioning:clientProvisioning,binding:inventory?.rootPin?Object.freeze({root:inventory.root,rootPin:inventory.rootPin,grantHash:configHash(inventory)}):null,submit:enqueue,cancel:cancelOwned,planIntake:allowClientPlanProposals?intake:null,onPlanRevoke:()=>plans.sweep(cancelOwned),view:all=>all?list():({enabled,stopping,pausedByOwner,admission:admission.refresh()})});
 const reply=(res,code,data,type='application/json; charset=utf-8')=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Referrer-Policy':'no-referrer'});res.end(type.startsWith('application/json')?JSON.stringify(data):data)};
 const auth=req=>{const h=Buffer.from(req.headers.authorization||'');const expected=Buffer.from('Bearer '+session);return h.length===expected.length&&timingSafeEqual(h,expected)};
 const read=async (req,limit=2048)=>{let n=0,chunks=[];for await(const chunk of req){const b=Buffer.from(chunk);n+=b.length;if(n>limit)throw Error('body too large');chunks.push(b)}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))||'{}')};
 const server=http.createServer(async(req,res)=>{
  try{
   if(closing)return reply(res,503,{error:'panel closing'});
   const host='127.0.0.1:'+server.address().port;
   if(req.headers.host!==host)return reply(res,403,{error:'host denied'});
   if(req.method==='GET'&&req.url==='/')return reply(res,200,html,'text/html; charset=utf-8');
   if(req.method==='GET'&&req.url==='/ui.js')return reply(res,200,js,'text/javascript; charset=utf-8');
   const scope=reviewAccess.authenticate(req.headers.authorization);
   if(scope){
    const r=reviewAccess.read(scope,req.method,req.url,{admission:()=>admission.refresh(),professional:()=>professional.view(),learning:()=>learning.view()});
    return reply(res,r.code,r.data);
   }
   if(req.url==='/api/client'){
    if(!client.authentic(req.headers.authorization))return reply(res,401,{error:'client grant required'});
    if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reply(res,403,{error:'request denied'});
    const b=await read(req);if(closing)return reply(res,503,{error:'panel closing'});
    const r=client.call(b);return reply(res,r.code,r.data);
   }
   if(!auth(req))return reply(res,401,{error:'owner session required'});
   if(req.method==='GET'&&req.url==='/api/tasks')return reply(res,200,{enabled,stopping,tasks:list(),catalog:Object.keys(CATALOG),workPlansEnabled:allowWorkPlans,clientPlanProposalsEnabled:allowClientPlanProposals,localBackupEnabled:!!backups,localWorkspacesEnabled:localWorkspaces!==undefined,localEditorEnabled:!!editor,projectVersionsEnabled:!!editor?.project,health:{admission:admission.refresh(),ownerLease:'held',client:client.status(),activeOwned:active.size,reviewRequired:list().filter(t=>t.needsReview).length}});
   if(req.method==='GET'&&req.url==='/api/plan-proposals')return reply(res,200,{enabled:allowClientPlanProposals,proposals:intake.list()});
   if(req.method==='GET'&&req.url==='/api/plans')return reply(res,200,{enabled:allowWorkPlans,plans:plans.list()});
   if(req.method==='GET'&&req.url==='/api/local/project'&&editor?.project)return reply(res,200,editor.project.list());
   if(req.method==='GET'&&req.url==='/api/local/editor'&&editor)return reply(res,200,editor.list());
   if(req.method==='GET'&&req.url==='/api/local/workspaces'&&localWorkspaces!==undefined)return reply(res,200,{items:projects.map(p=>({id:p.id,label:p.label,names:p.config.names,queued:list().filter(t=>t.workspace===p.id&&t.state==='queued').length,active:list().filter(t=>t.workspace===p.id&&['running','cancel_requested','uncertain'].includes(t.state)).length}))});
   if(req.method==='GET'&&req.url==='/api/local/backups'&&backups)return reply(res,200,{busy:backups.busy,items:backups.list()});
   if(req.method==='GET'&&req.url==='/api/professional')return reply(res,200,{candidates:professional.view()});
   if(req.method==='GET'&&req.url==='/api/learning')return reply(res,200,learning.view());
   if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reply(res,403,{error:'request denied'});
   const b=await read(req,editor?.project&&["/api/local/project/propose","/api/local/project/archive-preview","/api/local/project/restore"].includes(req.url)?3300000:editor&&req.url==="/api/local/editor/propose"?400000:2048);if(closing)return reply(res,503,{error:"panel closing"});
   if(editor?.project){
    const p=editor.project,k=Object.keys(b).sort().join();
    if(req.url==='/api/local/project/view'&&k==='revision')return reply(res,200,p.snapshot(b.revision));
    if(req.url==='/api/local/project/propose'&&k==='changes,expected')return reply(res,201,p.propose(b.expected,b.changes));
    if(req.url==='/api/local/project/rollback'&&k==='expected,revision')return reply(res,201,p.propose(b.expected,null,b.revision));
    if(req.url==='/api/local/project/preview'&&k==='id')return reply(res,200,p.preview(b.id));
    if(req.url==='/api/local/project/apply'&&k==='digest,id')return reply(res,200,p.apply(b.id,b.digest));
    if(req.url==='/api/local/project/abandon'&&k==='digest,id')return reply(res,200,p.abandon(b.id,b.digest));
    if(req.url==='/api/local/project/reconcile'&&k==='digest,id')return reply(res,200,p.apply(b.id,b.digest,true));
    if(req.url==='/api/local/project/archive'&&k==='revision')return reply(res,200,p.archive(b.revision));
    if(req.url==='/api/local/project/archive-preview'&&k==='archive'){const a=require('./project-versions.cjs').validateArchive(b.archive,editor.list().names);return reply(res,200,{revision:a.revision,digest:a.digest,files:a.files.map(f=>({name:f.name,hash:f.hash,bytes:Buffer.from(f.body,'base64').length}))})}
    if(req.url==='/api/local/project/restore'&&k==='archive,digest')return reply(res,200,p.materialize(b.archive,b.digest));
   }
   if(editor&&req.url==='/api/local/editor/view'&&Object.keys(b).join()==='name')return reply(res,200,{...editor.view(b.name),history:editor.history(b.name)});
   if(editor&&req.url==='/api/local/editor/preview'&&Object.keys(b).join()==='id')return reply(res,200,editor.inspectProposal(b.id));
   if(editor&&req.url==='/api/local/editor/propose'&&['expected,name,text','expected,name,rollbackTo'].includes(Object.keys(b).sort().join()))return reply(res,201,editor.propose(b));
   if(editor&&req.url==='/api/local/editor/apply'&&Object.keys(b).sort().join()==='hash,id')return reply(res,200,editor.apply(b.id,b.hash));
   if(editor&&req.url==='/api/local/editor/export'&&Object.keys(b).sort().join()==='name,revision')return reply(res,200,editor.exportRevision(b.name,b.revision));
   if(editor&&req.url==='/api/local/editor/reconcile'&&Object.keys(b).sort().join()==='hash,id')return reply(res,200,editor.reconcile(b.id,b.hash));
   if(req.url==='/api/local/workspaces/inventory'&&localWorkspaces!==undefined&&Object.keys(b).sort().join()==='id,requestId'&&typeof b.requestId==='string'&&/^[a-f0-9]{32}$/.test(b.requestId)){
    const p=projects.find(x=>x.id===b.id);if(!p)return reply(res,400,{error:'unknown workspace'});
    const id=require('node:crypto').createHash('sha256').update(JSON.stringify(['local-workspace-v1',p.id,b.requestId])).digest('hex'),old=c.get(id);
    if(old){if(!projectFor(old)||JSON.stringify(old.resources)!==JSON.stringify(p.resources))return reply(res,409,{error:'workspace binding changed'});return reply(res,200,{id,reused:true,state:old.state})}
    if(stopping||closing||list().length>=200)return reply(res,409,{error:'queue unavailable'});
    const t=c.enqueue({id,kind:'file-inventory',resources:p.resources});if(!pausedByOwner)enabled=true;pump();return reply(res,201,{id:t.id});
   }
   if(req.url==='/api/local/backups'&&backups&&Object.keys(b).length===0){if(backups.busy)return reply(res,409,{error:'backup already running'});return reply(res,201,await backups.start())}
   if(req.url==='/api/learning/review'&&Object.keys(b).length===2&&typeof b.taskId==='string'&&['approved','rejected'].includes(b.decision))return reply(res,200,learning.review(b.taskId,b.decision));
   if(req.url==='/api/learning/activate'&&Object.keys(b).length===1&&Number.isSafeInteger(b.expectedGeneration))return reply(res,200,learning.activate(b.expectedGeneration));
   if(req.url==='/api/professional/route'&&Object.keys(b).join()==='kind'&&typeof b.kind==='string')return reply(res,200,professional.route(b.kind));
   if(req.url==='/api/professional/read'&&Object.keys(b).sort().join()==='hash,member'&&typeof b.hash==='string'&&typeof b.member==='string')return reply(res,200,professional.read(b.hash,b.member));
   if(req.url==='/api/client/issue'&&Object.keys(b).length===0){const r=client.issue();return reply(res,r.code,r.data)}
   if(req.url==='/api/client/revoke'&&Object.keys(b).length===0)return reply(res,202,client.revoke());
   if(req.url==='/api/stop'&&Object.keys(b).length===0){
    enabled=false;pausedByOwner=true;stopping=active.size>0;
    for(const [id,a] of active){c.cancel(id);a.abort()}
    return reply(res,202,{ok:true,activeOwned:active.size});
   }
   if(req.url==='/api/resume'&&Object.keys(b).length===0){if(stopping)return reply(res,409,{error:'stop pending'});pausedByOwner=false;enabled=true;pump();return reply(res,200,{ok:true})}
   if(req.url==='/api/plan-proposals/decide'){
    if(!allowClientPlanProposals||stopping)return reply(res,409,{error:'plan proposals unavailable'});
    const result=intake.decide(b);
    if(result.status==='approved'&&!pausedByOwner){enabled=true;pump()}
    return reply(res,200,result);
   }
   if(req.url==='/api/plans'){
    if(!allowWorkPlans||stopping)return reply(res,409,{error:'plans unavailable'});
    const result=plans.create(b);
    if(!pausedByOwner)enabled=true;pump();
    return reply(res,200,result);
   }
   if(req.url==='/api/plans/stop'&&Object.keys(b).length===1){
    plans.stop(b.id);plans.sweep(cancelOwned);
    return reply(res,200,plans.view(b.id));
   }
   if(req.url==='/api/tasks'&&Object.keys(b).length===1&&Object.hasOwn(CATALOG,b.kind)){
    const r=enqueue(b.kind);return reply(res,r.code,r.data);
   }
   if(req.url==='/api/cancel'&&Object.keys(b).length===1&&typeof b.id==='string'&&c.get(b.id)){
    const t=c.get(b.id);
    if(t.state==='queued')c.cancel(b.id);
    else if(active.has(b.id)){c.cancel(b.id);active.get(b.id).abort()}
    else return reply(res,409,{error:'not an owned active task'});
    return reply(res,200,{ok:true});
   }
   return reply(res,400,{error:'invalid request'});
  }catch{if(!res.headersSent)reply(res,400,{error:'request failed'});else res.end()}
 });
 server.requestTimeout=5000;server.headersTimeout=5000;
 try{await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok)})}catch(e){learning.close();c.close();release();throw e}
 const scheduler=setInterval(()=>{try{admission.refresh();plans.sweep(cancelOwned);pump()}catch{enabled=false;pausedByOwner=true}},500);
 return {url:'http://127.0.0.1:'+server.address().port,session,clientSession:client.token,async close(){
  closing=true;enabled=false;client.revoke();clearInterval(scheduler);for(const [id,a] of active){c.cancel(id);a.abort()}
  const until=Date.now()+15000;while(active.size&&Date.now()<until)await new Promise(r=>setTimeout(r,25));
  if(active.size)throw Error('owned work not confirmed stopped');
  await backups?.wait();await new Promise(r=>server.close(r));learning.close();c.close();release();
 }};
}
if(require.main===module){
 const db=process.env.ARK_QA_DB,helper=process.env.ARK_OWNED_FIXTURE,approvedHash=process.env.ARK_OWNED_FIXTURE_SHA;
 if(!db||!path.isAbsolute(db))throw Error('explicit absolute QA database required');
 openManager({db,helper,approvedHash}).then(m=>{
  console.log('QA panel: '+m.url+' (open manually). Owner session code: '+m.session);
  let stop=false;const close=async()=>{if(stop)return;stop=true;try{await m.close()}catch{process.exitCode=1}};
  process.on('SIGINT',close);process.on('SIGTERM',close);
 }).catch(e=>{console.error(e.message);process.exitCode=1});
}
module.exports={openManager};
