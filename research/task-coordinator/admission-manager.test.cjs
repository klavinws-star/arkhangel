'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openManager}=require('./task-manager.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){const v=await fn();if(v)return v;await sleep(100)}throw Error('deadline')}
test('resource gate queues work, auto resumes on recovery, and never gates stop',async t=>{
 const d=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-admission-')));
 let sample={freeMiB:575,totalMiB:16384,cpuBusy:30};
 const m=await openManager({db:path.join(d,'state.db'),helper:process.env.ARK_OWNED_FIXTURE,approvedHash:process.env.ARK_OWNED_FIXTURE_SHA,resourceSample:()=>sample});
 t.after(async()=>{await m.close();fs.rmSync(d,{recursive:true,force:true})});
 const api=async(url,b)=>{const r=await fetch(m.url+url,{method:b===undefined?'GET':'POST',headers:{Authorization:'Bearer '+m.session,...(b===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:b===undefined?undefined:JSON.stringify(b)});A(r.ok);return r.json()};
 const status=()=>api('/api/tasks');
 const {id}=await api('/api/tasks',{kind:'native-cancel'});
 await sleep(650);let x=await status();A.equal(x.health.admission.limit,0);A.equal(x.tasks.find(t=>t.id===id).state,'queued');A.equal(x.tasks.find(t=>t.id===id).waitReason,'user-memory-reserve');
 sample={...sample,freeMiB:4096};
 await until(async()=> (await status()).tasks.some(t=>t.id===id&&t.state==='running'));
 sample={...sample,freeMiB:575};
 await until(async()=> (await status()).health.admission.limit===0);
 const next=await api('/api/tasks',{kind:'native-check'});
 await api('/api/stop',{});
 await until(async()=> (await status()).tasks.some(t=>t.id===id&&t.state==='cancelled'));
 sample={...sample,freeMiB:4096};
 await sleep(1100);x=await status();A.equal(x.tasks.find(t=>t.id===next.id).state,'queued');A.equal(x.tasks.find(t=>t.id===next.id).waitReason,'owner-paused');
 await api('/api/resume',{});
 await until(async()=> (await status()).tasks.some(t=>t.id===next.id&&t.state==='succeeded'));
 console.log('PASS controlled telemetry + actual native processes + stop under pressure');
});
