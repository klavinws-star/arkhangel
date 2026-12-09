'use strict';
// A lab contract, not a live Relay/Agent protocol migration. All receipts
// arrive from a trusted host adapter, not an arbitrary HTTP client.
const {createHash}=require('node:crypto');
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/.test(s);
function dispatchFor(job,backend){
 if(!job||!id(job.id)||!id(job.token)||!['native-fixture','paint-fixture'].includes(backend))throw Error('invalid dispatch');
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
 if(!state)throw Error('effect or outcome unverified');
 const evidence={...expect,executionStopped:true,effect:receipt.effect,outcome:receipt.outcome};
 if(receipt.backend==='native-fixture'){evidence.interrupted=receipt.interrupted;evidence.rootCode=receipt.rootCode}
 if(receipt.effect==='verified-fixture-pixels'){evidence.skillHash=receipt.skillHash;evidence.inside=receipt.inside;evidence.outside=receipt.outside}
 return c.finish(job.id,job.token,state,note+'; dispatch '+expect.dispatchId,evidence);
}
module.exports={dispatchFor,settleReceipt};
