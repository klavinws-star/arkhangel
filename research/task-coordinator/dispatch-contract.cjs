'use strict';
// A lab contract, not a live Relay/Agent protocol migration. All receipts
// arrive from a trusted host adapter, not an arbitrary HTTP client.
const {createHash}=require('node:crypto');
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/.test(s);
function dispatchFor(job,backend){
 if(!job||!id(job.id)||!id(job.token)||!['native-fixture','paint-fixture','file-inventory','file-report','app-review'].includes(backend))throw Error('invalid dispatch');
 const dispatchId=createHash('sha256').update(JSON.stringify([job.id,job.token,backend])).digest('hex');
 return Object.freeze({version:1,taskId:job.id,dispatchId,backend});
}
function settleReceipt(c,job,dispatch,receipt){
 const expect=dispatchFor(job,dispatch.backend);
 if(dispatch.dispatchId!==expect.dispatchId||dispatch.taskId!==expect.taskId||dispatch.version!==1)throw Error('stale dispatch');
 if(!receipt||receipt.version!==1||receipt.taskId!==expect.taskId||receipt.dispatchId!==expect.dispatchId||receipt.backend!==expect.backend)throw Error('missing or stale receipt');
 if(receipt.executionStopped!==true)throw Error('execution stop unverified');
 let state,note;
 if(receipt.backend==='native-fixture'&&receipt.effect==='synthetic-no-external-effect'){
  if(receipt.outcome==='normal'&&receipt.interrupted===false&&receipt.rootCode===0){state='succeeded';note='fixture tree empty; no external effects'}
  else if(receipt.outcome==='cancelled'&&receipt.interrupted===true&&c.get(job.id)?.state==='cancel_requested'){state='cancelled';note='fixture tree empty; no external effects'}
  else if(receipt.outcome==='deadline'&&receipt.interrupted===true){state='failed';note='fixture deadline; tree empty; no external effects'}
 }else if(receipt.backend==='paint-fixture'&&receipt.effect==='discarded-fixture-context'&&receipt.outcome==='cancelled'&&c.get(job.id)?.state==='cancel_requested'){state='cancelled';note='offline Paint: disposable context discarded'}else if(receipt.backend==='paint-fixture'&&receipt.effect==='verified-fixture-pixels'&&receipt.skillHash===require('./fixture-profile.cjs').hash&&receipt.outcome==='normal'&&JSON.stringify(receipt.inside)==='[255,0,0,255]'&&JSON.stringify(receipt.outside)==='[255,255,255,255]'){
  state='succeeded';note='offline Paint: red interior, white exterior; browser closed';
 }
 if(receipt.backend==='file-inventory'&&job.kind==='file-inventory'&&receipt.effect==='read-only-inventory-discarded'&&receipt.outcome==='cancelled'&&c.get(job.id)?.state==='cancel_requested'&&/^[a-f0-9]{64}$/.test(receipt.configHash)&&job.resources.includes('inventory:'+receipt.configHash)&&/^[a-f0-9]{64}$/.test(receipt.rootPin)&&receipt.proof?.guardProtocol===2&&receipt.proof.treeEmpty===true&&receipt.proof.rootExited===true&&Number.isSafeInteger(receipt.proof.activeBefore)&&receipt.proof.activeBefore>0&&receipt.proof.activeBefore<=0xffffffff&&Number.isSafeInteger(receipt.proof.filesRead)&&receipt.proof.filesRead>=0&&receipt.proof.filesRead<=4&&receipt.timing&&['spawnMs','spawnToExitMs'].every(k=>Number.isSafeInteger(receipt.timing[k])&&receipt.timing[k]>=0)){
  state='cancelled';note='read-only inventory discarded; guard confirmed private job empty and root exited';
 }
 if(receipt.backend==='file-inventory'&&receipt.effect==='read-only-inventory'&&receipt.outcome==='normal'&&job.kind==='file-inventory'&&/^[a-f0-9]{64}$/.test(receipt.configHash)&&job.resources.includes('inventory:'+receipt.configHash)&&Array.isArray(receipt.files)&&receipt.files.length>=1&&receipt.files.length<=4&&receipt.files.every(f=>f&&typeof f.name==='string'&&f.name.length<=128&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=16777216&&/^[a-f0-9]{64}$/.test(f.sha256))&&receipt.timing&&['spawnMs','spawnToExitMs'].every(k=>Number.isSafeInteger(receipt.timing[k])&&receipt.timing[k]>=0)){
  state='succeeded';note='read-only inventory; matching process response and exit';
 }
 if(receipt.backend==='file-report'&&receipt.effect==='exclusive-report-readback'&&receipt.outcome==='normal'&&job.kind==='file-report'&&/^[a-f0-9]{64}$/.test(receipt.configHash)&&job.resources.includes('inventory:'+receipt.configHash)&&Array.isArray(receipt.files)&&receipt.files.length>=1&&receipt.files.length<=4&&receipt.files.every(f=>f&&typeof f.name==='string'&&f.name.length<=128&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=16777216&&/^[a-f0-9]{64}$/.test(f.sha256))){
  const expected=require('./workspace-report.cjs').expectedReport(expect.dispatchId,receipt.files);
  if(JSON.stringify(expected)===JSON.stringify(receipt.report)){state='succeeded';note='exclusive report created and independently reopened'}
 }
 if(receipt.backend==='app-review'&&job.kind==='app-review'){
  if(receipt.effect==='app-review-discarded'&&receipt.outcome==='cancelled'&&c.get(job.id)?.state==='cancel_requested'){state='cancelled';note='read-only browser review cancelled; context closed'}
  else if(receipt.effect==='app-review-observed'&&receipt.outcome==='normal'){
   const spec=receipt.spec,checks=receipt.checks,policy=require('./app-review-runner.cjs');
   const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
   if(spec&&spec.profileHash===policy.PROFILE&&typeof spec.sourceCommit==='string'&&/^[a-f0-9]{40}$/.test(spec.sourceCommit)&&hex(spec.assetsHash)&&hex(spec.binding)&&Array.isArray(spec.guidance)&&spec.guidance.length===3&&spec.guidance.every((x,i)=>x?.name===['SKILL.md','references/workflow.md','references/evaluation.md'][i]&&hex(x.sha256))&&createHash('sha256').update(JSON.stringify([spec.profileHash,spec.sourceCommit,spec.guidance,spec.assetsHash])).digest('hex')===spec.binding&&job.resources.includes('app-review:'+spec.binding)&&Array.isArray(checks)&&checks.length===policy.CHECKS.length&&checks.every((x,i)=>x?.id===policy.CHECKS[i]&&typeof x.pass==='boolean'&&typeof x.detail==='string'&&x.detail.length<=200)){state='succeeded';note='application review completed; '+checks.filter(x=>x.pass).length+'/'+checks.length+' checks passed (findings are not skill approval)'}
  }
 }
 if(!state)throw Error('effect or outcome unverified');
 const evidence={...expect,executionStopped:true,effect:receipt.effect,outcome:receipt.outcome};
 if(receipt.backend==='native-fixture'){evidence.interrupted=receipt.interrupted;evidence.rootCode=receipt.rootCode}
 if(receipt.effect==='verified-fixture-pixels'){evidence.skillHash=receipt.skillHash;evidence.inside=receipt.inside;evidence.outside=receipt.outside}
 if(receipt.backend==='file-inventory'){if(receipt.rootPin!==undefined){if(!/^[a-f0-9]{64}$/.test(receipt.rootPin))throw Error('invalid root evidence');evidence.rootPin=receipt.rootPin}evidence.configHash=receipt.configHash;if(receipt.effect==='read-only-inventory-discarded'){evidence.proof={guardProtocol:2,treeEmpty:true,rootExited:true,activeBefore:receipt.proof.activeBefore,filesRead:receipt.proof.filesRead}}else evidence.files=receipt.files.map(f=>({name:f.name,bytes:f.bytes,sha256:f.sha256}));evidence.timing={spawnMs:receipt.timing.spawnMs,spawnToExitMs:receipt.timing.spawnToExitMs}}
 if(receipt.backend==='file-report'){evidence.configHash=receipt.configHash;evidence.files=receipt.files.map(f=>({name:f.name,bytes:f.bytes,sha256:f.sha256}));evidence.report=receipt.report;if(receipt.recovered===true){evidence.recovered=true;note+='; explicit local recovery after durable stop proof'}}
 if(receipt.effect==='app-review-observed'){evidence.spec=receipt.spec;evidence.checks=receipt.checks.map(x=>({id:x.id,pass:x.pass,detail:x.detail}))}
 return c.finish(job.id,job.token,state,note+'; dispatch '+expect.dispatchId,evidence);
}
module.exports={dispatchFor,settleReceipt};
