'use strict';
// Test-only bridge. The host chooses the exact reviewed fixture executable;
// no model-controlled executable, arguments, path, environment or shell.
const fs=require('node:fs'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const {dispatchFor,settleReceipt}=require('./dispatch-contract.cjs');
function runFixture({coordinator:c,job,helper,approvedHash,mode='normal',deadlineMs=2000,cancelAfterMs=null,signal=null}){
 if(!['normal','tree'].includes(mode)||!Number.isInteger(deadlineMs)||deadlineMs<100||deadlineMs>10000||!(/^[a-f0-9]{64}$/).test(approvedHash))throw Error('invalid fixture request');
 if(crypto.createHash('sha256').update(fs.readFileSync(helper)).digest('hex')!==approvedHash)throw Error('unapproved helper');
 if(c.get(job.id)?.token!==job.token||c.get(job.id)?.state!=='running')throw Error('stale claim');
 const dispatch=dispatchFor(job,'native-fixture');
 return new Promise((resolve,reject)=>{
  const env={};for(const k of ['SystemRoot','WINDIR','SystemDrive','TEMP','TMP','PATH','PATHEXT','COMSPEC'])if(process.env[k])env[k]=process.env[k];
  const child=spawn(helper,['run',mode,String(deadlineMs)],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});
  let out='',err='',overflow=false,cancelError;
  child.stdin.on('error',()=>{});child.stdout.on('data',d=>{if(out.length+d.length>4096){overflow=true;return}out+=d});
  child.stderr.on('data',d=>{if(err.length+d.length<=4096)err+=d});
  const timer=setTimeout(()=>{child.kill()},deadlineMs+8000);
  const requestCancel=()=>{
   try{c.cancel(job.id);child.stdin.write('cancel\n')}catch(e){cancelError=e;child.stdin.end()}
  };
  const cancelTimer=cancelAfterMs===null?null:setTimeout(requestCancel,cancelAfterMs);
  if(signal){signal.addEventListener("abort",requestCancel,{once:true});if(signal.aborted)requestCancel()}
  const clear=()=>{clearTimeout(timer);if(cancelTimer)clearTimeout(cancelTimer);signal?.removeEventListener("abort",requestCancel)};
  child.once('error',e=>{clear();reject(e)});
  child.once('close',code=>{
   clear();
   try{
    if(cancelError)throw cancelError;
    if(code!==0||overflow)throw Error('no trusted exit proof');
    const r=JSON.parse(out);
    if(r.protocol!==1||r.treeEmpty!==true||typeof r.interrupted!=='boolean'||!Number.isInteger(r.rootCode))throw Error('no trusted exit proof');
    // Only this synthetic fixture has no external side effects. Generic
    // application tasks must independently verify effects before settlement.
    settleReceipt(c,job,dispatch,{...dispatch,executionStopped:r.treeEmpty,effect:'synthetic-no-external-effect',outcome:r.outcome,interrupted:r.interrupted,rootCode:r.rootCode});
    resolve(r);
   }catch(e){reject(e)} // missing proof retains lock; no replay
  });
 });
}
module.exports={runFixture};
