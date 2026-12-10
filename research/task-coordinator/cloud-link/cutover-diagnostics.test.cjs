'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),{randomBytes,createHash}=require('node:crypto'),{spawn}=require('node:child_process'),{once}=require('node:events');
const secret=()=>randomBytes(32).toString('hex'),session=()=>randomBytes(16).toString('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('scoped diagnostics preserve denial and expose no credentials or session IDs',async t=>{
 const relay=process.env.ARK_DIAG_RELAY;A.equal(createHash('sha256').update(fs.readFileSync(relay)).digest('hex'),process.env.ARK_DIAG_RELAY_SHA);
 const site=secret(),agent=secret(),grant=secret(),wrongGrant=secret(),first=session(),second=session();
 const env={};for(const k of ['SystemRoot','WINDIR','SystemDrive','PATH','PATHEXT','COMSPEC','OS','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
 Object.assign(env,{ARKHANGEL_SITE_TOKEN:site,ARKHANGEL_AGENT_TOKEN:agent,ARKHANGEL_FULL_CONTROL:'disabled',ARKHANGEL_WRITE_PROPOSALS:'disabled',ARKHANGEL_PARALLEL_LANES:'enabled',ARKHANGEL_MAINTENANCE:'enabled',ARKHANGEL_TASK_LEDGER:'owner',ARKHANGEL_TASK_LINK_QA_GRANT:grant,ARKHANGEL_TASK_PLANS:'enabled'});
 const p=spawn(process.env.ARK_BUN,[relay],{env,windowsHide:true,stdio:['ignore','pipe','pipe']});
 const ended=once(p,'exit');let output='';p.stdout.on('data',b=>{output=(output+b).slice(-4096)});p.stderr.resume();
 const controls=[];t.after(async()=>{for(const c of controls)c.abort();if(p.exitCode===null&&p.signalCode===null)p.kill();await ended});
 async function until(fn){for(let i=0;i<100;i++){const x=await fn();if(x)return x;await sleep(50)}throw Error('bounded wait expired')}
 const port=await until(()=>{if(p.exitCode!==null)throw Error('fixture Relay exited');return /QA_PORT=(\d+)/.exec(output)?.[1]});
 const origin='http://127.0.0.1:'+port,base={lane:'control',slot:'3',session:first,taskOnly:'1',taskOwnerLedger:'1',taskLink:grant,taskRead:'1',taskCancel:'2',taskPlan:'1'};
 function req(url,key,signal){return fetch(origin+url,{headers:key?{Authorization:'Bearer '+key}:{},signal:signal||AbortSignal.timeout(6000)})}
 function poll(overrides={},key=agent,signal){const q=new URLSearchParams({...base,...overrides});for(const [k,v] of Object.entries(overrides))if(v===null)q.delete(k);return req('/api/agent/next?'+q,key,signal)}
 async function diag(){const r=await req('/api/diagnostics/queue',site);A.equal(r.status,200);const d=await r.json();const raw=JSON.stringify(d);for(const x of [site,agent,grant,wrongGrant,first,second])A(!raw.includes(x),'diagnostic exposed fixture identity');return d.scopedTask}
 console.log("initial diagnostics");const initial=await diag();A.equal(initial.ready,false);A.equal(initial.scopedCount,0);A.equal(initial.lastReject,null);
 console.log("unauthenticated diagnostics");for(const key of [null,agent]){const r=await req('/api/diagnostics/queue',key);A.equal(r.status,401);await r.text()}
 console.log("unauthenticated poll");{const r=await poll({taskLink:wrongGrant},wrongGrant);A.equal(r.status,401);await r.text()}A.deepEqual(await diag(),initial);
 for(const [overrides,reason] of [[{session:null,slot:null},'missingSession'],[{taskLink:wrongGrant},'grantMismatch'],[{taskRead:'0'},'readProtocol'],[{taskCancel:'1'},'cancelProtocol'],[{taskOwnerLedger:'0'},'ownerProtocol']]){
   console.log("checking "+reason);const r=await poll(overrides);A.equal(r.status,403);const body=await r.json();A.match(JSON.stringify(body),/Scoped task agent authorization required/);A(!JSON.stringify(body).includes(reason));const d=await diag();A.equal(d.lastReject,reason);A.equal(d.rejected[reason],1);A.equal(d.ready,false);
 }
 function hold(id){const c=new AbortController();controls.push(c);return poll({session:id},agent,c.signal).catch(()=>null)}
 console.log("first session");const a=hold(first);const one=await until(async()=>{const d=await diag();return d.ready&&d.scopedCount===1?d:null});A(one.planReady);A(!one.conflict);
 console.log("second session");const b=hold(second);const two=await until(async()=>{const d=await diag();return d.scopedCount===2?d:null});A(two.conflict);A.equal(two.ready,false);A.equal(two.planReady,false);
 A.equal(two.rejected.grantMismatch,1);A.equal(Object.values(two.rejected).reduce((a,b)=>a+b,0),5);
 console.log("health");const health=await req('/health');A.equal(health.status,200);A(!JSON.stringify(await health.json()).includes('scopedTask'));
 controls.forEach(c=>c.abort());await Promise.all([a,b]);
 console.log('PASS five denial predicates, site-only diagnostics, unchanged 401/403, sole-session readiness, two-session fail-closed, no credential/identity disclosure');
});
