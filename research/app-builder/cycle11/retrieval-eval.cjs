'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),M=require('./structural-index.cjs');
const here=__dirname,stage=process.argv[2],python=process.argv[3];assert.ok(path.isAbsolute(stage)&&path.isAbsolute(python));
const ts=require(path.join(stage,'node_modules/typescript')),enc=require(path.join(stage,'node_modules/js-tiktoken')).getEncoding('o200k_base'),pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))),raw=fs.readFileSync(path.join(here,'retrieval-plan.json')),plan=JSON.parse(raw);
const contexts={},results=[];for(const [repo,name] of [['p-queue','sindresorhus/p-queue'],['click','pallets/click']]){
 const files=M.read(path.join(here,'upstream',repo),pins.filter(p=>p.repo===name&&/\.(py|ts)$/.test(p.path)));
 const entries=M.index(files,{ts,python,pythonScript:path.join(here,'python-symbols.py')});
 contexts[repo]={files,entries};console.log(repo+' entries '+entries.length+' links '+entries.reduce((n,e)=>n+e.links.length,0));
}
for(const c of plan.cases){
 const {files,entries}=contexts[c.repo],anchors=c.anchors.map(([p,q])=>{const es=entries.filter(e=>e.path===p&&e.qualified===q);assert.equal(es.length,1,p+' '+q);const {first,last,key}=es[0];return {path:p,qualified:q,first,last,key}});
 const variants={};
 for(const [name,query,mode] of [['ru',c.ru,'lexical'],['lexical',c.ru+' '+c.en,'lexical'],['lexical40',c.ru+' '+c.en,'lexical40'],['structural',c.ru+' '+c.en,'structural'],['graph',c.ru+' '+c.en,'graph']]){
  const p=M.packet(files,entries,query,mode,plan.budget,enc),tokens=enc.encode(JSON.stringify(p)).length;assert.ok(tokens<=plan.budget);
  const hits=anchors.map(a=>{let coverage=0;for(let i=a.first;i<=a.last;i++)if(p.excerpts.some(e=>e.path===a.path&&e.first<=i&&i<=e.last))coverage++;return {...a,coverage,lines:a.last-a.first+1,start:p.excerpts.some(e=>e.path===a.path&&e.first<=a.first&&e.last>=a.first),full:coverage===a.last-a.first+1}});
  variants[name]={start:hits.filter(h=>h.start).length,full:hits.filter(h=>h.full).length,coveredLines:hits.reduce((n,h)=>n+h.coverage,0),totalLines:hits.reduce((n,h)=>n+h.lines,0),tokens,hits,excerpts:p.excerpts.map(({text,...e})=>e)};
 }
 results.push({id:c.id,repo:c.repo,variants});console.log(c.id+' '+Object.entries(variants).map(([k,v])=>k+'='+v.full+'/'+anchors.length+' starts='+v.start+' tokens='+v.tokens).join(' '));
}
const totals=Object.fromEntries(['ru','lexical','lexical40','structural','graph'].map(n=>[n,{start:results.reduce((a,r)=>a+r.variants[n].start,0),full:results.reduce((a,r)=>a+r.variants[n].full,0),tokens:results.reduce((a,r)=>a+r.variants[n].tokens,0),total:results.reduce((a,r)=>a+r.variants[n].hits.length,0),coveredLines:results.reduce((a,r)=>a+r.variants[n].coveredLines,0),totalLines:results.reduce((a,r)=>a+r.variants[n].totalLines,0)}]));
fs.writeFileSync(path.join(here,'evidence/retrieval.json'),JSON.stringify({planSha256:createHash('sha256').update(raw).digest('hex'),tokenizer:'o200k_base (proxy, not model-native)',budget:plan.budget,totals,results,corpora:Object.fromEntries(Object.entries(contexts).map(([k,v])=>[k,{files:v.files.length,entries:v.entries.length,links:v.entries.reduce((n,e)=>n+e.links.length,0),fileHashes:v.files.map(({path,sha256,oid})=>({path,sha256,oid}))}]))},null,2)+'\n');console.log(JSON.stringify(totals));
