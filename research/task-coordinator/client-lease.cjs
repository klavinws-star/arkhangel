'use strict';
// A single optional manager-lifetime capability. No durable second task ledger.
const {randomBytes,timingSafeEqual,createHash,randomUUID}=require('node:crypto');
function createClientLease({enabled,provisioning=false,binding,submit,cancel,view,planIntake,onPlanRevoke}){
 let token=enabled?randomBytes(32).toString('hex'):null;
 const owned=new Set(),requests=new Map();let revoked=false;const scopeId=randomBytes(32).toString("hex");
 function authentic(header){
  if(!token||typeof header!=='string')return false;
  const a=Buffer.from(header),b=Buffer.from('Bearer '+token);
  return a.length===b.length&&timingSafeEqual(a,b);
 }
 function status(){return {configured:!!token,canIssue:provisioning&&!token&&!revoked,revoked,owned:owned.size};}
 function issue(){
  if(!provisioning||token||revoked||!binding)return {code:409,data:{error:'grant issuance unavailable'}};
  token=randomBytes(32).toString('hex');
  return {code:201,data:{token,binding}};
 }
 function revoke(){
  revoked=true;
  if(planIntake){planIntake.revoke();onPlanRevoke?.()}
  const requested=[];for(const id of owned)if(cancel(id))requested.push(id);
  return {revoked:true,cancellationRequested:requested};
 }
 function call(body){
  if(revoked)return {code:403,data:{error:'client revoked'}};
  if(!body||typeof body!=='object'||Array.isArray(body))return {code:400,data:{error:'invalid request'}};
  const action=body.action,keys=Object.keys(body).sort().join();
  // Explicit local opt-in, independent from permission to approve a plan.
  if(action==='plan_propose'||action==='plan_list'){
   if(!planIntake?.enabled)return {code:403,data:{error:'plan proposals disabled'}};
   if(action==='plan_list')return keys==='action'?{code:200,data:{proposals:planIntake.list()}}:{code:400,data:{error:'invalid arguments'}};
   try{return {code:200,data:planIntake.propose(body)}}catch{return {code:400,data:{error:'invalid or conflicting plan proposal'}}}
  }
  if(action==='cancel'?keys!=='action,id'||typeof body.id!=='string':action==='inventory'?!(keys==='action'||keys==='action,requestId'&&typeof body.requestId==='string'&&/^[a-f0-9]{32}$/.test(body.requestId)):keys!=='action')return {code:400,data:{error:'invalid arguments'}};
  switch(action){
   case 'binding':return binding?{code:200,data:binding}:{code:403,data:{error:'binding unavailable'}};
   case 'status':return {code:200,data:{...view(false),client:status()}};
   case 'tasks':return {code:200,data:{tasks:view(true).filter(t=>owned.has(t.id)).map(t=>({id:t.id,kind:t.kind,state:t.state,waitReason:t.waitReason,needsReview:t.needsReview,receipt:t.receipt}))}};
   case 'inventory':{
    // The local grant owns one bounded request namespace. A caller may
    // reconcile the same read-only request, never retry across a new grant.
    const requestId=body.requestId;
    let id=requestId?requests.get(requestId):undefined;
    if(!id){
     if(owned.size>=20)return {code:409,data:{error:'client task limit'}};
     id=requestId?createHash('sha256').update(JSON.stringify(['inventory-v1',scopeId,binding.grantHash,requestId])).digest('hex'):randomUUID();
     if(requestId)requests.set(requestId,id);
     // Reserve ownership before enqueue: even a commit followed by a lost
     // response must remain visible and revocable. Failed slots stay bounded.
     owned.add(id);
    }
    return submit('file-inventory',id);
   }
   case 'cancel':{
    // Known terminal state is a definitive no-op, not a lost response.
    const denied={code:409,data:{error:'not an owned cancellable task'}};
    if(!owned.has(body.id))return denied;
    const find=()=>view(true).find(t=>t.id===body.id);
    const reply=(state,outcome,cancellationRequested=false)=>({code:200,data:{id:body.id,state,outcome,cancellationRequested}});
    function observed(t){
     if(!t)return denied;
     if(['succeeded','failed'].includes(t.state))return reply(t.state,'already_finished');
     if(t.state==='cancelled')return reply(t.state,'already_cancelled');
     if(t.state==='uncertain'||t.needsReview)return reply(t.state,'requires_review');
     if(t.state==='cancel_requested')return reply(t.state,'already_requested');
     return null;
    }
    const before=find(),known=observed(before);
    if(known)return known;
    if(!['queued','running'].includes(before.state))return denied;
    if(!cancel(body.id))return observed(find())??denied;
    const after=find();
    if(after&&['cancelled','cancel_requested'].includes(after.state))return reply(after.state,'requested',true);
    return observed(after)??denied;
   }
   case 'stop':return {code:202,data:revoke()};
   default:return {code:400,data:{error:'invalid action'}};
  }
 }
 return {get token(){return token},authentic,status,issue,revoke,call};
}
module.exports={createClientLease};
