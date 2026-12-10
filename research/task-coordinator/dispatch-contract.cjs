'use strict';
// A lab contract, not a live Relay/Agent protocol migration. All receipts
// arrive from a trusted host adapter, not an arbitrary HTTP client.
const {createHash}=require('node:crypto');
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/.test(s);
function dispatchFor(job,backend){
 if(!job||!id(job.id)||!id(job.token)||!['native-fixture','paint-fixture','file-inventory','file-report'].includes(backend))throw Error('invalid dispatch');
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
 if(receipt.backend==='file-inventory'&&receipt.effect==='read-only-inventory'&&receipt.outcome==='normal'&&job.kind==='file-inventory'&&/^[a-f0-9]{64}$/.test(receipt.configHash)&&job.resources.includes('inventory:'+receipt.configHash)&&Array.isArray(receipt.files)&&receipt.files.length>=1&&receipt.files.length<=4&&receipt.files.every(f=>f&&typeof f.name==='string'&&f.name.length<=128&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=16777216&&/^[a-f0-9]{64}$/.test(f.sha256))&&receipt.timing&&['spawnMs','spawnToExitMs'].every(k=>Number.isSafeInteger(receipt.timing[k])&&receipt.timing[k]>=0)){
  state='succeeded';note='read-only inventory; matching process response and exit';
 }
 if(receipt.backend==='file-report'&&receipt.effect==='exclusive-report-readback'&&receipt.outcome==='normal'&&job.kind==='file-report'&&/^[a-f0-9]{64}$/.test(receipt.configHash)&&job.resources.includes('inventory:'+receipt.configHash)&&Array.isArray(receipt.files)&&receipt.files.length>=1&&receipt.files.length<=4&&receipt.files.every(f=>f&&typeof f.name==='string'&&f.name.length<=128&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=16777216&&/^[a-f0-9]{64}$/.test(f.sha256))){
  const expected=require('./workspace-report.cjs').expectedReport(expect.dispatchId,receipt.files);
  if(JSON.stringify(expected)===JSON.stringify(receipt.report)){state='succeeded';note='exclusive report created and independently reopened'}
 }
 if(!state)throw Error('effect or outcome unverified');
 const evidence={...expect,executionStopped:true,effect:receipt.effect,outcome:receipt.outcome};
 if(receipt.backend==='native-fixture'){evidence.interrupted=receipt.interrupted;evidence.rootCode=receipt.rootCode}
 if(receipt.effect==='verified-fixture-pixels'){evidence.skillHash=receipt.skillHash;evidence.inside=receipt.inside;evidence.outside=receipt.outside}
 if(receipt.backend==='file-inventory'){if(receipt.rootPin!==undefined){if(!/^[a-f0-9]{64}$/.test(receipt.rootPin))throw Error('invalid root evidence');evidence.rootPin=receipt.rootPin}evidence.configHash=receipt.configHash;evidence.files=receipt.files.map(f=>({name:f.name,bytes:f.bytes,sha256:f.sha256}));evidence.timing={spawnMs:receipt.timing.spawnMs,spawnToExitMs:receipt.timing.spawnToExitMs}}
 if(receipt.backend==='file-report'){evidence.configHash=receipt.configHash;evidence.files=receipt.files.map(f=>({name:f.name,bytes:f.bytes,sha256:f.sha256}));evidence.report=receipt.report;if(receipt.recovered===true){evidence.recovered=true;note+='; explicit local recovery after durable stop proof'}}
 return c.finish(job.id,job.token,state,note+'; dispatch '+expect.dispatchId,evidence);
}
module.exports={dispatchFor,settleReceipt};
