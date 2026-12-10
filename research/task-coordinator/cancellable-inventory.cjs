'use strict';
// Host-provisioned guard v2, read-only inventory. The caller never chooses
// executable/arguments or acknowledges its own stop. Progress is provisional.
const fs=require('node:fs'),{spawn}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto'),{performance}=require('node:perf_hooks');
const sha=b=>createHash('sha256').update(b).digest('hex');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validFile=(f,n)=>f&&Object.keys(f).sort().join()==='bytes,name,sha256'&&f.name===n&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=16777216&&hex(f.sha256);
function runGuardedInventory(cfg,id,signal,onProgress){
 if(!cfg.guard||cfg.guardProtocol!==2||!hex(id)||signal?.aborted)throw Error('cancellable inventory unavailable or cancelled before launch');
 if(sha(fs.readFileSync(cfg.helper))!==cfg.sha256||sha(fs.readFileSync(cfg.guard))!==cfg.guardSha256)throw Error('helper pin mismatch');
 const challenge=randomBytes(32).toString('hex');
 return new Promise((resolve,reject)=>{
  const env={};for(const k of ['SystemRoot','WINDIR','SystemDrive','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
  const started=performance.now(),child=spawn(cfg.guard,['--inventory-cancellable',cfg.helper,cfg.sha256],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});
  let diagnostic="",stderr="";let spawned=null,buffer=Buffer.alloc(0),bad=false,done=false,ready=false,cancelSent=false,final=null;
  const progress=[];
  function fail(reason){bad=true;diagnostic=String(reason||"deadline or bounds").slice(0,200);child.kill()}
  function sendCancel(){if(!cancelSent&&spawned!==null&&!final&&!bad){cancelSent=true;child.stdin.write('cancel\n')}}
  const timer=setTimeout(fail,5000);
  const clear=()=>{clearTimeout(timer);signal?.removeEventListener('abort',sendCancel)};
  child.stdin.on('error',()=>{if(!final)bad=true});child.stderr.on("data",b=>{if(stderr.length<1024)stderr+=b.toString("utf8").slice(0,1024-stderr.length)});
  child.once('spawn',()=>{spawned=performance.now();child.stdin.write(JSON.stringify({version:2,dispatchId:id,challenge,root:cfg.root,rootPin:cfg.rootPin,operation:'inventory',names:cfg.names})+'\n');if(signal?.aborted)sendCancel()});
  signal?.addEventListener('abort',sendCancel,{once:true});
  child.stdout.on('data',chunk=>{
   if(bad)return;
   buffer=Buffer.concat([buffer,chunk]);
   if(buffer.length>24576){fail();return}
   for(let pos;(pos=buffer.indexOf(10))>=0;){
    const line=buffer.subarray(0,pos);buffer=buffer.subarray(pos+1);
    try{
     if(line.length>4096||final)throw Error('invalid guard frame');
     const e=JSON.parse(line.toString('utf8'));
     if(e.protocol!==2||e.dispatchId!==id||e.challenge!==challenge||!Number.isSafeInteger(e.filesRead))throw Error('guard frame binding');
     if(e.event==='started'&&!ready&&e.filesRead===0){ready=true;continue}
     if(!ready)throw Error('guard startup missing');
     if(e.event==='progress'){
      const i=progress.length,p=e.progress;
      if(i>=cfg.names.length||e.filesRead!==i+1||p?.event!=='file-read'||p.index!==i||!validFile(p.file,cfg.names[i]))throw Error('invalid checkpoint');
      progress.push(p.file);
      // Optional trusted host observer (never supplied over HTTP/MCP).
      // The guard's existing hard deadline also bounds an async observer.
      const advance=()=>{if(done||bad||final)return;if(signal?.aborted)sendCancel();else if(!cancelSent)child.stdin.write('next\n')};
      const observed=onProgress?.(Object.freeze({...p.file}),i);
      if(observed&&typeof observed.then==='function')Promise.resolve(observed).then(advance,e=>{if(!done&&!final)fail(e?.message)});
      else advance();
      continue;
     }
     if(e.event==='cancelled'&&cancelSent&&e.treeEmpty===true&&e.rootExited===true&&Number.isSafeInteger(e.activeBefore)&&e.activeBefore>0&&e.activeBefore<=0xffffffff&&e.filesRead===progress.length&&!Object.hasOwn(e,'response')){
      final={cancelled:true,proof:{guardProtocol:2,treeEmpty:true,rootExited:true,activeBefore:e.activeBefore,filesRead:progress.length}};
     }else if(e.event==='completed'&&e.treeEmpty===true&&e.rootExited===true&&e.filesRead===cfg.names.length&&progress.length===cfg.names.length){
      const r=e.response;
      if(!r||Object.keys(r).sort().join()!=='challenge,dispatchId,files,rootPin,version'||r.version!==2||r.dispatchId!==id||r.challenge!==challenge||r.rootPin!==cfg.rootPin||!Array.isArray(r.files)||r.files.length!==progress.length||!r.files.every((f,i)=>validFile(f,cfg.names[i])&&f.bytes===progress[i].bytes&&f.sha256===progress[i].sha256))throw Error('result differs from checkpoints');
      final={...r,cancelled:false};
     }else throw Error('unconfirmed inventory result '+JSON.stringify({event:e.event,treeEmpty:e.treeEmpty,rootExited:e.rootExited,activeBefore:e.activeBefore,filesRead:e.filesRead,checkpoints:progress.length,response:Object.hasOwn(e,'response')}));
    }catch(e){fail(e.message);return}
   }
   if(buffer.length>4096)fail();
  });
  child.once('error',e=>{done=true;clear();reject(e)});
  child.once('close',code=>{
   clear();if(done)return;done=true;
   if(code!==0||bad||!final||buffer.length||spawned===null){reject(Error('cancellable inventory stop or result unconfirmed: '+JSON.stringify({code,bad,ready,checkpoints:progress.length,cancelSent,terminal:!!final,diagnostic,stderr:stderr.slice(0,300)})));return}
   resolve({...final,timing:{spawnMs:Math.round(spawned-started),spawnToExitMs:Math.round(performance.now()-spawned)}});
  });
 });
}
module.exports={runGuardedInventory};
