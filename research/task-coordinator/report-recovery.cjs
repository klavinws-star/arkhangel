'use strict';
// Trusted local adapter only. Uses existing task events, not a new ledger.
const {dispatchFor,settleReceipt}=require('./dispatch-contract.cjs');
const {validateWorkspace,grantHash,resourceKeys,expectedReport,invoke}=require('./workspace-report.cjs');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function current(c,job,cfg){
 const t=c.get(job.id);
 if(!t||t.token!==job.token||!['running','cancel_requested'].includes(t.state)||t.kind!=='file-report'||!same(t.resources,resourceKeys(cfg)))throw Error('stale claim or grant mismatch');
 return dispatchFor(t,'file-report');
}
function record(c,job,cfg,state,payload){
 return c.tx(()=>{
  const d=current(c,job,cfg),h=c.history(job.id);
  if(h.some(e=>e.state===state))throw Error('report dispatch already recorded; no replay');
  if(state==='report_stopped'&&!h.some(e=>e.state==='report_dispatched'))throw Error('missing dispatch evidence');
  if(state==='report_dispatched'&&c.get(job.id).state!=='running')throw Error('not runnable');
  c.event(job.id,state,JSON.stringify({...d,configHash:grantHash(cfg),...payload}));
 });
}
function beginReport(c,job,cfg){return record(c,job,cfg,'report_dispatched',{})}
function stoppedReport(c,job,cfg,files,report){
 const d=current(c,job,cfg);
 if(!same(expectedReport(d.dispatchId,files),report))throw Error('report digest mismatch');
 return record(c,job,cfg,'report_stopped',{files,report});
}
function recoveryEvidence(c,job,cfg){
 const d=current(c,job,cfg),h=c.history(job.id);
 const starts=h.filter(e=>e.state==='report_dispatched'),stops=h.filter(e=>e.state==='report_stopped');
 if(starts.length!==1||stops.length!==1||starts[0].seq>=stops[0].seq)throw Error('durable stop evidence unavailable; retain lock');
 const a=JSON.parse(starts[0].note),s=JSON.parse(stops[0].note);
 for(const x of [a,s])if(x.version!==d.version||x.taskId!==d.taskId||x.dispatchId!==d.dispatchId||x.backend!==d.backend||x.configHash!==grantHash(cfg))throw Error('recovery evidence mismatch');
 if(!Array.isArray(s.files)||s.files.length!==cfg.names.length||s.files.some((f,i)=>f.name!==cfg.names[i])||!same(expectedReport(d.dispatchId,s.files),s.report))throw Error('invalid stopped evidence');
 return s;
}
async function inspectReport(c,job,config){
 const cfg=validateWorkspace(config),s=recoveryEvidence(c,job,cfg);
 const read=await invoke(cfg,s.dispatchId,'verify-report');
 if(!same(read.report,s.report))throw Error('report changed; retain lock');
 return {taskId:job.id,dispatchId:s.dispatchId,report:s.report,files:s.files,decision:'review required; no mutation'};
}
async function acceptReport(c,job,config,expectedSHA){
 const cfg=validateWorkspace(config),proof=await inspectReport(c,job,cfg);
 if(expectedSHA!==proof.report.sha256)throw Error('explicit matching digest required');
 const d=current(c,job,cfg);
 return settleReceipt(c,job,d,{...d,executionStopped:true,effect:'exclusive-report-readback',outcome:'normal',configHash:grantHash(cfg),files:proof.files,report:proof.report,recovered:true});
}
module.exports={beginReport,stoppedReport,inspectReport,acceptReport};
