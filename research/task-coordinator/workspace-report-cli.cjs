'use strict';
// Explicit owner invocation only; use a dedicated QA database and root.
const fs=require('node:fs'),path=require('node:path');
const {Coordinator}=require('./coordinator.cjs'),{acquireOwner}=require('./owner-lease.cjs'),{Admission}=require('./admission.cjs');
const {validateWorkspace,resourceKeys,runReport}=require('./workspace-report.cjs');
async function main(){
 const file=process.argv[2];if(process.argv.length!==4||process.argv[3]!=='--create-report'||!path.isAbsolute(file||''))throw Error('absolute local config and explicit --create-report required');
 const raw=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
 if(Object.keys(raw).sort().join()!=='db,workspace')throw Error('invalid config');
 const cfg=validateWorkspace(raw.workspace),release=acquireOwner(raw.db);let c;
 try{
  c=new Coordinator(raw.db,{maxActive:2});
  const a=new Admission();a.refresh();await new Promise(r=>setTimeout(r,550));
  const reason=a.reason('file-report',[]);if(reason)throw Error('resource gate: '+reason);
  const t=c.enqueue({kind:'file-report',resources:resourceKeys(cfg)}),job=c.claim(x=>x.id===t.id);
  if(!job){c.cancel(t.id);throw Error('resource locked; previous uncertain work retained')}
  await runReport({coordinator:c,job,config:cfg});
  console.log(JSON.stringify({taskId:job.id,receipt:c.receipt(job.id)},null,2));
 }finally{try{c?.close()}finally{release()}}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
