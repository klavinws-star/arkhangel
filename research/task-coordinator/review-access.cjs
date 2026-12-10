'use strict';
// A short-lived, read-only view for one claimed audit. No owner credential or task history.
const {randomBytes,timingSafeEqual}=require('node:crypto');
function createReviewAccess(c){
 let lease=null;
 function open(job){
  if(lease||job.kind!=='app-review'||c.get(job.id)?.token!==job.token||c.get(job.id)?.state!=='running')throw Error('review lease unavailable');
  const code=randomBytes(32).toString('hex');
  lease={id:job.id,claim:job.token,code,expires:Date.now()+60000};
  return code;
 }
 function close(job){if(lease?.id===job.id&&lease.claim===job.token)lease=null}
 function authenticate(header){
  if(!lease||typeof header!=='string')return null;
  const a=Buffer.from(header),b=Buffer.from('Bearer '+lease.code);
  if(a.length!==b.length||!timingSafeEqual(a,b))return null;
  const t=c.get(lease.id);
  if(Date.now()>=lease.expires||!t||t.token!==lease.claim||t.state!=='running')return {expired:true};
  return {id:t.id};
 }
 function read(scope,method,url,views){
  if(scope.expired)return {code:401,data:{error:'review access ended'}};
  if(method!=='GET')return {code:403,data:{error:'read-only review'}};
  if(url==='/api/tasks')return {code:200,data:{readOnly:true,enabled:false,stopping:false,tasks:[],catalog:[],health:{ownerLease:'held',activeOwned:1,reviewRequired:0,admission:views.admission()}}};
  if(url==='/api/professional')return {code:200,data:{candidates:views.professional().map(p=>({id:p.id,version:p.version,hash:p.hash,sourceCommit:p.sourceCommit,members:p.members,declared:p.declared,grants:[],review:null,active:false,scope:'read-only audit view'}))}};
  if(url==='/api/learning'){
   const p=views.learning().candidate;
   return {code:200,data:{candidate:{id:p.id,version:p.version,hash:p.hash,review:null},current:null,history:[]}};
  }
  return {code:403,data:{error:'review route denied'}};
 }
 return {open,close,authenticate,read};
}
module.exports={createReviewAccess};
