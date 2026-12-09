'use strict';
const {createHash}=require('node:crypto');
const {digest,reviewProfile}=require('./skill-review.cjs');
const nameOK=n=>typeof n==='string'&&n.length<=128&&n.split('/').every(s=>/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(s)&&!s.endsWith('.')&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s));
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
function snapshot(files){
 if(!(files instanceof Map)||files.size<2||files.size>64)throw Error('invalid bundle inventory');
 const m=new Map(),seen=new Set();let total=0;
 for(const [name,b] of files){
  if(!nameOK(name)||seen.has(name.toLowerCase())||!Buffer.isBuffer(b)||b.length<1||b.length>1048576)throw Error('invalid bundle member');
  seen.add(name.toLowerCase());total+=b.length;if(total>4194304)throw Error('bundle too large');m.set(name,Buffer.from(b));
 }
 if(!m.has('manifest.json')||!m.has('SKILL.md'))throw Error('missing profile');
 return m;
}
function hashSnapshot(m){
 const h=createHash('sha256');h.update('ARKHANGEL_SKILL_BUNDLE_V1\0');
 for(const name of [...m.keys()].sort()){
  const b=m.get(name),n=Buffer.from(name),len=Buffer.alloc(8);
  len.writeUInt32BE(n.length);len.writeUInt32BE(b.length,4);h.update(len).update(n).update(b);
 }
 return h.digest('hex');
}
function bundleHash(files){return hashSnapshot(snapshot(files))}
function verifyBundle({files,approvedHash,grants}){
 const m=snapshot(files),sha=hashSnapshot(m);
 if(!hex(approvedHash)||sha!==approvedHash)throw Error('bundle not approved');
 const manifest=m.get('manifest.json'),skill=m.get('SKILL.md'),p=JSON.parse(manifest.toString('utf8').replace(/^\uFEFF/,''));
 if(!p||!Array.isArray(p.assets)||p.assets.some(x=>!nameOK(x))||new Set(p.assets).size!==p.assets.length)throw Error('invalid declared assets');
 const expected=['SKILL.md','manifest.json',...p.assets].sort();
 if(expected.length!==m.size||expected.join('\0')!==[...m.keys()].sort().join('\0'))throw Error('inventory mismatch');
 const profile=reviewProfile({manifest,skill,approvedHash:digest(manifest,skill),grants});
 return Object.freeze({id:profile.id,version:profile.version,sha,allowed:profile.allowed,requireCapability:profile.requireCapability,
  read(name){if(!m.has(name))throw Error('undeclared member');return Buffer.from(m.get(name))}});
}
const point=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
const schemas={
 stroke:a=>Array.isArray(a.points)&&a.points.length>=2&&a.points.length<=256&&a.points.every(point),
 fill:a=>point(a.point),
 read_pixel:a=>point(a.point),
 select_palette:a=>['black','red','green','white'].includes(a.color),
 select_tool:a=>['pen','fill'].includes(a.tool)
};
const fields={stroke:'points',fill:'point',read_pixel:'point',select_palette:'color',select_tool:'tool'};
function dispatcher(profile,handlers){
 return async function dispatch(action){
  if(!action||Object.getPrototypeOf(action)!==Object.prototype||!Object.hasOwn(schemas,action.type))throw Error('unknown action');
  const field=fields[action.type];
  if(Object.keys(action).length!==2||!Object.hasOwn(action,field)||!schemas[action.type](action))throw Error('invalid action args');
  profile.requireCapability(action.type);
  if(!Object.hasOwn(handlers,action.type)||typeof handlers[action.type]!=='function')throw Error('unsupported backend');
  return handlers[action.type](structuredClone(action[field]));
 };
}
module.exports={bundleHash,verifyBundle,dispatcher};
