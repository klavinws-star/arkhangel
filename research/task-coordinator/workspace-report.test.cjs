'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {Coordinator}=require('./coordinator.cjs'),{dispatchFor}=require('./dispatch-contract.cjs');
const {validateWorkspace,resourceKeys,runReport,invoke,reportName}=require('./workspace-report.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
function setup(t){
 const d=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-workspace-'))),root=path.join(d,'root');
 fs.mkdirSync(root);fs.writeFileSync(path.join(root,'input.txt'),'engineering input\n');
 const helper=fs.realpathSync.native(process.env.ARK_WORKSPACE_HELPER),hash=process.env.ARK_WORKSPACE_SHA;
 A.equal(sha(fs.readFileSync(helper)),hash);
 const p=spawnSync(helper,['--inspect-root'],{input:JSON.stringify({root}),encoding:'utf8',windowsHide:true,timeout:5000});
 A.equal(p.status,0,p.stderr);const {rootPin}=JSON.parse(p.stdout);
 const cfg=validateWorkspace({root,rootPin,helper,sha256:hash,names:['input.txt']});
 return {d,root,cfg,db:path.join(d,'state.db')};
}
test('real report created, separately reopened, durable, replacement denied',async t=>{
 const {d,root,cfg,db}=setup(t);let c=new Coordinator(db);t.after(()=>{c?.close();fs.rmSync(d,{recursive:true,force:true})});
 const task=c.enqueue({kind:'file-report',resources:resourceKeys(cfg)}),job=c.claim();
 await runReport({coordinator:c,job,config:cfg});
 A.equal(c.get(task.id).state,'succeeded');
 const r=c.receipt(task.id),filename=path.join(root,r.report.name),bytes=fs.readFileSync(filename);
 A.equal(sha(bytes),r.report.sha256);A.equal(JSON.parse(bytes).dispatchId,r.dispatchId);
 await A.rejects(invoke(cfg,r.dispatchId,'report'),/unconfirmed/);
 A.deepEqual(fs.readFileSync(filename),bytes);
 c.close();c=new Coordinator(db);A.deepEqual(c.receipt(task.id),r);
 fs.renameSync(root,root+'-old');fs.mkdirSync(root);fs.writeFileSync(path.join(root,'input.txt'),'replacement');
 const next=c.enqueue({kind:'file-report',resources:resourceKeys(cfg)}),claim=c.claim();
 await A.rejects(runReport({coordinator:c,job:claim,config:cfg}),/unconfirmed/);
 A.equal(c.get(next.id).state,'running');A.equal(c.receipt(next.id),null);
 A.deepEqual(fs.readdirSync(root),['input.txt']);
});
test('actual coordinator exit after create before receipt retains lock and report',async t=>{
 const {d:dir,root,cfg,db}=setup(t);
 const child=spawnSync(process.execPath,['-e',`
 const {Coordinator}=require('./coordinator.cjs'),{dispatchFor}=require('./dispatch-contract.cjs');
 const {resourceKeys,invoke}=require('./workspace-report.cjs');
 (async()=>{const {db,cfg}=JSON.parse(process.argv[1]),c=new Coordinator(db);
 const t=c.enqueue({kind:'file-report',resources:resourceKeys(cfg)}),j=c.claim();
 const d=dispatchFor(j,'file-report');await invoke(cfg,d.dispatchId,'report');
 process.exit(73)})().catch(e=>{console.error(e.message);process.exit(1)});
 `,JSON.stringify({db,cfg})],{cwd:__dirname,encoding:'utf8',windowsHide:true,timeout:10000});
 A.equal(child.status,73,child.stderr);
 const c=new Coordinator(db);t.after(()=>{c.close();fs.rmSync(dir,{recursive:true,force:true})});
 const id=c.db.prepare('SELECT id FROM tasks').get().id,j=c.get(id),d=dispatchFor(j,'file-report');
 A.equal(j.state,'running');A.equal(c.receipt(id),null);
 const name=reportName(d.dispatchId),data=fs.readFileSync(path.join(root,name));
 A.equal(JSON.parse(data).dispatchId,d.dispatchId);
 const next=c.enqueue({kind:'file-report',resources:resourceKeys(cfg)});A.equal(c.claim(),null);A.equal(c.get(next.id).state,'queued');
 A.deepEqual(fs.readFileSync(path.join(root,name)),data);
 console.log('PASS actual process exit after report creation, before receipt; prior lock retained');
});
