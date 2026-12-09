'use strict';
// Explicit, local manual invocation. Dedicated QA database only.
const fs=require('node:fs'),path=require('node:path');
const {Coordinator}=require('./coordinator.cjs'),{acquireOwner}=require('./owner-lease.cjs');
const {runInventory,validateConfig,configHash}=require('./inventory-runner.cjs');
const {Admission}=require('./admission.cjs');
async function main(){
 const file=process.argv[2];if(process.argv.length!==3||!path.isAbsolute(file||''))throw Error('absolute local config required');
 const raw=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
 if(Object.keys(raw).sort().join()!=='db,inventory')throw Error('invalid config');
 const config=validateConfig(raw.inventory),db=raw.db;
 const release=acquireOwner(db);let c;
 try{
  c=new Coordinator(db,{maxActive:2});
  const a=new Admission();a.refresh();await new Promise(r=>setTimeout(r,550));
  if(a.reason('file-inventory',[]))throw Error('resource gate: '+a.reason('file-inventory',[]));
  const t=c.enqueue({kind:'file-inventory',resources:['fs:qa-inventory','inventory:'+configHash(config)]});
  const job=c.claim(x=>x.id===t.id);
  if(!job){c.cancel(t.id);throw Error('resource locked; new request cancelled, prior claim retained')}
  await runInventory({coordinator:c,job,config});
  console.log(JSON.stringify({taskId:job.id,receipt:c.receipt(job.id)},null,2));
 }finally{try{c?.close()}finally{release()}}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
