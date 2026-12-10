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
module.exports={validateBrief,observed,compareObserved,portfolio};
