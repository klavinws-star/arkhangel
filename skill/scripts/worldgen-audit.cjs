'use strict';
const fs=require('node:fs'), crypto=require('node:crypto'), assert=require('node:assert/strict');
function audit(d){
 if(!Array.isArray(d.resources)||!Array.isArray(d.set_references))throw Error('invalid inventory');
 const ids=new Map(),sets=new Set(),refs=new Set();
 for(const r of d.resources){if(typeof r.kind!=='string'||typeof r.id!=='string')throw Error('invalid resource');const k=r.kind+'|'+r.id;ids.set(k,(ids.get(k)||0)+1);if(r.kind==='structure_set')sets.add(r.id);}
 const structures=new Set(d.resources.filter(r=>r.kind==='structure').map(r=>r.id));
 const missing=[],missingSets=[],badWeights=[];
 for(const r of d.set_references){refs.add(r.structure);if(!structures.has(r.structure))missing.push(r.structure);if(!sets.has(r.set))missingSets.push(r.set);if(!Number.isInteger(r.weight)||r.weight<1)badWeights.push(r);}
 const unique=a=>[...new Set(a)].sort();
 return {scope:'static union only; not effective registry or runtime',structures:structures.size,sets:sets.size,referenced:refs.size,missing:unique(missing),missingSets:unique(missingSets),unreferenced:[...structures].filter(x=>!refs.has(x)).sort(),duplicateKeys:[...ids].filter(([,n])=>n>1).map(([k])=>k).sort(),badWeights,sourceParseErrors:Array.isArray(d.parse_errors)?d.parse_errors.length:null};
}
function selftest(){
 const a={resources:[{kind:'structure',id:'a:x'},{kind:'structure_set',id:'a:s'},{kind:'structure',id:'a:y'}],set_references:[{set:'a:s',structure:'a:x',weight:1}],parse_errors:[]};
 const out=audit(a);assert.deepEqual(out.missing,[]);assert.deepEqual(out.unreferenced,['a:y']);assert.equal(out.structures,2);
 const b=structuredClone(a);b.resources.push(b.resources[0]);b.set_references.push({set:'a:absent',structure:'a:missing',weight:0});const q=audit(b);
 assert.deepEqual(q.missing,['a:missing']);assert.deepEqual(q.missingSets,['a:absent']);assert.equal(q.duplicateKeys.length,1);assert.equal(q.badWeights.length,1);assert.throws(()=>audit({}));return {assertions:8,status:'PASS'};
}
if(require.main===module){if(process.argv[2]==='--selftest')console.log(JSON.stringify(selftest(),null,2));else {const raw=fs.readFileSync(process.argv[2]);console.log(JSON.stringify({inputSHA256:crypto.createHash('sha256').update(raw).digest('hex'),...audit(JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,'')))},null,2));}}
module.exports={audit,selftest};
