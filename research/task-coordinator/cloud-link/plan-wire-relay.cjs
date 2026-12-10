'use strict';
// Inserted into the pinned Relay candidate by prepare-owner-plans.cjs.
function planObject(x,keys){return !!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join()===keys.split(",").sort().join()}
const planHex32=x=>typeof x==="string"&&/^[a-f0-9]{32}$/.test(x);
const planHex64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const planString=(x,max)=>typeof x==="string"&&x.trim()!==""&&x.length<=max;
const planInt=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const planKind=x=>["file-inventory","app-review"].includes(x);
function validPlanBody(goal,budget,steps){
 if(!planString(goal,240)||!planInt(budget,10000,120000)||!Array.isArray(steps)||steps.length<1||steps.length>6)return false;
 const seen=new Set();
 for(const s of steps){if(!planObject(s,"step,kind,after")||typeof s.step!=="string"||!/^[a-z][a-z0-9-]{0,23}$/.test(s.step)||seen.has(s.step)||!planKind(s.kind)||!Array.isArray(s.after)||new Set(s.after).size!==s.after.length||s.after.some(d=>!seen.has(d)))return false;seen.add(s.step)}
 return true;
}
function validPlanArgs(name,a){
 if(name==="qa_plan_list")return planObject(a,"grantId");
 if(!planObject(a,"grantId,requestId,goal,budgetMs,steps")||!planHex32(a.requestId)||!validPlanBody(a.goal,a.budgetMs,a.steps))return false;
 const {grantId,...rest}=a;return Buffer.byteLength(JSON.stringify({action:"plan_propose",...rest}))<=2048;
}
function samePlanSteps(a,b){return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((s,i)=>s.step===b[i].step&&s.kind===b[i].kind&&JSON.stringify(s.after)===JSON.stringify(b[i].after))}
function validPlanReceipt(r,t){
 if(r===null)return t.state!=="succeeded";
 if(!r||r.version!==1||r.taskId!==t.taskId||r.backend!==t.kind||r.executionStopped!==true||!planHex64(r.dispatchId))return false;
 let keys="version,taskId,dispatchId,backend,executionStopped,effect,outcome";
 if(t.kind==="file-inventory"){keys+=",configHash,rootPin,timing,"+(t.state==="cancelled"?"proof":"files");if(!planObject(r.timing,"spawnMs,spawnToExitMs")||!planInt(r.timing.spawnMs,0,Number.MAX_SAFE_INTEGER)||!planInt(r.timing.spawnToExitMs,0,Number.MAX_SAFE_INTEGER))return false}
 else if(t.state!=="cancelled")keys+=",spec,checks";
 if(!planObject(r,keys))return false;
 if(t.state==="cancelled"){
  if(r.outcome!=="cancelled")return false;
  if(t.kind==="app-review")return r.effect==="app-review-discarded";
  const p=r.proof;return r.effect==="read-only-inventory-discarded"&&planObject(p,"guardProtocol,treeEmpty,rootExited,activeBefore,filesRead")&&p.guardProtocol===2&&p.treeEmpty===true&&p.rootExited===true&&planInt(p.activeBefore,1,4294967295)&&planInt(p.filesRead,0,4)
 }
 if(t.state!=="succeeded"||r.outcome!=="normal")return false;
 if(t.kind==="file-inventory")return r.effect==="read-only-inventory"&&planHex64(r.rootPin)&&planHex64(r.configHash)&&Array.isArray(r.files)&&r.files.length>=1&&r.files.length<=4&&r.files.every(f=>planObject(f,"name,bytes,sha256")&&planString(f.name,128)&&planInt(f.bytes,0,16777216)&&planHex64(f.sha256))&&new Set(r.files.map(f=>f.name.toLowerCase())).size===r.files.length;
 const ids=["unauthorized-read-denied","initial-actions-disabled","owner-connected-readback","profiles-rendered","desktop-no-overflow","mobile-no-overflow","session-input-labelled","keyboard-focus-visible","no-page-errors","read-only-network"];
 const s=r.spec,names=["SKILL.md","references/workflow.md","references/evaluation.md"];
 if(!planObject(s,"profileHash,sourceCommit,guidance,assetsHash,binding")||!planHex64(s.profileHash)||!planHex64(s.binding)||!planHex64(s.assetsHash)||typeof s.sourceCommit!=="string"||!/^[a-f0-9]{40}$/.test(s.sourceCommit)||!Array.isArray(s.guidance)||s.guidance.length!==3||!s.guidance.every((g,i)=>planObject(g,"name,sha256")&&g.name===names[i]&&planHex64(g.sha256)))return false;
 if(createHash("sha256").update(JSON.stringify([s.profileHash,s.sourceCommit,s.guidance.map(g=>({name:g.name,sha256:g.sha256})),s.assetsHash])).digest("hex")!==s.binding)return false;
 return r.effect==="app-review-observed"&&Array.isArray(r.checks)&&r.checks.length===ids.length&&r.checks.every((c,i)=>planObject(c,"id,pass,detail")&&c.id===ids[i]&&typeof c.pass==="boolean"&&planString(c.detail,200));
}
function validPlanProposal(p,a){
 if(!planObject(p,"id,digest,plan,resources,status,expires,result")||!planHex32(p.id)||!planHex64(p.digest)||!planInt(p.expires,1,Number.MAX_SAFE_INTEGER)||!["pending","approved","rejected","revoked","expired"].includes(p.status))return false;
 const q=p.plan;if(!planObject(q,"id,goal,budgetMs,steps")||q.id!==p.id||!validPlanBody(q.goal,q.budgetMs,q.steps))return false;
 if(a&&(a.goal!==q.goal||a.budgetMs!==q.budgetMs||!samePlanSteps(a.steps,q.steps)))return false;
 if(!Array.isArray(p.resources)||p.resources.length!==q.steps.length||!p.resources.every((r,i)=>planObject(r,"kind,resources")&&r.kind===q.steps[i].kind&&Array.isArray(r.resources)&&r.resources.length>=1&&r.resources.length<=16&&r.resources.every(k=>planString(k,256))))return false;
 const items=q.steps.map((s,i)=>({id:createHash("sha256").update(JSON.stringify(["owner-plan-v1",p.id,s.step])).digest("hex"),kind:s.kind,resources:p.resources[i].resources}));
 if(items.some(i=>i.kind==="file-inventory"?i.resources.length!==2||i.resources[0]!=="fs:qa-inventory"||!/^inventory:[a-f0-9]{64}$/.test(i.resources[1]):i.resources.length!==2||!/^app-review:[a-f0-9]{64}$/.test(i.resources[0])||i.resources[1]!=="browser:offline"))return false;
 const canonical={id:q.id,goal:q.goal,budgetMs:q.budgetMs,steps:q.steps.map(s=>({step:s.step,kind:s.kind,after:s.after}))};
 if(createHash("sha256").update(JSON.stringify(["plan-proposal-v1",canonical,items])).digest("hex")!==p.digest)return false;
 if(p.status!=="approved")return p.result===null;
 const r=p.result;
 if(!planObject(r,"id,goal,state,created,deadline,stopRequested,approval,steps")||r.id!==p.id||r.goal!==q.goal||!["requires_review","succeeded","cancelled","failed","incomplete","stopping","budget_exhausted","running","queued"].includes(r.state)||!planInt(r.created,1,Number.MAX_SAFE_INTEGER)||!planInt(r.deadline,1,Number.MAX_SAFE_INTEGER)||r.deadline-r.created!==q.budgetMs||typeof r.stopRequested!=="boolean")return false;
 if(!planObject(r.approval,"source,digest,approvedAt")||r.approval.source!=="scoped-owner-confirmed-v1"||r.approval.digest!==p.digest||r.approval.approvedAt!==r.created)return false;
 return Array.isArray(r.steps)&&r.steps.length===q.steps.length&&r.steps.every((t,i)=>{
  const s=q.steps[i];return planObject(t,"step,taskId,kind,state,after,receipt")&&t.step===s.step&&t.kind===s.kind&&JSON.stringify(t.after)===JSON.stringify(s.after)&&t.taskId===createHash("sha256").update(JSON.stringify(["owner-plan-v1",p.id,s.step])).digest("hex")&&["queued","running","cancel_requested","uncertain","succeeded","failed","cancelled"].includes(t.state)&&validPlanReceipt(t.receipt,t)&&(!t.receipt||(t.kind==="file-inventory"?planHex64(t.receipt.rootPin)&&items[i].resources[1]==="inventory:"+t.receipt.configHash:t.state!=="succeeded"||items[i].resources[0]==="app-review:"+t.receipt.spec.binding))&&(r.state!=="succeeded"||t.state==="succeeded"&&t.receipt!==null&&(t.kind!=="app-review"||t.receipt.checks.every(c=>c.pass===true)));
 });
}
function validPlanResult(name,v,a){
 if(Buffer.byteLength(JSON.stringify(v))>262144)return false;
 if(name==="qa_plan_propose")return validPlanProposal(v,a);
 return planObject(v,"proposals")&&Array.isArray(v.proposals)&&v.proposals.length<=8&&v.proposals.every(p=>validPlanProposal(p,null))&&new Set(v.proposals.map(p=>p.id)).size===v.proposals.length;
}
