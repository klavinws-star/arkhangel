'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{create}=require('../apps/workbench/server.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'wb-rate-')),app=create(path.join(root,'fixture.db')),pw='Synthetic-rate-only-6201';
(async()=>{app.m.createUser('owner',pw);await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.server.address().port;async function login(name,password){const r=await fetch(url+'/api/login',{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify({name,password})});return{status:r.status,code:(await r.json()).code||'OK'}}
 const attempts=[];for(let i=0;i<12;i++)attempts.push(await login('unknown_user','wrong'));const actual=await login('owner',pw),baseline=process.argv.includes('--baseline');
 if(baseline){assert.equal(actual.code,'LIMIT');console.log('REPRO: unrelated valid account denied by global 12-attempt cap')}else{assert.equal(actual.status,200);assert.ok(attempts.slice(6).every(x=>x.code==='LIMIT'));console.log('PASS repeated attempts against one name blocked, unrelated valid account allowed')}
 fs.writeFileSync(path.join(__dirname,'evidence',baseline?'rate-baseline.json':'rate-fixed.json'),JSON.stringify({attempts,unrelatedValidAccount:actual,baseline,method:'isolated fixture; not a production auth audit'},null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>app.close());
