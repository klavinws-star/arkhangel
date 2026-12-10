'use strict';
// Local owner review only; never exposed through HTTP/MCP.
const fs=require('node:fs'),path=require('node:path');
const {Coordinator}=require('./coordinator.cjs'),{acquireOwner}=require('./owner-lease.cjs'),{Admission}=require('./admission.cjs');
const {validateWorkspace}=require('./workspace-report.cjs'),{inspectReport,acceptReport}=require('./report-recovery.cjs');
async function main(){
 const [file,mode,id,digest]=process.argv.slice(2);
 if(!path.isAbsolute(file||'')||!id||!((mode==='--inspect'&&process.argv.length===5)||(mode==='--accept'&&process.argv.length===6&&/^[a-f0-9]{64}$/.test(digest))))throw Error('absolute config, --inspect TASK or --accept TASK SHA256 required');
 const raw=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));if(Object.keys(raw).sort().join()!=='db,workspace')throw Error('invalid config');
 const cfg=validateWorkspace(raw.workspace),release=acquireOwner(raw.db);let c;
 try{
  c=new Coordinator(raw.db,{maxActive:2});const job=c.get(id);if(!job)throw Error('task not found');
  const a=new Admission();a.refresh();await new Promise(r=>setTimeout(r,550));
  if(a.reason('file-report',[]))throw Error('resource gate: '+a.reason('file-report',[]));
  const result=mode==='--inspect'?await inspectReport(c,job,cfg):(await acceptReport(c,job,cfg,digest),c.receipt(id));
  console.log(JSON.stringify(result,null,2));
 }finally{try{c?.close()}finally{release()}}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
