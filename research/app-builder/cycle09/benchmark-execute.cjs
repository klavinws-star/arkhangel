'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),assert=require('node:assert/strict');
const {planEdits}=require('../app-builder/scripts/edit-plan.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex'),here=__dirname,root=path.resolve(here,'..'),repo=path.resolve(root,'../..');
const plan=JSON.parse(fs.readFileSync(path.join(here,'benchmark-plan.json'))),observed=JSON.parse(fs.readFileSync(path.join(here,'evidence/benchmark-matrix.json')));
const allowed={'context-packet.cjs':['fe40c10f717c8386a8953035b44a9b4db2904511484dfe6cfffe9e24170ca5cc'],'test-events-reporter.cjs':['bab287363d62d948cff5bc8be0741a22b2a6df7bc6b94b7a1b433898fbf6690c'],'repair-gate.cjs':['e487ea6cdb6715c981fb93f868deaa8c1060dc752c77060e56b7fdd0350ec841','3712f487aa002110bce1042e3ecaedf01cb01e510806369e7161fd96c5a0c499']};
function base(n){const r=spawnSync('git',['--no-replace-objects','-C',repo,'show',plan.base+':research/app-builder/app-builder/scripts/'+n],{timeout:10000,maxBuffer:262144});assert.equal(r.status,0);return r.stdout}
function execute(dir,rel,args=[]){const env={...process.env};delete env.ARK_BASELINE;delete env.NODE_OPTIONS;const r=spawnSync(process.execPath,[...args,path.join(dir,rel)],{cwd:dir,env,encoding:'utf8',timeout:15000,maxBuffer:1048576,windowsHide:true});return {exit:r.status,signal:r.signal,error:r.error?.message??null,stdout:r.stdout,stderr:r.stderr}}
const rows=[];
for(const r of observed.runs){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ark-bench09-'));
 try{
  for(const d of ['app-builder/scripts','cycle09/evidence','cycle08/evidence'])fs.mkdirSync(path.join(dir,d),{recursive:true});
  for(const n of Object.keys(allowed).concat('repomix-adapter.cjs'))fs.writeFileSync(path.join(dir,'app-builder/scripts',n),base(n));
  for(const n of ['path-regression.cjs','repair-cause-test.cjs','repair-fixture.cjs'])fs.copyFileSync(path.join(here,n),path.join(dir,'cycle09',n));
  for(const n of ['repair-gate-test.cjs','test-transition-fixture.cjs'])fs.copyFileSync(path.join(root,'cycle08',n),path.join(dir,'cycle08',n));
  const task=plan.tasks.find(t=>t.id===r.taskId),files=new Map(task.files.map(n=>[n,base(n)])),edits=JSON.parse(r.answerText).edits.map(e=>({...e,beforeSha256:sha(files.get(e.path))}));
  const proposed=planEdits(files,edits);assert.ok(proposed.every(p=>allowed[p.path]?.includes(p.afterSha256)),'Output not manually reviewed');
  const target=r.taskId==='path'?'cycle09/path-regression.cjs':'cycle09/repair-cause-test.cjs',args=r.taskId==='path'?['--test','--test-reporter=tap']:[];
  const before=execute(dir,target,args);assert.equal(before.exit,1);assert.ok(r.taskId==='path'?before.stdout.includes('not ok 1 - reserved device stem with extension is rejected')&&before.stdout.includes('# pass 2')&&before.stdout.includes('# fail 1'):before.stdout.includes('"badResolved":true'));
  const priorRegression=r.taskId==='cause'?execute(dir,'cycle08/repair-gate-test.cjs'):null;assert.ok(!priorRegression||priorRegression.exit===0);
  for(const p of proposed)fs.writeFileSync(path.join(dir,'app-builder/scripts',p.path),p.bytes);
  const after=execute(dir,target,args),regression=r.taskId==='cause'?execute(dir,'cycle08/repair-gate-test.cjs'):null;
  const passed=after.exit===0&&!after.error&&!after.signal&&(!regression||regression.exit===0&&!regression.error&&!regression.signal);
  rows.push({index:r.index,task:r.taskId,variant:r.variant,passed,before,after,priorRegression,regression,outputs:proposed.map(({bytes,...p})=>p)});console.log('RUN '+r.index+' '+passed);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
fs.writeFileSync(path.join(here,'evidence/benchmark-executed.json'),JSON.stringify({rows,complete:rows.length===plan.order.length,notice:'12 observed runs; manually reviewed exact output hash allowlist; baseline and candidate executed in disposable directories; no broad superiority claim.'},null,2)+'\n');
