'use strict';
// Local marketplace stdio client. The owner panel, not the plugin, owns the
// existing manager and grants access. No manager launch or credential on disk.
const net=require('node:net'),path=require('node:path');
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const pipe=process.argv[2];
if(process.argv.length!==3||!/^arkhangel-task-[a-f0-9]{32}$/.test(pipe||''))throw Error('Explicit local owner pipe required');
const empty={type:'object',properties:{},additionalProperties:false};
const schema=(k,n)=>({type:'object',properties:{[k]:{type:'string',pattern:'^[a-f0-9]{'+n+'}$'}},required:[k],additionalProperties:false});
const catalog=[
 {name:'direct_pc_qa_inventory',description:'Queue read-only inventory of owner-pinned workspace. Reuse requestId only for the same request.',inputSchema:schema('requestId',32)},
 {name:'direct_pc_qa_tasks',description:'Read inventory tasks and verified receipts for the current owner grant.',inputSchema:empty,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}},
 {name:'direct_pc_qa_cancel',description:'Request cancellation of an inventory task belonging to the current grant.',inputSchema:schema('id',64),annotations:{destructiveHint:false,openWorldHint:false}}
];
const methods=new Map(catalog.map(t=>[t.name,t.name.slice('direct_pc_qa_'.length)]));
let grant=null,phase=0;
function acquire(){
 return new Promise((resolve,reject)=>{
  const s=net.createConnection('\\\\.\\pipe\\'+pipe);let chunks=[],size=0,done=false;
  function fail(){if(done)return;done=true;s.destroy();reject(Error('Owner task grant unavailable; start and connect in the Windows panel'))}
  s.setTimeout(3000,fail);s.on('error',fail);s.on('data',b=>{size+=b.length;if(size>8192){fail();return;}chunks.push(b);if(b.includes(10))parse()});
  function parse(){if(done)return;try{
   const g=JSON.parse(Buffer.concat(chunks).toString('utf8')),u=new URL(g.origin);
   if(Object.keys(g).sort().join()!=='grantHash,origin,root,rootPin,token'||!/^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}$/.test(g.origin)||u.origin!==g.origin||!hex(g.token,64)||!hex(g.rootPin,64)||!hex(g.grantHash,64)||typeof g.root!=='string'||!path.isAbsolute(g.root))throw Error();
   done=true;s.end('K');resolve(Object.freeze(g));
  }catch{fail()}}
  s.on('end',()=>{if(!done)fail()});s.on('close',()=>{if(!done)fail()});
 });
}
async function request(g,body){
 const r=await fetch(g.origin+'/api/client',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+g.token,Origin:g.origin,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('Task grant denied or revoked; HTTP '+r.status);
 const reader=r.body.getReader(),chunks=[];let total=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>2097152)throw Error('Task response too large');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
async function call(action,args){
 if(!grant){
  const g=await acquire();
  const b=await request(g,{action:'binding'});
  if(b.root!==g.root||b.rootPin!==g.rootPin||b.grantHash!==g.grantHash)throw Error('Owner binding mismatch');
  grant=g; // Never silently switch grants after successful binding.
 }
 const b=await request(grant,{action:'binding'});
 if(b.root!==grant.root||b.rootPin!==grant.rootPin||b.grantHash!==grant.grantHash)throw Error('Owner binding mismatch');
 return request(grant,{action,...args});
}
const rpc=(id,result)=>({jsonrpc:'2.0',id,result});
const err=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
async function handle(q){
 const id=q?.id??null,hasId=q&&Object.hasOwn(q,'id');
 if(!q||q.jsonrpc!=='2.0'||typeof q.method!=='string'||(hasId&&typeof id!=='string'&&!Number.isSafeInteger(id)))return err(null,-32600,'Invalid request');
 if(q.method==='notifications/initialized'&&!hasId){if(phase===1)phase=2;return null}
 if(!hasId)return null;
 if(q.method==='initialize'){
  if(phase!==0)return err(id,-32600,'Already initialized');
  phase=1;const v=q.params?.protocolVersion;
  return rpc(id,{protocolVersion:['2024-11-05','2025-03-26','2025-06-18','2025-11-25'].includes(v)?v:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'arkhangel-local-tasks',version:'0.9.2'}});
 }
 if(phase!==2)return err(id,-32000,'Initialization required');
 if(q.method==='ping')return rpc(id,{});
 if(q.method==='tools/list')return rpc(id,{tools:catalog});
 if(q.method!=='tools/call')return err(id,-32601,'Method not found');
 const action=methods.get(q.params?.name),a=q.params?.arguments??{};
 if(!action||!a||typeof a!=='object'||Array.isArray(a))return err(id,-32602,'Invalid tool arguments');
 const keys=Object.keys(a).join();
 if(action==='inventory'?(keys!=='requestId'||!hex(a.requestId,32)):action==='cancel'?(keys!=='id'||!hex(a.id,64)):keys!=='')return err(id,-32602,'Strict scoped arguments required');
 try{const data=await call(action,a);return rpc(id,{isError:false,content:[{type:'text',text:JSON.stringify(data)}]})}
 catch(e){return rpc(id,{isError:true,content:[{type:'text',text:JSON.stringify({error:'Local task operation denied or unconfirmed. Verify owner panel; do not retry automatically.'})}]})}
}
(async()=>{
 let pending=Buffer.alloc(0);
 for await(const raw of process.stdin){
  const chunk=Buffer.from(raw);let start=0;
  while(start<chunk.length){
   const end=chunk.indexOf(10,start),stop=end<0?chunk.length:end;
   if(pending.length+stop-start>16384)throw Error('Frame too large');
   pending=Buffer.concat([pending,chunk.subarray(start,stop)]);
   if(end<0)break;
   let q;try{q=JSON.parse(pending.toString('utf8'))}catch{q=null}
   pending=Buffer.alloc(0);start=end+1;const r=await handle(q);if(r)process.stdout.write(JSON.stringify(r)+'\n');
  }
 }
 if(pending.length)throw Error('Truncated frame');
})().catch(()=>{console.error('Local task transport stopped or unconfirmed');process.exitCode=1});
