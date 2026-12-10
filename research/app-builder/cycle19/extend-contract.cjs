'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const p=path.resolve(__dirname,'../app-builder/scripts/design-contract.cjs'),s=fs.readFileSync(p,'utf8'),anchor='module.exports={validateBrief,observed,compareObserved,portfolio,verifyMatchedEvidence};';
assert.equal(s.split(anchor).length,2);
const fn=`// Compare explicitly scoped digest observations from the actual task state; no attestation of capture or execution.
function verifyObservedMatch({layoutIds,taskId,digestFields,observations,expectedDigests={}}){
 const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 assert.ok(Array.isArray(layoutIds)&&layoutIds.length>=2&&layoutIds.length<=5&&layoutIds.every(id)&&new Set(layoutIds).size===layoutIds.length,'invalid layout IDs');
 assert.ok(typeof taskId==='string'&&/^T[1-9][0-9]?$/.test(taskId),'invalid observed task');
 assert.ok(Array.isArray(digestFields)&&digestFields.length>=1&&digestFields.length<=20&&new Set(digestFields).size===digestFields.length&&digestFields.every(k=>typeof k==='string'&&/^[a-z][A-Za-z0-9]{0,40}Sha256$/.test(k)),'invalid digest fields');
 assert.ok(expectedDigests&&typeof expectedDigests==='object'&&!Array.isArray(expectedDigests)&&Object.entries(expectedDigests).every(([k,v])=>digestFields.includes(k)&&digest(v)),'invalid expected digests');
 assert.ok(Array.isArray(observations)&&observations.length===layoutIds.length,'missing or duplicate observations');
 const rows=layoutIds.map(mode=>{const matches=observations.filter(o=>o&&o.mode===mode&&o.task===taskId);assert.equal(matches.length,1,'missing or duplicate observed task '+mode);const o=matches[0];for(const k of digestFields)assert.ok(digest(o[k]),'missing observed digest '+k);return o});
 const values=Object.fromEntries(digestFields.map(k=>[k,rows[0][k]]));
 for(const o of rows)for(const k of digestFields)assert.equal(o[k],values[k],'observed state mismatch '+k);
 for(const [k,v] of Object.entries(expectedDigests))assert.equal(values[k],v,'expected state mismatch '+k);
 return {taskId,layouts:layoutIds.slice(),digests:values,expectedFields:Object.keys(expectedDigests),manualReview:true,independentReview:false,note:'Digest equality only for explicitly recorded fields; actual browser sampling, canonicalization, provenance and semantic state must be separately reviewed. No attestation or aesthetic result.'}
}
`;
fs.writeFileSync(p,s.replace(anchor,()=>fn+'module.exports={validateBrief,observed,compareObserved,portfolio,verifyMatchedEvidence,verifyObservedMatch};'));
