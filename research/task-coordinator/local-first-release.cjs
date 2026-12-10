'use strict';
// Build a separate owner-only local release from committed, reviewed runtime.
// No cloud transport, service, tunnel, remote grant, installation or activation.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),{DatabaseSync,backup}=require('node:sqlite');
const {acquireOwner}=require('./owner-lease.cjs'),{loadCandidate}=require('./professional-catalog.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
const fileSha=p=>sha(fs.readFileSync(p));
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const base='research/task-coordinator/';
const revision='1572afabd89b1d1c860b244dc05ab81aa62dfac1';
const runtime=['admission.cjs','app-review-runner.cjs','browser-fixture.cjs','cancellable-inventory.cjs','client-lease.cjs','coordinator.cjs','dispatch-contract.cjs','fixture-profile.cjs','inventory-runner.cjs','launch-manager.cjs','learning-registry.cjs','native-bridge.cjs','offline-adapter.json','offline-manifest.json','offline-paint.html','offline-SKILL.md','owner-learning.cjs','owner-lease.cjs','paint-runner.cjs','plan-intake.cjs','professional-catalog.cjs','report-recovery.cjs','resource-keys.cjs','review-access.cjs','skill-bundle.cjs','skill-review.cjs','task-manager-ui.js','task-manager.cjs','task-manager.html','task-timing.cjs','work-plans.cjs','workspace-report.cjs'];
const pins=['1de7925ae2b9f7c87806b3b1443db992a543b0889abe536e3774e5d2dd5eb51a','12320e659c2dddb35f213b77fcecc3d7f0b82f5a0cccb4e545c23250ce55843f','f02897e2bed171913be0da5906634360436e3928f8527a641c4288da7e27b1c5','af7bb91722f37bbdab1ea2b88c9a80db3d62456fe04d48f7a254515d99d08e39','0490fa934ad3b87949c2778f9b341b9832c4388986a4e194587d24713ed3fe83'];
const oldReview='cb66c16376f4d69f77a412378a9af2f9a12c36bd3a6248a27191b019fd019a93';
const run=(exe,args)=>{const r=spawnSync(exe,args,{windowsHide:true,maxBuffer:16*1024*1024,timeout:10000});if(r.status!==0)throw Error('Required pinned command failed');return r.stdout};
function history(db){
 const tables=['tasks','receipts','events','work_plans','work_plan_steps','work_plan_approvals','promotions','active'];
 return Object.fromEntries(tables.map(t=>{const rows=db.prepare('SELECT * FROM '+t+' ORDER BY rowid').all();return [t,{count:rows.length,sha256:sha(JSON.stringify(rows))}]}));
}
function inspect(p){
 const d=new DatabaseSync(p,{readOnly:true});try{
  A.equal(d.prepare('PRAGMA quick_check').get().quick_check,'ok');A.equal(d.prepare('SELECT count(*) n FROM locks').get().n,0);
  A.equal(d.prepare("SELECT count(*) n FROM tasks WHERE state NOT IN ('succeeded','failed','cancelled')").get().n,0);
  return history(d);
 }finally{d.close()}
}
async function prepare(lab,dest){
 A(path.isAbsolute(lab)&&path.isAbsolute(dest)&&!fs.existsSync(dest),'new absolute local release required');
 const repo=path.join(lab,'public-worktree'),old=path.join(lab,'OwnerRelease-021');
 const oc=read(path.join(old,'owner-config-proposals.json')),cfg=read(path.join(old,'manager-config-proposals.json')),profiles=read(path.join(lab,'ProfessionalProfiles-025','routing-test-config.json')).professional;
 A.equal(run('git',['-C',repo,'rev-parse',revision+'^{commit}']).toString().trim(),revision);
 A.equal(run('git',['-C',repo,'status','--porcelain','--untracked-files=no']).toString().trim(),'');
 const selected=[oldReview,...pins].map(h=>{const p=profiles.find(x=>x.sha256===h);A(p,'profile missing');A.equal(loadCandidate(p).hash,h);return p});
 A.equal(fileSha(oc.node),oc.nodeSha256);
 A.equal(fileSha(cfg.helper),cfg.approvedHash);
 const release=acquireOwner(cfg.db);
 try{
  const prior=inspect(cfg.db);
  fs.mkdirSync(dest);const src=path.join(dest,'runtime');fs.mkdirSync(src);
  const files={};
  for(const name of runtime){
   const b=run('git',['-C',repo,'show',revision+':'+base+name]);A(b.length>0);
   fs.writeFileSync(path.join(src,name),b,{flag:'wx'});files[name]=sha(b);
  }
  const launcher=path.join(src,'launch-manager.cjs'),local={...cfg,professional:selected,allowClientGrant:false,allowClientPlanProposals:false};
  const backupPath=path.join(dest,'pre-local.db'),d=new DatabaseSync(cfg.db,{readOnly:true});
  try{await backup(d,backupPath)}finally{d.close()}
  A.deepEqual(inspect(backupPath),prior);A.deepEqual(inspect(cfg.db),prior);
  // Separate rehearsal copy, never restore this over a changed live ledger.
  const rehearsal=path.join(dest,'rehearsal.db');fs.copyFileSync(backupPath,rehearsal,fs.constants.COPYFILE_EXCL);
  const write=(name,value)=>fs.writeFileSync(path.join(dest,name),JSON.stringify(value,null,2)+'\n',{flag:'wx'});
  write('manager-local.json',local);write('manager-rehearsal.json',{...local,db:rehearsal});
  // Five-field owner shell deliberately has no desktop/client/plugin config.
  const shell={node:oc.node,nodeSha256:oc.nodeSha256,launcher,launcherSha256:fileSha(launcher),managerConfig:path.join(dest,'manager-local.json')};
  write('owner-local.json',shell);write('owner-rehearsal.json',{...shell,managerConfig:path.join(dest,'manager-rehearsal.json')});
  write('release-manifest.json',{version:1,mode:'local-owner',sourceCommit:revision,files,backupSha256:fileSha(backupPath),prior,profilePins:[oldReview,...pins],remoteGrants:false});
  console.log(JSON.stringify({result:'prepared',mode:'local-owner',files:Object.keys(files).length,profiles:selected.length,tasks:prior.tasks.count,receipts:prior.receipts.count,backupVerified:true,remoteGrants:false}));
 }finally{release()}
}
if(require.main===module)prepare(...process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={history,inspect};
