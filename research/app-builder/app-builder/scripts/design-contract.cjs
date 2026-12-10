'use strict';
// A brief-specific design review contract. Diagnostics are not authorship detectors, aesthetic scores or release authority.
const assert=require('node:assert/strict'),fs=require('node:fs');
const axes=['navigation','workSurface','ordering','interaction','actionPlacement','density'];
const nonempty=x=>typeof x==='string'&&x.trim().length>=8&&x.length<=1000;
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]{0,80}$/.test(x);
function direction(d){
 assert.ok(d&&id(d.id)&&nonempty(d.thesis)&&nonempty(d.reason)&&nonempty(d.tradeoff),'direction must explain thesis, reason and cost');
 for(const k of axes)assert.ok(nonempty(d[k]),'missing '+k);
}
function changes(a,b){return axes.filter(k=>a[k].trim().toLowerCase()!==b[k].trim().toLowerCase())}
function validateBrief(p){
 assert.ok(p&&p.version===1&&id(p.id)&&nonempty(p.audience)&&nonempty(p.primaryJob)&&nonempty(p.object)&&nonempty(p.constraints),'brief missing user, job, object or constraints');
 assert.ok(Array.isArray(p.invariants)&&p.invariants.length>=2&&p.invariants.every(nonempty),'missing preserved behavior');
 assert.ok(Array.isArray(p.references)&&p.references.length>=2&&p.references.every(r=>(typeof r.name==="string"&&r.name.trim().length>=2&&r.name.length<=1000)&&/^https:\/\//.test(r.url)&&nonempty(r.observation)&&nonempty(r.transfer)&&nonempty(r.reject)),'reference observation, transfer and non-transfer required');
 assert.ok(Array.isArray(p.directions)&&p.directions.length>=2&&p.directions.length<=5,'compare at least two genuine directions');p.directions.forEach(direction);assert.equal(new Set(p.directions.map(d=>d.id)).size,p.directions.length);
 const selected=p.directions.find(d=>d.id===p.selected);assert.ok(selected&&nonempty(p.decision),'choose and justify a direction');
 const contrasts=p.directions.filter(d=>d!==selected).map(d=>({alternative:d.id,axes:changes(d,selected)}));
 // Different surface alone may be sufficient if workflow is materially different; review exceptions explicitly.
 assert.ok(contrasts.some(c=>c.axes.length>=2&&(c.axes.includes('workSurface')||c.axes.includes('ordering')||c.axes.includes('interaction')))||nonempty(p.fixedStructureException),'palette/font/radius changes alone are not alternate design');
 assert.ok(nonempty(p.smallScreen)&&nonempty(p.errorState)&&nonempty(p.contentState),'define reflow, empty/content and error behavior');
 return {id:p.id,selected:selected.id,contrasts,decision:p.decision,manualReview:true}
}
function observed(x){
 assert.ok(x&&id(x.name)&&x.viewport&&Number.isFinite(x.viewport.width)&&x.viewport.width>0&&Number.isFinite(x.viewport.height)&&x.viewport.height>0&&Number.isFinite(x.documentWidth)&&Number.isFinite(x.viewportWidth),'missing actual viewport');
 const names=['navigation','primary','hero','metrics','globalRail','taskRows','primaryAction'];
 for(const n of names){const v=x.elements?.[n];assert.ok(v&&Number.isInteger(v.count)&&v.count>=0&&Array.isArray(v.rects)&&v.rects.length===Math.min(v.count,20)&&v.rects.every(r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0),'invalid observed region '+n)}
 assert.ok(x.elements.primary.count>0&&x.elements.primaryAction.count>0,'empty primary surface/action');
 const n=x.elements.navigation.rects[0],nav=n?(n[2]/x.viewport.width<n[3]/x.viewport.height?'vertical':'horizontal'):'none';
 return {name:x.name,navigation:nav,globalRail:x.elements.globalRail.count>0,hero:x.elements.hero.count>0,metricTiles:x.elements.metrics.count,primary:x.elements.primary.rects[0].map((v,i)=>v/(i%2===0?x.viewport.width:x.viewport.height)),primaryAction:x.elements.primaryAction.rects[0].map((v,i)=>v/(i%2===0?x.viewport.width:x.viewport.height)),outerOverflow:x.documentWidth>x.viewportWidth+1,commonSaasCluster:x.elements.globalRail.count>0&&x.elements.hero.count>0&&x.elements.metrics.count>=3,manualReview:true}
}
function compareObserved(a,b){
 assert.equal(a.viewport.width,b.viewport.width);assert.equal(a.viewport.height,b.viewport.height);
 const A=observed(a),B=observed(b),changed=['navigation','globalRail','hero','metricTiles'].filter(k=>A[k]!==B[k]);
 const geometryDelta=Math.max(...A.primary.map((v,i)=>Math.abs(v-B.primary[i])));
 return {before:A,after:B,changed,geometryDelta,structuralDifferenceObserved:changed.length>0||geometryDelta>=.10,manualReview:true,note:'Selector geometry and a common SaaS cluster are diagnostics only. A legitimate sidebar/dashboard can be the correct design.'}
}
function portfolio(plans){
 const selected=plans.map(p=>{validateBrief(p);return {p,d:p.directions.find(x=>x.id===p.selected)}});
 const warnings=[];for(let i=0;i<selected.length;i++)for(let j=i+1;j<selected.length;j++){const a=selected[i],b=selected[j];if(a.p.id!==b.p.id&&changes(a.d,b.d).length===0){warnings.push({a:a.p.id,b:b.p.id,reason:'same declared interaction structure; compare actual task fit and recorded reuse justification',justification:b.p.reuseJustification||null})}}
 return {warnings,manualReview:true}
}
if(require.main===module){
 assert.equal(process.argv.length,4,'usage: design-contract.cjs brief-array.json rendered-observations.json');
 const briefs=JSON.parse(fs.readFileSync(process.argv[2])),data=JSON.parse(fs.readFileSync(process.argv[3]));
 assert.ok(Array.isArray(briefs)&&briefs.length<=100&&Array.isArray(data.geometry)&&data.geometry.length<=100);
 const result={briefs:briefs.map(validateBrief),observations:data.geometry.map(observed),portfolio:portfolio(briefs),manualReview:true};console.log(JSON.stringify(result,null,2))
}
// Local evidence integrity diagnostic, not trusted timestamp, test execution or independent design assessment.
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
// Compare explicitly scoped digest observations from the actual task state; no attestation of capture or execution.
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
module.exports={validateBrief,observed,compareObserved,portfolio,verifyMatchedEvidence,verifyObservedMatch};
