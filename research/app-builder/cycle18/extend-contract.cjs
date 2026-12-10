'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const p=path.resolve(__dirname,'../app-builder/scripts/design-contract.cjs'),original=fs.readFileSync(p,'utf8');
const anchor='module.exports={validateBrief,observed,compareObserved,portfolio};';
assert.equal(original.split(anchor).length,2);
const fn=`// Local evidence integrity diagnostic, not trusted timestamp, test execution or independent design assessment.
// Caller supplies already-authorized exact bytes; no file opening or external execution by this helper.
function verifyMatchedEvidence({briefBytes,seedBytes,protocolBytes,sourceBytes,stateReceipt,browserReceipt,captures}){
 const {createHash}=require('node:crypto'),hash=b=>createHash('sha256').update(b).digest('hex');
 const bytes=(b,limit)=>{assert.ok(Buffer.isBuffer(b)&&b.length>0&&b.length<=limit,'missing or oversized evidence bytes');return b};
 const parse=b=>JSON.parse(bytes(b,1024*1024).toString('utf8'));
 const brief=parse(briefBytes),protocol=parse(protocolBytes);validateBrief(brief);parse(seedBytes);
 assert.ok(protocol.version===1&&protocol.frozenBeforeCode===true&&typeof protocol.seed==='string'&&/^[a-z0-9][a-z0-9-]*[.]json$/.test(protocol.seed)&&!['brief.json','protocol.json'].includes(protocol.seed),'invalid declared protocol');
 assert.ok(Array.isArray(protocol.tasks)&&protocol.tasks.length>=1&&protocol.tasks.length<=100&&protocol.tasks.every(t=>t&&/^t[1-9][0-9]?$/.test(t.id)&&typeof t.action==='string'&&t.action.trim().length>=2&&t.action.length<=1000&&typeof t.expected!=='undefined'),'invalid task definitions');
 const tasks=protocol.tasks.map(t=>t.id.toUpperCase());assert.equal(new Set(tasks).size,tasks.length,'duplicate task');
 const pins={'brief.json':hash(briefBytes),[protocol.seed]:hash(seedBytes),'protocol.json':hash(protocolBytes)};
 assert.deepEqual(stateReceipt.frozen,pins,'frozen input mismatch');
 const sourceSha256=hash(bytes(sourceBytes,16*1024*1024));
 assert.equal(stateReceipt.sourceSha256,sourceSha256,'state source mismatch');assert.equal(browserReceipt.sourceSha256,sourceSha256,'browser source mismatch');
 for(const r of [stateReceipt,browserReceipt])assert.ok(Array.isArray(r.passed)&&r.passed.length>0&&r.passed.length<=2000&&r.passed.every(s=>typeof s==='string'&&s.length>0&&s.length<=1000)&&new Set(r.passed).size===r.passed.length,'invalid passed records');
 const screens=browserReceipt.screens;assert.ok(Array.isArray(screens)&&screens.length<=100&&screens.length>0&&captures instanceof Map,'missing captures');
 assert.equal(new Set(screens.map(s=>s.file)).size,screens.length,'duplicate capture');assert.equal(captures.size,screens.length,'capture count mismatch');
 for(const s of screens){assert.ok(s&&typeof s.file==='string'&&/^[a-z0-9][a-z0-9-]*[.]png$/.test(s.file)&&s.viewport&&Number.isInteger(s.viewport.width)&&s.viewport.width>0&&Number.isInteger(s.viewport.height)&&s.viewport.height>0,'invalid capture record');assert.equal(hash(bytes(captures.get(s.file),16*1024*1024)),s.sha256,'capture hash mismatch')}
 const layouts=brief.directions.map(d=>d.id),perLayout=layouts.map(mode=>{for(const t of tasks)assert.equal(browserReceipt.passed.filter(n=>n.startsWith(mode+' '+t+' ')).length,1,'missing or duplicate task '+mode+' '+t);const shot=screens.find(s=>s.file===mode+'-desktop.png');assert.ok(shot,'missing desktop comparison capture '+mode);return {mode,tasks:tasks.length,viewport:shot.viewport}});
 for(const x of perLayout)assert.deepEqual(x.viewport,perLayout[0].viewport,'comparison viewport mismatch');
 return {brief:brief.id,sourceSha256,pins,perLayout,screens:screens.length,manualReview:true,independentReview:false,note:'Checks byte identity and recorded task coverage only. Declared pre-code freeze requires external chronology; receipts and filenames do not prove execution, matched state, usability or aesthetic quality.'}
}
`;
fs.writeFileSync(p,original.replace(anchor,()=>fn+'module.exports={validateBrief,observed,compareObserved,portfolio,verifyMatchedEvidence};'));
