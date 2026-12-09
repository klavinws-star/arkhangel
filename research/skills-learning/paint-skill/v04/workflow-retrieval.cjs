'use strict';
// AWM-inspired deterministic retrieval. Data only; no automatic execution or approval.
const A=require('node:assert/strict');
const valid=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,40}$/.test(s);
function retrieve(c,{app,backend,tags,budget=4096,includeCandidates=false}){
 A(c?.schema===1&&Array.isArray(c.records)&&c.records.length<=128);
 A(valid(app)&&valid(backend)&&Array.isArray(tags)&&tags.length>0&&tags.length<=12&&tags.every(valid));
 A(Number.isInteger(budget)&&budget>=128&&budget<=16384);
 const ids=new Set(),matched=[];
 for(const r of c.records){
  A(valid(r.id)&&!ids.has(r.id));ids.add(r.id);
  A(['verified-local','candidate','not-tested','obsolete'].includes(r.status));A(Array.isArray(r.tags)&&r.tags.every(valid));
  if(r.status!=='verified-local'&&!(includeCandidates===true&&r.status==='candidate'))continue;
  if(r.app!=='any'&&r.app!==app||r.backend!=='any'&&r.backend!==backend)continue;
  const score=new Set(tags.filter(t=>r.tags.includes(t))).size;if(score)matched.push({r,score});
 }
 matched.sort((a,b)=>b.score-a.score||(a.r.id<b.r.id?-1:1));
 const selected=[];let bytes=2;for(const {r} of matched){const n=Buffer.byteLength(JSON.stringify(r))+(selected.length?1:0);if(bytes+n<=budget){selected.push(structuredClone(r));bytes+=n}}
 return {selected,bytes,totalRecords:c.records.length,matched:matched.length};
}
module.exports={retrieve};
