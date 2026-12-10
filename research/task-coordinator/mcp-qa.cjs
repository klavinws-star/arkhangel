'use strict';
// Local owner-invoked MCP compatibility candidate (2025-11-25).
// Reuses the existing manager, grants and ledger. No external listener,
// arbitrary paths/commands, write operations, learning approval or queue resume.
const {configuration}=require('./launch-manager.cjs');
const {openManager}=require('./task-manager.cjs');
const MAX_FRAME=16384;
async function* frames(input){
 let pending=Buffer.alloc(0);
 for await(const raw of input){
  const chunk=Buffer.isBuffer(raw)?raw:Buffer.from(raw);let start=0;
  while(start<chunk.length){
   const end=chunk.indexOf(10,start),stop=end<0?chunk.length:end;
   if(pending.length+stop-start>MAX_FRAME)throw Error('Frame too large');
   pending=Buffer.concat([pending,chunk.subarray(start,stop)]);
   if(end<0)break;
   const line=pending.toString('utf8');pending=Buffer.alloc(0);start=end+1;yield line;
  }
 }
 if(pending.length)throw Error('Truncated frame');
}
const empty={type:'object',properties:{},additionalProperties:false};
const idSchema={type:'object',properties:{id:{type:'string',minLength:1,maxLength:64}},required:['id'],additionalProperties:false};
const catalog=[
 {name:'qa_status',description:'Read the local task manager health and queue state.',inputSchema:empty,annotations:{readOnlyHint:true}},
 {name:'qa_tasks',description:'Read task status and verified evidence from the local QA database.',inputSchema:empty,annotations:{readOnlyHint:true}},
 {name:'qa_inventory',description:'Queue read-only SHA-256 inventory of the locally provisioned pinned workspace. No arbitrary paths. Owner pause is respected.',inputSchema:empty},
 {name:'qa_cancel',description:'Cancel only a task created by this connection.',inputSchema:idSchema},
 {name:'qa_stop',description:'Pause the queue and stop owned tasks; only the local owner may resume.',inputSchema:empty}
];
async function main(){
 const args=process.argv.slice(2);
 if(args.length!==2||args[1]!=='--owner-allow-read-only')throw Error('Explicit local owner launch required');
 const c=configuration(args[0]);
 if(!c.inventory?.rootPin||!c.inventory?.guard)throw Error('Pinned guarded workspace required');
 const manager=await openManager({db:c.db,helper:c.helper,approvedHash:c.approvedHash,inventoryConfig:c.inventory});
 const created=new Set();let phase=0;
 const rpc=(id,result)=>({jsonrpc:'2.0',id,result});
 const err=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
 const result=(data,isError=false)=>({content:[{type:'text',text:JSON.stringify(data)}],isError});
 async function api(route,body){
  const r=await fetch(manager.url+route,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+manager.session,...(body===undefined?{}:{Origin:manager.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error('manager rejected request: '+r.status);return r.json();
 }
 async function handle(q){
  const id=q?.id??null,hasId=q&&Object.hasOwn(q,'id');
  if(!q||q.jsonrpc!=='2.0'||typeof q.method!=='string'||(hasId&&typeof id!=='string'&&!Number.isSafeInteger(id)))return err(null,-32600,'Invalid request');
  if(q.method==='notifications/initialized'&&!hasId){if(phase===1)phase=2;return null}
  if(!hasId)return null;
  if(q.method==='initialize'){
   if(phase!==0)return err(id,-32600,'Already initialized');
   phase=1;return rpc(id,{protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'arkhangel-qa',version:'0.9.1'}});
  }
  if(phase!==2)return err(id,-32000,'Initialization required');
  if(q.method==='ping')return rpc(id,{});
  if(q.method==='tools/list')return rpc(id,{tools:catalog});
  if(q.method!=='tools/call')return err(id,-32601,'Method not found');
  const p=q.params,a=p?.arguments??{};
  if(!p||!catalog.some(t=>t.name===p.name)||!a||typeof a!=='object'||Array.isArray(a))return err(id,-32602,'Invalid tool arguments');
  if(p.name==='qa_cancel'?Object.keys(a).join()!=='id'||typeof a.id!=='string'||!created.has(a.id):Object.keys(a).length!==0)return err(id,-32602,'Arguments or task scope denied');
  try{
   let data;
   switch(p.name){
    case 'qa_status':{const s=await api('/api/tasks');data={enabled:s.enabled,stopping:s.stopping,health:s.health,taskCount:s.tasks.length};break}
    case 'qa_tasks':{const s=await api('/api/tasks');data={enabled:s.enabled,tasks:s.tasks.map(t=>({id:t.id,kind:t.kind,state:t.state,waitReason:t.waitReason,needsReview:t.needsReview,receipt:t.receipt}))};break}
    case 'qa_inventory':if(created.size>=20)throw Error('Connection task limit');data=await api('/api/tasks',{kind:'file-inventory'});created.add(data.id);break;
    case 'qa_cancel':data=await api('/api/cancel',{id:a.id});break;
    case 'qa_stop':data=await api('/api/stop',{});break;
   }
   return rpc(id,result(data));
  }catch(e){return rpc(id,result({error:e.message},true))}
 }

 try{
  for await(const line of frames(process.stdin)){


   let q;try{q=JSON.parse(line)}catch{console.log(JSON.stringify(err(null,-32700,'Parse error')));continue}
   const r=await handle(q);if(r)console.log(JSON.stringify(r));
  }
 }finally{await manager.close()}
}
if(require.main===module)main().catch(e=>{console.error('QA transport unconfirmed: '+e.message);process.exitCode=1});
