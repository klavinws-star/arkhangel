'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {Coordinator}=require('./coordinator.cjs'),{dispatchFor}=require('./dispatch-contract.cjs');
const {validateWorkspace,resourceKeys,invoke,runReport,reportName}=require('./workspace-report.cjs');
const {beginReport,inspectReport,acceptReport}=require('./report-recovery.cjs');
function setup(t){
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-recovery-'))),root=path.join(dir,'root'),db=path.join(dir,'state.db');
 fs.mkdirSync(root);fs.writeFileSync(path.join(root,'input.txt'),'approved content\n');
 const helper=fs.realpathSync.native(process.env.ARK_WORKSPACE_HELPER),sha256=process.env.ARK_WORKSPACE_SHA;
 A.equal(createHash('sha256').update(fs.readFileSync(helper)).digest('hex'),sha256);
 const p=spawnSync(helper,['--inspect-root'],{input:JSON.stringify({root}),encoding:'utf8',windowsHide:true,timeout:5000});
 A.equal(p.status,0,p.stderr);const {rootPin}=JSON.parse(p.stdout);
 return {dir,db,cfg:validateWorkspace({root,rootPin,helper,sha256,names:['input.txt']})};
}
test('actual exit after durable stop, read-only inspect, reject modified output, explicit accept',async t=>{
 const {dir,db,cfg}=setup(t);
 let c;t.after(()=>{c?.close();fs.rmSync(dir,{recursive:true,force:true})});
 const child=spawnSync(process.execPath,['-e',`
 const {Coordinator}=require('./coordinator.cjs'),{dispatchFor}=require('./dispatch-contract.cjs');
 const {resourceKeys,invoke}=require('./workspace-report.cjs'),{beginReport,stoppedReport}=require('./report-recovery.cjs');
 (async()=>{const {db,cfg}=JSON.parse(process.argv[1]),c=new Coordinator(db);
 const t=c.enqueue({kind:'file-report',resources:resourceKeys(cfg)}),j=c.claim(),d=dispatchFor(j,'file-report');
 beginReport(c,j,cfg);const r=await invoke(cfg,d.dispatchId,'report');stoppedReport(c,j,cfg,r.files,r.report);
 process.exit(74)})().catch(e=>{console.error(e.message);process.exit(1)});
 `,JSON.stringify({db,cfg})],{cwd:__dirname,encoding:'utf8',windowsHide:true,timeout:15000});
 A.equal(child.status,74,child.stderr);c=new Coordinator(db);
 const id=c.db.prepare('SELECT id FROM tasks').get().id,j=c.get(id);
 A.equal(c.receipt(id),null);A.equal(j.state,'running');
 const pending=c.enqueue({kind:'file-report',resources:resourceKeys(cfg)});A.equal(c.claim(),null);
 await A.rejects(runReport({coordinator:c,job:j,config:cfg}),/no replay/);
 const proof=await inspectReport(c,j,cfg),f=path.join(cfg.root,proof.report.name),original=fs.readFileSync(f);
 A.equal(c.get(id).state,'running');A.equal(c.receipt(id),null);
 await A.rejects(acceptReport(c,j,cfg,'0'.repeat(64)),/matching digest/);
 fs.writeFileSync(f,original.subarray(0,20));
 await A.rejects(inspectReport(c,j,cfg),/changed/);A.equal(c.claim(),null);
 fs.writeFileSync(f,original);
 await acceptReport(c,j,cfg,proof.report.sha256);
 A.equal(c.get(id).state,'succeeded');A.equal(c.receipt(id).recovered,true);A.equal(c.receipt(id).dispatchId,proof.dispatchId);
 A.equal(c.claim().id,pending.id);A.deepEqual(fs.readFileSync(f),original);
 console.log('PASS actual crash after durable stop, partial/tampered file denied, exact recovery and lock release');
});
test('effect without durable stop cannot be accepted, even when output exists',async t=>{
 const {dir,db,cfg}=setup(t),c=new Coordinator(db);t.after(()=>{c.close();fs.rmSync(dir,{recursive:true,force:true})});
 const j0=c.enqueue({kind:'file-report',resources:resourceKeys(cfg)}),j=c.claim(),d=dispatchFor(j,'file-report');
 beginReport(c,j,cfg);const r=await invoke(cfg,d.dispatchId,'report');
 await A.rejects(acceptReport(c,j,cfg,r.report.sha256),/stop evidence unavailable/);
 A.equal(c.get(j0.id).state,'running');A.equal(c.receipt(j0.id),null);
 c.enqueue({kind:'file-report',resources:resourceKeys(cfg)});A.equal(c.claim(),null);
 A(fs.existsSync(path.join(cfg.root,reportName(d.dispatchId))));
});
