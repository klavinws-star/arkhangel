'use strict';
const {createHash,timingSafeEqual}=require('node:crypto');
const key=s=>typeof s==='string'&&/^[a-z][a-z0-9._-]{0,95}$/.test(s);
function digest(manifest,skill){
  for(const b of [manifest,skill])if(!Buffer.isBuffer(b)||b.length===0||b.length>65536)throw Error('invalid profile bytes');
  const h=createHash('sha256');for(const b of [manifest,skill]){const n=Buffer.alloc(4);n.writeUInt32BE(b.length);h.update(n).update(b)}return h.digest('hex');
}
function reviewProfile({manifest,skill,approvedHash,grants}){
  if(typeof approvedHash!=='string'||!(/^[a-f0-9]{64}$/).test(approvedHash))throw Error('reviewed hash required');
  const sha=digest(manifest,skill);
  if(!timingSafeEqual(Buffer.from(sha,'hex'),Buffer.from(approvedHash,'hex')))throw Error('unapproved bytes');
  const p=JSON.parse(manifest.toString('utf8').replace(/^\uFEFF/,''));
  if(!p||!key(p.id)||typeof p.version!=='string'||!/^\d+\.\d+\.\d+$/.test(p.version)||!Array.isArray(p.capabilities)||p.capabilities.length<1||p.capabilities.length>32||p.capabilities.some(x=>!key(x))||new Set(p.capabilities).size!==p.capabilities.length)throw Error('invalid manifest');
  if(!Array.isArray(grants)||grants.some(x=>!key(x)))throw Error('invalid grants');
  const allowed=new Set(p.capabilities.filter(x=>grants.includes(x)));
  // Profile bytes are data; never execute embedded scripts or grant permissions.
  return Object.freeze({id:p.id,version:p.version,sha,allowed:Object.freeze([...allowed]),
    requireCapability(name){if(!allowed.has(name))throw Error('capability denied');return true}});
}
module.exports={digest,reviewProfile};
