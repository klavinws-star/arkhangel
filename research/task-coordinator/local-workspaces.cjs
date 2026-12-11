'use strict';
// Host-provisioned registry. Browser accepts only a registered ID, never paths,
// executable names, file patterns, or a request-supplied authorization.
const path=require('node:path'),fs=require('node:fs'),{spawnSync}=require('node:child_process');
const workspace=require('./workspace-report.cjs');
const key=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,23}$/.test(x);
function overlap(a,b){const x=a.toLowerCase(),y=b.toLowerCase();return x===y||x.startsWith(y+path.sep)||y.startsWith(x+path.sep)}
function keys(id,cfg){if(!key(id))throw Error('invalid workspace id');return ['fs:workspace/'+cfg.rootPin,'inventory:'+workspace.grantHash(cfg),'workspace:'+id].sort()}
function validateRegistry(entries,legacy){
 if(entries===undefined)return [];
 if(!Array.isArray(entries)||entries.length>12||!legacy||legacy.guardProtocol!==2)throw Error('bounded registry requires pinned guard v2');
 const ids=new Set(),pins=new Set(),roots=[legacy.root],result=[];
 for(const p of entries){
  if(!p||Object.keys(p).sort().join()!=='id,label,names,root,rootPin'||!key(p.id)||ids.has(p.id)||typeof p.label!=='string'||!p.label.trim()||p.label.length>80||/[\x00-\x1f]/.test(p.label))throw Error('invalid workspace registration');
  const cfg=workspace.validateWorkspace({root:p.root,rootPin:p.rootPin,names:p.names,helper:legacy.helper,sha256:legacy.sha256,guard:legacy.guard,guardSha256:legacy.guardSha256,guardProtocol:2});
  if(pins.has(cfg.rootPin)||cfg.rootPin===legacy.rootPin||roots.some(x=>overlap(x,cfg.root)))throw Error('overlapping workspace root');
  ids.add(p.id);pins.add(cfg.rootPin);roots.push(cfg.root);
  result.push(Object.freeze({id:p.id,label:p.label,config:cfg,resources:Object.freeze(keys(p.id,cfg))}));
 }
 return Object.freeze(result);
}
function provision({id,label,root,names},legacy){
 const real=fs.realpathSync.native(root);if(real!==path.resolve(root))throw Error('canonical root required');
 // Validate helper hash and paths before running the existing inspect-only command.
 const pre=workspace.validateWorkspace({...legacy,root:real,rootPin:'0'.repeat(64),names});
 if(pre.guardProtocol!==2)throw Error('guard v2 required');
 const env={};for(const k of ['SystemRoot','WINDIR','SystemDrive','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
 const r=spawnSync(pre.helper,['--inspect-root'],{input:JSON.stringify({root:real}),env,encoding:'utf8',windowsHide:true,timeout:5000,maxBuffer:4096});
 if(r.status!==0)throw Error('root inspection failed');
 const {rootPin}=JSON.parse(r.stdout);
 const entry={id,label,root:real,rootPin,names};validateRegistry([entry],legacy);return entry
}
function match(entries,task){return task.kind==='file-inventory'?entries.find(p=>JSON.stringify(p.resources)===JSON.stringify(typeof task.resources==='string'?JSON.parse(task.resources):task.resources)):undefined}
function idFrom(task){const rs=typeof task.resources==='string'?JSON.parse(task.resources):task.resources;const x=rs.find(r=>r.startsWith('workspace:'));return x?x.slice(10):null}
module.exports={validateRegistry,provision,keys,match,idFrom};
