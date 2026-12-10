'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomBytes,createHash,createHmac}=require('node:crypto'),{spawn}=require('node:child_process'),{once}=require('node:events'),{DatabaseSync}=require('node:sqlite');
const secret=()=>randomBytes(32).toString('hex'),sha=b=>createHash('sha256').update(b).digest('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){const x=await fn();if(x)return x;await sleep(50)}throw Error('bounded wait expired')}
test('real Relay fences unnegotiated and wrong-session results; malformed acknowledgement survives restart',async t=>{
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-relay-fence-'))),dbPath=path.join(dir,'relay.db');
 const site=secret(),agent=secret(),grantId=secret(),session=randomBytes(16).toString('hex'),other=randomBytes(16).toString('hex');
 const db=new DatabaseSync(dbPath);db.exec("PRAGMA journal_mode=DELETE;PRAGMA synchronous=FULL;PRAGMA user_version=1;CREATE TABLE relay_meta(singleton INTEGER PRIMARY KEY CHECK(singleton=1),owner TEXT NOT NULL,format TEXT NOT NULL CHECK(format='arkhangel-relay-outcomes-1'));CREATE TABLE relay_outcomes(digest TEXT PRIMARY KEY NOT NULL CHECK(length(digest)=64),state TEXT NOT NULL CHECK(state IN ('assigned','settled','unknown'))) WITHOUT ROWID;CREATE INDEX relay_state_idx ON relay_outcomes(state);INSERT INTO relay_meta VALUES(1,'','arkhangel-relay-outcomes-1');");db.close();
 let proc,ended,origin;
 async function stop(){if(proc){if(proc.exitCode===null&&proc.signalCode===null)proc.kill();await ended;proc=null}}
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true,force:true})});
 const relayFile=process.env.ARK_CLOUD_RELAY;A.equal(sha(fs.readFileSync(relayFile)),process.env.ARK_CLOUD_RELAY_SHA);
 async function start(enabled){const env={};for(const k of ['SystemRoot','WINDIR','SystemDrive','PATH','PATHEXT','COMSPEC','OS','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
 Object.assign(env,{ARKHANGEL_SITE_TOKEN:site,ARKHANGEL_AGENT_TOKEN:agent,ARKHANGEL_FULL_CONTROL:'disabled',ARKHANGEL_WRITE_PROPOSALS:'disabled',ARKHANGEL_PARALLEL_LANES:'enabled',ARKHANGEL_MAINTENANCE:'enabled',ARKHANGEL_DURABLE_RELAY:'enabled',ARKHANGEL_RELAY_DB:dbPath,...(enabled?{ARKHANGEL_TASK_LINK_QA_GRANT:grantId}:{})});
 proc=spawn(process.env.ARK_BUN,[relayFile],{env,windowsHide:true,stdio:['ignore','pipe','pipe']});ended=once(proc,'exit');let output='';proc.stdout.on('data',b=>output=(output+b).slice(-4096));proc.stderr.resume();
 const port=await until(()=>{if(proc.exitCode!==null)throw Error('Relay exited');return /QA_PORT=(\d+)/.exec(output)?.[1]});origin='http://127.0.0.1:'+port}
 function rows(){const d=new DatabaseSync(dbPath,{readOnly:true});try{return d.prepare('SELECT digest,state FROM relay_outcomes').all().map(r=>({...r}))}finally{d.close()}}
 function token(){const now=Math.floor(Date.now()/1000),body=Buffer.from(JSON.stringify({type:'access',iss:'http://127.0.0.1',aud:'http://127.0.0.1/mcp',sub:'owner',scope:'pc:tasks',iat:now,exp:now+120})).toString('base64url');return body+'.'+createHmac('sha256','arkhangel-oauth-v1:'+site).update(body).digest('base64url')}
 let seq=0;async function rpc(method,params){const r=await fetch(origin+'/mcp',{method:'POST',headers:{Authorization:'Bearer '+token(),'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++seq,method,params}),signal:AbortSignal.timeout(26000)});return r.json()}
 const call=requestId=>rpc('tools/call',{name:'direct_pc_qa_inventory',arguments:{grantId,requestId}});
 const diag=async()=>{const r=await fetch(origin+'/api/diagnostics/queue',{headers:{Authorization:'Bearer '+site}});A(r.ok);return r.json()};
 const poll=(sid,g,modern=true,lane='control')=>fetch(origin+'/api/agent/next?lane='+lane+'&slot='+(lane==='read'?0:3)+'&outcomeProtocol=1&session='+sid+'&taskLink='+g+(modern?'&taskRead=1&taskCancel=2':''),{headers:{Authorization:'Bearer '+agent},signal:AbortSignal.timeout(16000)}).then(r=>r.json());
 const result=(id,sid,response)=>fetch(origin+'/api/agent/result',{method:'POST',headers:{Authorization:'Bearer '+agent,'Content-Type':'application/json'},body:JSON.stringify({id,session:sid,response})});
 await start(false);
 const off=(await rpc('tools/list',{})).result.tools;A.equal(off.filter(x=>x.name.startsWith('direct_pc_qa_')).length,0);await stop();
 await start(true);
 const unready=await call('1'.repeat(32));A.equal(unready.result.isError,true);A.deepEqual(rows(),[]);
 // An old client, even with the grant identifier, is not compatible.
 const legacy=poll(session,grantId,false).catch(()=>null);
 await until(async()=> (await diag()).maintenance.agentOnline);
 A.equal((await diag()).maintenance.taskLinkReady,false);
 A.equal((await call('4'.repeat(32))).result.isError,true);A.deepEqual(rows(),[]);
 await stop();await legacy;await start(true);
 // A compatible control poll negotiates the exact grant and assigned session.
 const pending=poll(session,grantId);await until(async()=> (await diag()).maintenance.taskLinkReady);
 const requestId='2'.repeat(32),request=call(requestId);
 const job=await pending;A.equal(job.name,'qa_inventory');A.equal(job.arguments.grantId,grantId);A.equal(job.arguments.requestId,requestId);A.equal(job.outcomeProtocol,1);
 A.deepEqual(rows(),[{digest:sha(job.id),state:'assigned'}]);
 const fake={jsonrpc:'2.0',id:1,result:{isError:false,content:[{type:'text',text:JSON.stringify({grantId,requestId,id:'a'.repeat(64),accepted:true,reused:false})}]}};
 const stale=await result(job.id,other,fake);A.equal(stale.status,404);A.equal(rows()[0].state,'assigned');
 // No file work has been executed: this is a protocol-only injected result.
 const wrong={...fake,result:{...fake.result,content:[{type:'text',text:JSON.stringify({grantId:'0'.repeat(64),requestId,id:'a'.repeat(64),accepted:true,reused:false})}]}};
 A.equal((await result(job.id,session,wrong)).status,200);
 A.equal((await request).result.isError,true);A.deepEqual(rows(),[{digest:sha(job.id),state:'unknown'}]);
 A.equal((await result(job.id,session,fake)).status,404);
 await stop();await start(true);
 A.equal(rows()[0].state,'unknown');
 const p=poll(session,grantId).catch(()=>null);await until(async()=> (await diag()).maintenance.taskLinkReady);
 A.equal((await call('3'.repeat(32))).result.isError,true);A.equal(rows().length,1);A.equal(rows()[0].state,'unknown');
 const readPoll=poll(session,grantId,true,'read');
 const readRequest=rpc('tools/call',{name:'direct_pc_qa_tasks',arguments:{grantId}});
 const readJob=await readPoll;A.equal(readJob.name,'qa_tasks');A.equal(readJob.lane,'read');A.equal(readJob.outcomeProtocol,undefined);
 const projection={jsonrpc:'2.0',id:1,result:{isError:false,content:[{type:'text',text:JSON.stringify({grantId,tasks:[]})}]}};
 A.equal((await result(readJob.id,other,projection)).status,404);
 A.equal((await result(readJob.id,session,projection)).status,200);
 A.equal((await readRequest).result.isError,false);
 A.equal(rows().length,1);A.equal(rows()[0].state,'unknown');
 await stop();await p;
 console.log('PASS default off, unnegotiated denial, wrong session rejection, malformed result unknown, restart fence (injected protocol result; no file execution)');
});
