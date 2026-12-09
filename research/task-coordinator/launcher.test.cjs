'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const {openManager}=require('./task-manager.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('real CLI launch, authenticated host telemetry and graceful quit',async t=>{
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-launch-'))),db=path.join(dir,'state.db');
 const config={db,helper:process.env.ARK_OWNED_FIXTURE,approvedHash:process.env.ARK_OWNED_FIXTURE_SHA,playwright:process.env.PLAYWRIGHT_CORE,chrome:process.env.CHROME_EXE};
 const file=path.join(dir,'config.json');fs.writeFileSync(file,JSON.stringify(config));
 const child=spawn(process.execPath,[path.join(__dirname,'launch-manager.cjs'),file],{stdio:['pipe','pipe','pipe'],windowsHide:true});
 const exit=once(child,'exit');let output='';
 child.stdout.on('data',d=>{output+=d});child.stderr.resume();child.stdin.on('error',()=>{});
 t.after(async()=>{if(child.exitCode===null&&child.signalCode===null){child.kill();await exit}fs.rmSync(dir,{recursive:true,force:true})});
 for(let i=0;i<100&&!/Owner session code \(local only\): [a-f0-9]{64}/.test(output);i++){if(child.exitCode!==null)throw Error('launcher exited');await delay(100)}
 const url=output.match(/ARKHANGEL local QA: (http:\/\/127\.0\.0\.1:\d+)/)?.[1],session=output.match(/Owner session code \(local only\): ([a-f0-9]{64})/)?.[1];
 A(url&&session,'launcher ready');A.equal((await fetch(url+'/api/tasks')).status,401);
 let health;for(let i=0;i<20;i++){const r=await fetch(url+'/api/tasks',{headers:{Authorization:'Bearer '+session}});A.equal(r.status,200);health=(await r.json()).health.admission;if(health.cpuBusy!==null)break;await delay(100)}
 A(Number.isFinite(health.freeMiB));A(Number.isFinite(health.cpuBusy));A([0,1,2].includes(health.limit));
 console.log('actual launcher host telemetry',JSON.stringify(health));
 child.stdin.write('quit\n');child.stdin.end();
 let timer;const result=await Promise.race([exit,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('quit timeout')),20000)})]).finally(()=>clearTimeout(timer));A.equal(result[0],0);
 const m=await openManager({db,helper:config.helper,approvedHash:config.approvedHash});await m.close();
 console.log('PASS CLI exit and lease reacquisition; no task launched');
});
