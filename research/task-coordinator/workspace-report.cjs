'use strict';
// Manual, owner-provisioned QA only. No HTTP/MCP route or implicit approval.
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto');
const {dispatchFor,settleReceipt}=require('./dispatch-contract.cjs');
const {performance}=require('node:perf_hooks');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const sha=b=>createHash('sha256').update(b).digest('hex');
function validateWorkspace(c){
 if(!c||!['helper,names,root,rootPin,sha256','guard,guardSha256,helper,names,root,rootPin,sha256','guard,guardProtocol,guardSha256,helper,names,root,rootPin,sha256'].includes(Object.keys(c).sort().join())||!path.isAbsolute(c.helper)||!path.isAbsolute(c.root)||!hex(c.rootPin)||!hex(c.sha256))throw Error('explicit local workspace grant required');
 if(!Array.isArray(c.names)||c.names.length<1||c.names.length>4||c.names.some(n=>typeof n!=='string'||n.length>128||n.split('/').length>8||!n.split('/').every(p=>/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(p)&&!p.endsWith('.')&&!/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(p)))||new Set(c.names.map(n=>n.toLowerCase())).size!==c.names.length)throw Error('invalid input names');
 const root=fs.realpathSync.native(c.root),helper=fs.realpathSync.native(c.helper);
 if(root!==path.resolve(c.root)||helper!==path.resolve(c.helper))throw Error('explicit canonical paths required');
 if(!fs.statSync(helper).isFile()||sha(fs.readFileSync(helper))!==c.sha256)throw Error('helper pin mismatch');
  if(Object.hasOwn(c,'guard')){
  if((Object.hasOwn(c,'guardProtocol')&&c.guardProtocol!==2)||typeof c.guard!=='string'||!path.isAbsolute(c.guard)||!hex(c.guardSha256))throw Error('explicit guard and pin required');
  const guard=fs.realpathSync.native(c.guard);
  if(guard!==path.resolve(c.guard)||!fs.statSync(guard).isFile()||sha(fs.readFileSync(guard))!==c.guardSha256)throw Error('guard pin mismatch');
  return Object.freeze({...c,root,helper,guard,names:Object.freeze([...c.names])});
 }
 return Object.freeze({...c,root,helper,names:Object.freeze([...c.names])});
}
const grantHash=c=>sha(JSON.stringify(c.guard?[c.guardProtocol===2?"guard-inventory-v2":"guard-v1",c.root,c.rootPin,c.names,c.helper,c.sha256,c.guard,c.guardSha256]:[c.root,c.rootPin,c.names,c.helper,c.sha256]));
const resourceKeys=c=>['fs:qa-inventory','inventory:'+grantHash(c)];
const reportName=id=>'report-'+id.slice(0,52)+'.json';
const digest=f=>f&&Object.keys(f).sort().join()==='bytes,name,sha256'&&typeof f.name==='string'&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=16777216&&hex(f.sha256);
function expectedReport(id,files){
 const bytes=Buffer.from(JSON.stringify({version:1,dispatchId:id,files:files.map(f=>({name:f.name,bytes:f.bytes,sha256:f.sha256}))},null,2)+'\n');
 return {name:reportName(id),bytes:bytes.length,sha256:sha(bytes)};
}
function invoke(c,id,operation,signal){
 if(c.guardProtocol===2)return Promise.reject(Error('inventory-only guard requires checkpoint protocol'));
 if(signal?.aborted)return Promise.reject(Error('cancelled before launch'));
 if(sha(fs.readFileSync(c.helper))!==c.sha256)return Promise.reject(Error('helper pin mismatch'));
 if(c.guard&&sha(fs.readFileSync(c.guard))!==c.guardSha256)return Promise.reject(Error('guard pin mismatch'));
 const challenge=randomBytes(32).toString('hex'),names=operation==='verify-report'?[]:c.names;
 return new Promise((resolve,reject)=>{
  const env={};for(const k of ['SystemRoot','WINDIR','SystemDrive','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
  const started=performance.now();let spawned=null;
  const child=spawn(c.guard||c.helper,c.guard?[c.helper,c.sha256]:[],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});
  let out='',bad=false,done=false;
  const stop=()=>{bad=true;child.kill()};
  const timer=setTimeout(stop,5000);
  const clear=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop)};
  child.stdin.on('error',()=>{});child.stderr.resume();
  child.stdout.on('data',x=>{if(Buffer.byteLength(out)+x.length>4096)stop();else out+=x});
  child.once('spawn',()=>{spawned=performance.now();if(bad)child.kill();else child.stdin.end(JSON.stringify({version:2,dispatchId:id,challenge,root:c.root,rootPin:c.rootPin,operation,names}))});
  child.once('error',e=>{done=true;clear();reject(e)});
  child.once('close',code=>{
   clear();if(done)return;done=true;
   try{
    if(bad||code!==0||spawned===null)throw Error('workspace outcome unconfirmed');
    const r=JSON.parse(out),withReport=operation!=='inventory';
    if(Object.keys(r).sort().join()!==(withReport?'challenge,dispatchId,files,report,rootPin,version':'challenge,dispatchId,files,rootPin,version')||r.version!==2||r.dispatchId!==id||r.challenge!==challenge||r.rootPin!==c.rootPin||!Array.isArray(r.files)||r.files.length!==names.length||r.files.some((f,i)=>!digest(f)||f.name!==names[i])||(withReport&&(!digest(r.report)||r.report.name!==reportName(id))))throw Error('workspace response mismatch');
    resolve({...r,timing:{spawnMs:Math.round(spawned-started),spawnToExitMs:Math.round(performance.now()-spawned)}});
   }catch(e){reject(e)}
  });
  signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();
 });
}
async function runReport({coordinator:c,job,config,signal}){
 const cfg=validateWorkspace(config),d=dispatchFor(job,'file-report');
 if(cfg.guardProtocol===2)throw Error('inventory-only guard cannot write reports');
 if(c.get(job.id)?.token!==job.token||c.get(job.id)?.state!=='running'||job.kind!=='file-report'||JSON.stringify(job.resources)!==JSON.stringify(resourceKeys(cfg)))throw Error('stale claim or grant mismatch');
 // Any failure after claim leaves existing lock intact. Never retry a write.
 const recovery=require('./report-recovery.cjs');recovery.beginReport(c,job,cfg);
 const result=await invoke(cfg,d.dispatchId,'report',signal);
 const expected=expectedReport(d.dispatchId,result.files);
 if(JSON.stringify(expected)!==JSON.stringify(result.report))throw Error('created report digest mismatch');
 recovery.stoppedReport(c,job,cfg,result.files,expected);
 const readback=await invoke(cfg,d.dispatchId,'verify-report',signal);
 if(JSON.stringify(expected)!==JSON.stringify(readback.report))throw Error('readback mismatch');
 return settleReceipt(c,job,d,{...d,executionStopped:true,effect:'exclusive-report-readback',outcome:'normal',configHash:grantHash(cfg),files:result.files,report:expected});
}
async function runPinnedInventory({coordinator:c,job,config,signal,onProgress,workspaceId}){
 const cfg=validateWorkspace(config),d=dispatchFor(job,'file-inventory');
 const keys=workspaceId===undefined?resourceKeys(cfg):require('./local-workspaces.cjs').keys(workspaceId,cfg);
 if(workspaceId!==undefined&&cfg.guardProtocol!==2)throw Error('guard v2 required');
 if(c.get(job.id)?.token!==job.token||c.get(job.id)?.state!=='running'||job.kind!=='file-inventory'||JSON.stringify(job.resources)!==JSON.stringify(keys))throw Error('stale claim or grant mismatch');
 const r=cfg.guardProtocol===2?await require('./cancellable-inventory.cjs').runGuardedInventory(cfg,d.dispatchId,signal,onProgress):await invoke(cfg,d.dispatchId,'inventory',signal);
 if(r.cancelled===true)return settleReceipt(c,job,d,{...d,executionStopped:true,effect:'read-only-inventory-discarded',outcome:'cancelled',configHash:grantHash(cfg),rootPin:cfg.rootPin,proof:r.proof,timing:r.timing});
 return settleReceipt(c,job,d,{...d,executionStopped:true,effect:'read-only-inventory',outcome:'normal',configHash:grantHash(cfg),files:r.files,timing:r.timing,rootPin:cfg.rootPin});
}
module.exports={validateWorkspace,grantHash,resourceKeys,reportName,expectedReport,invoke,runReport,runPinnedInventory};
