'use strict';
// Host-provisioned QA config only. No path/command API for remote callers.
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto'),{performance}=require('node:perf_hooks');
const {dispatchFor,settleReceipt}=require('./dispatch-contract.cjs');
const workspace=require('./workspace-report.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
function validateConfig(config){
 if(config&&Object.hasOwn(config,'rootPin'))return workspace.validateWorkspace(config);
 if(!config||Object.keys(config).sort().join()!=='helper,names,root,sha256')throw Error('invalid inventory config');
 if(!path.isAbsolute(config.helper)||!path.isAbsolute(config.root)||!(/^[a-f0-9]{64}$/.test(config.sha256)))throw Error('explicit host paths and pin required');
 if(!Array.isArray(config.names)||config.names.length<1||config.names.length>4||config.names.some(n=>typeof n!=='string'||n.length>128||!n.split('/').every(p=>/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(p)&&!p.endsWith('.')&&!/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(p)))||new Set(config.names.map(n=>n.toLowerCase())).size!==config.names.length)throw Error('invalid inventory names');
 const root=fs.realpathSync.native(config.root);
 // Only a separately provisioned directory; no implicit canonicalization of aliases.
 if(root.toLowerCase()!==path.resolve(config.root).toLowerCase())throw Error('canonical root required');
 if(sha(fs.readFileSync(config.helper))!==config.sha256)throw Error('helper pin mismatch');
 return Object.freeze({...config,root,names:Object.freeze([...config.names])});
}
function configHash(c){if(Object.hasOwn(c,'rootPin'))return workspace.grantHash(c);return sha(JSON.stringify([c.root,c.names,c.sha256]))}
function runInventory({coordinator:c,job,config,signal,onProgress}){
 if(config&&Object.hasOwn(config,'rootPin'))return workspace.runPinnedInventory({coordinator:c,job,config,signal,onProgress});
 const cfg=validateConfig(config),fingerprint=configHash(cfg);
 if(c.get(job.id)?.token!==job.token||c.get(job.id)?.state!=='running'||job.kind!=='file-inventory'||JSON.stringify(job.resources)!==JSON.stringify(['fs:qa-inventory','inventory:'+fingerprint]))throw Error('stale inventory claim or config mismatch');
 const d=dispatchFor(job,'file-inventory'),challenge=randomBytes(32).toString('hex');
 return new Promise((resolve,reject)=>{
  const started=performance.now(),env={};for(const k of ['SystemRoot','WINDIR','SystemDrive','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
  const child=spawn(cfg.helper,[],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});
  let out='',overflow=false,interrupted=false,spawned=null,done=false;
  child.stdin.on('error',()=>{});child.stderr.resume();
  child.stdout.on('data',b=>{if(Buffer.byteLength(out)+b.length>4096){overflow=true;child.kill()}else out+=b});
  const stop=()=>{interrupted=true;child.kill()};
  const timer=setTimeout(stop,5000);
  const clear=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop)};
  child.once('spawn',()=>{spawned=performance.now();if(interrupted)child.kill();else child.stdin.end(JSON.stringify({version:1,dispatchId:d.dispatchId,challenge,root:cfg.root,names:cfg.names}))});
  child.once('error',e=>{done=true;clear();reject(e)});
  child.once('close',code=>{
   clear();if(done)return;done=true;
   try{
    if(interrupted||overflow||code!==0||spawned===null)throw Error('inventory result unconfirmed');
    const r=JSON.parse(out);
    if(Object.keys(r).sort().join()!=='challenge,dispatchId,files,version'||r.version!==1||r.dispatchId!==d.dispatchId||r.challenge!==challenge||!Array.isArray(r.files)||r.files.length!==cfg.names.length||r.files.some((f,i)=>!f||Object.keys(f).sort().join()!=='bytes,name,sha256'||f.name!==cfg.names[i]||!Number.isSafeInteger(f.bytes)||f.bytes<0||f.bytes>16777216||!(/^[a-f0-9]{64}$/.test(f.sha256))))throw Error('inventory response mismatch');
    const timing={spawnMs:Math.round(spawned-started),spawnToExitMs:Math.round(performance.now()-spawned)};
    const result=settleReceipt(c,job,d,{...d,executionStopped:true,effect:'read-only-inventory',outcome:'normal',configHash:fingerprint,files:r.files,timing});
    resolve(result);
   }catch(e){reject(e)} // No confirmed result: keep claim and lock.
  });
  signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();
 });
}
module.exports={runInventory,validateConfig,configHash};
