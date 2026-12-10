'use strict';
// Reproducible, source-only diagnostic patch. No production config or deploy.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const [src,dst]=process.argv.slice(2);
if(process.argv.length!==4||![src,dst].every(p=>path.isAbsolute(p||''))||fs.existsSync(dst))throw Error('Explicit source and new destination required');
const bytes=fs.readFileSync(src);
if(createHash('sha256').update(bytes).digest('hex')!=='f64d3640bdd80b1a5703ac5e2cc9c1a439b3db52c8a1fdd232e8cca57ceb0901')throw Error('Pinned Relay source mismatch');
let s=bytes.toString('utf8').replace(/\r\n/g,'\n');
function once(a,b){if(s.split(a).length!==2)throw Error('Unexpected source anchor');s=s.replace(a,()=>b)}
once('const taskOnlySessions=new Map<string,number>();',`const taskOnlySessions=new Map<string,number>();
// Only bounded counters and enums; never retain grant, token, session or URL.
const scopedRejects={ownerMode:0,missingSession:0,grantMismatch:0,readProtocol:0,cancelProtocol:0,ownerProtocol:0};
let scopedLastReject:keyof typeof scopedRejects|null=null;
function scopedRejection(params:URLSearchParams,session:string|null):keyof typeof scopedRejects|null {
 if(!taskOwnerLedger)return "ownerMode";
 if(!session)return "missingSession";
 if(params.get("taskLink")!==taskGrant)return "grantMismatch";
 if(params.get("taskRead")!=="1")return "readProtocol";
 if(params.get("taskCancel")!=="2")return "cancelProtocol";
 if(params.get("taskOwnerLedger")!=="1")return "ownerProtocol";
 return null;
}
function recordScopedRejection(reason:keyof typeof scopedRejects){
 scopedRejects[reason]=Math.min(Number.MAX_SAFE_INTEGER,scopedRejects[reason]+1);
 scopedLastReject=reason;
}
function scopedDiagnostics(){
 const bound=taskSession();
 const scopedCount=taskOnlySessions.size;
 return {protocol:1,ownerLedger:taskOwnerLedger,configured:taskLinkEnabled,ready:!!bound,planReady:planSessionReady(bound),scopedCount,conflict:scopedCount>1,rejected:{...scopedRejects},lastReject:scopedLastReject};
}`);
once('if(taskOnly&&(!taskOwnerLedger||!session||params.get("taskLink")!==taskGrant||params.get("taskRead")!=="1"||params.get("taskCancel")!=="2"||params.get("taskOwnerLedger")!=="1"))return error("Scoped task agent authorization required",403);',`if(taskOnly){
    const reason=scopedRejection(params,session);
    if(reason){recordScopedRejection(reason);return error("Scoped task agent authorization required",403);}
   }`);
once('pending,maintenance:drainState(),execution:', 'pending,maintenance:drainState(),scopedTask:scopedDiagnostics(),execution:');
fs.mkdirSync(dst);
fs.writeFileSync(path.join(dst,'relay.ts'),s,{flag:'wx'});
console.log(JSON.stringify({result:'prepared source-only candidate',sha256:createHash('sha256').update(s).digest('hex')}));
