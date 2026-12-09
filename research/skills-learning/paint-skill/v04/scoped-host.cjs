'use strict';
// Research only. Trusted local host, not an authenticated MCP server or OS sandbox.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {assetNames,openProfile,dispatchBatch}=require('../v03/host.cjs');
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(s);
function exactInventory(root){
 const absolute=path.resolve(root);A(!fs.lstatSync(absolute).isSymbolicLink()&&fs.realpathSync(absolute)===absolute,'linked root');
 const entries=fs.readdirSync(absolute,{withFileTypes:true});
 A.deepEqual(entries.map(e=>e.name).sort(),[...assetNames].sort(),'disk inventory mismatch');
 for(const e of entries){const p=path.join(absolute,e.name);A(e.isFile()&&!e.isSymbolicLink()&&fs.realpathSync(p)===p&&fs.statSync(p).nlink===1,'nonregular or linked member')}
 return true;
}
class ScopedHost{
 #busy=false;#blocked=false;
 constructor({coordinator,profile,paint,taskId,token,workspace,resource,exportPNG,deadlineMs=30000,clock=()=>performance.now()}){
  A([taskId,token,workspace,resource].every(id));A(Number.isInteger(deadlineMs)&&deadlineMs>0&&deadlineMs<=60000);
  this.c=coordinator;this.profile=profile;this.paint=paint;this.taskId=taskId;this.token=token;this.workspace=workspace;this.resource=resource;this.exportPNG=exportPNG;this.clock=clock;this.deadline=clock()+deadlineMs;
 }
 #validate(req,fields,cap){
  A(req&&Object.keys(req).sort().join(',')===['taskId','token','workspace',...fields].sort().join(','),'schema');
  A(req.taskId===this.taskId&&req.token===this.token&&req.workspace===this.workspace,'wrong identity');
  const current=this.c.get(this.taskId);A(current?.state==='running'&&current.token===this.token&&current.resources.includes(this.resource),'stale claim');
  A(!this.#blocked&&!this.#busy,'workspace unavailable');A(this.clock()<this.deadline,'deadline elapsed');
  this.profile.requireCapability(cap);
 }
 async #effect(fn){this.#busy=true;try{const result=await fn();const t=this.c.get(this.taskId);A(t?.state==='running'&&t.token===this.token&&this.clock()<this.deadline,'outcome needs reconciliation');return result}catch(e){this.#blocked=true;throw e}finally{this.#busy=false}}
 observe(req){this.#validate(req,[],'inspect_canvas');return this.paint.observe()}
 batch(req){this.#validate(req,['expectedRevision','operations'],'action_batch');A.equal(req.expectedRevision,this.paint.revision,'stale revision');
  // Grant and operation validation happen before entering effect path.
  A(Array.isArray(req.operations)&&req.operations.length>0&&req.operations.length<=32);
  for(const op of req.operations){A(op&&['shape','stroke'].includes(op.type));this.profile.requireCapability('select_tool');this.profile.requireCapability('select_rgb');this.profile.requireCapability(op.type==='shape'?'draw_shape':'draw_stroke')}
  const payload=structuredClone({expectedRevision:req.expectedRevision,operations:req.operations});
  return this.#effect(()=>dispatchBatch(this.profile,this.paint,payload));
 }
 save(req){this.#validate(req,['expectedRevision','name'],'export_png');A.equal(req.expectedRevision,this.paint.revision,'stale revision');A(/^[a-z0-9][a-z0-9-]{0,60}\.png$/.test(req.name),'invalid export filename');A(typeof this.exportPNG==='function','export not provisioned');return this.#effect(()=>this.exportPNG(req.name))}
}
function approvedProfile(root,ref,hash,grants){exactInventory(root);return openProfile(root,ref,hash,grants)}
module.exports={ScopedHost,exactInventory,approvedProfile};
