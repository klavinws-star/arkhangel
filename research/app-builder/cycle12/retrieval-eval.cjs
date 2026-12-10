'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),M=require('./structural-index.cjs');
const here=__dirname,stage=process.argv[2],python=process.argv[3],exe=process.argv[4],ts=require(path.join(stage,'node_modules/typescript')),enc=require(path.join(stage,'node_modules/js-tiktoken')).getEncoding('o200k_base');
const sha=b=>createHash('sha256').update(b).digest('hex');
const contexts={},results=[];
for(const [folder,repo,module] of [['sync','golang/sync','golang.org/x/sync'],['uuid','google/uuid','github.com/google/uuid']]){
 const pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))).filter(p=>p.repo===repo&&p.path.endsWith('.go')&&!['errgroup/pre_go120.go','node_js.go'].includes(p.path));
 const files=M.read(path.join(here,'upstream',folder),pins),out=M.goIndex(files,{goExecutable:exe,goModule:module});
 contexts[folder]={files,entries:out.entries,diagnostics:{typeErrors:out.typeErrors,unresolvedImports:out.unresolvedImports}};
}
for(const [folder,repo] of [['p-queue','sindresorhus/p-queue'],['click','pallets/click']]){
 const pins=JSON.parse(fs.readFileSync(path.join(here,'../cycle11/upstream-pins.json'))).filter(p=>p.repo===repo&&/\.(py|ts)$/.test(p.path));
 const files=M.read(path.join(here,'../cycle11/upstream',folder),pins),entries=M.index(files,{ts,python,pythonScript:path.join(here,'python-symbols.py')});
 contexts[folder]={files,entries};
}
const oldBytes=fs.readFileSync(path.join(here,'../cycle11/retrieval-plan.json')),newBytes=fs.readFileSync(path.join(here,'retrieval-plan.json')),oldPlan=JSON.parse(oldBytes),newPlan=JSON.parse(newBytes),modes=['lexical','lexical40','structural','graph','focused'];
for(const c of [...oldPlan.cases.map(c=>({...c,query:c.ru+' '+c.en,set:'previous'})),...newPlan.cases.map(c=>({...c,set:'new'}))]){
 const {files,entries}=contexts[c.repo],anchors=c.anchors.map(([p,q])=>{const es=entries.filter(e=>e.path===p&&e.qualified===q);assert.equal(es.length,1,p+' '+q);const {first,last,key}=es[0];return {path:p,qualified:q,first,last,key}});
 const variants={};
 for(const mode of modes){
  const p=M.packet(files,entries,c.query,mode,3500,enc),tokens=enc.encode(JSON.stringify(p)).length;assert.ok(tokens<=3500);
  const hits=anchors.map(a=>{let coverage=0;for(let i=a.first;i<=a.last;i++)if(p.excerpts.some(e=>e.path===a.path&&e.first<=i&&i<=e.last))coverage++;return {...a,coverage,lines:a.last-a.first+1,start:p.excerpts.some(e=>e.path===a.path&&e.first<=a.first&&e.last>=a.first),full:coverage===a.last-a.first+1}});
  variants[mode]={start:hits.filter(h=>h.start).length,full:hits.filter(h=>h.full).length,coveredLines:hits.reduce((n,h)=>n+h.coverage,0),totalLines:hits.reduce((n,h)=>n+h.lines,0),tokens,hits,excerpts:p.excerpts.map(({text,...e})=>e)};
 }
 results.push({id:c.id,repo:c.repo,set:c.set,variants});console.log(c.set+' '+c.id+' '+modes.map(m=>m+'='+variants[m].full+'/'+anchors.length).join(' '));
}
const totals={};for(const set of ['previous','new']){const rows=results.filter(r=>r.set===set);totals[set]=Object.fromEntries(modes.map(m=>[m,{start:rows.reduce((a,r)=>a+r.variants[m].start,0),full:rows.reduce((a,r)=>a+r.variants[m].full,0),tokens:rows.reduce((a,r)=>a+r.variants[m].tokens,0),total:rows.reduce((a,r)=>a+r.variants[m].hits.length,0),coveredLines:rows.reduce((a,r)=>a+r.variants[m].coveredLines,0),totalLines:rows.reduce((a,r)=>a+r.variants[m].totalLines,0)}]))}
const prior=JSON.parse(fs.readFileSync(path.join(here,'../cycle11/evidence/retrieval.json')));
for(const m of ['lexical','lexical40','structural','graph'])assert.deepEqual(totals.previous[m],prior.totals[m],'prior mode regression '+m);
const corpus=Object.fromEntries(Object.entries(contexts).map(([k,v])=>[k,{files:v.files.length,entries:v.entries.length,links:v.entries.reduce((n,e)=>n+e.links.length,0),diagnostics:v.diagnostics??null,fileHashes:v.files.map(({path,sha256,oid})=>({path,sha256,oid}))}]));
fs.writeFileSync(path.join(here,'evidence/retrieval.json'),JSON.stringify({planSha256:sha(newBytes),previousPlanSha256:sha(oldBytes),tokenizer:'o200k_base proxy',budget:3500,totals,results,corpus},null,2)+'\n');console.log(JSON.stringify({totals,corpus:Object.fromEntries(Object.entries(corpus).map(([k,{fileHashes,...v}])=>[k,v]))}));
