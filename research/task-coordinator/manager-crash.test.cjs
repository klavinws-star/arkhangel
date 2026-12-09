'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {fork}=require('node:child_process'),{once}=require('node:events');
const {openManager}=require('./task-manager.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn){for(let i=0;i<100;i++){const v=await fn();if(v)return v;await sleep(50)}throw Error('deadline')}
function api(m,url,b){return fetch(m.url+url,{method:b===undefined?'GET':'POST',headers:{Authorization:'Bearer '+m.session,...(b===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:b===undefined?undefined:JSON.stringify(b)})}
if(process.argv[2]==='child'){
 openManager({db:process.argv[3],helper:process.env.ARK_OWNED_FIXTURE,approvedHash:process.env.ARK_OWNED_FIXTURE_SHA,resourceSample:()=>({freeMiB:4096,totalMiB:16384,cpuBusy:20})}).then(m=>process.send({url:m.url,session:m.session})).catch(()=>process.exit(1));
}else test('actual manager crash frees owner lease but never replays running task',async t=>{
 const d=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-crash-'))),db=path.join(d,'state.db');
 const config={db,helper:process.env.ARK_OWNED_FIXTURE,approvedHash:process.env.ARK_OWNED_FIXTURE_SHA,resourceSample:()=>({freeMiB:4096,totalMiB:16384,cpuBusy:20})};
 const child=fork(__filename,['child',db],{stdio:['ignore','ignore','ignore','ipc']});const exited=once(child,'exit');let m;
 t.after(async()=>{if(child.exitCode===null&&child.signalCode===null){child.kill();await exited}if(m)await m.close();await sleep(500);fs.rmSync(d,{recursive:true,force:true})});
 const [remote]=await Promise.race([once(child,'message'),exited.then(()=>{throw Error('child exited')})]);
 await A.rejects(openManager(config),/lease unavailable/);
 let r=await api(remote,'/api/tasks',{kind:'native-cancel'});A.equal(r.status,201);const {id}=await r.json();
 r=await api(remote,'/api/tasks',{kind:'native-check'});A.equal(r.status,201);const pending=(await r.json()).id;
 await waitFor(async()=>{let x=(await (await api(remote,'/api/tasks')).json()).tasks;return x.some(t=>t.id===id&&t.state==='running')&&x.some(t=>t.id===pending&&t.state==='queued')});
 await sleep(350);A(child.kill());await exited;
 m=await openManager(config);
 A.equal((await api(m,'/api/tasks', {kind:'shell'})).status,400);
 let x=(await (await api(m,'/api/tasks')).json()).tasks;
 A.equal(x.find(t=>t.id===id).state,'running');A.equal(x.find(t=>t.id===id).needsReview,true);
 A.equal((await api(m,'/api/resume',{})).status,200);await sleep(300);
 x=(await (await api(m,'/api/tasks')).json()).tasks;
 A.equal(x.find(t=>t.id===pending).state,'queued');A.equal(x.find(t=>t.id===id).history.filter(e=>e.state==='running').length,1);
 A.equal((await api(m,'/api/cancel',{id})).status,409);
 console.log('PASS actual child-manager termination, OS-backed lease reacquired, unresolved dispatch not replayed');
});
