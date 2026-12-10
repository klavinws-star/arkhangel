'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),M=require('./structural-index.cjs'),B=require('../cycle12/structural-index.cjs');
const here=__dirname,stage=process.argv[2],python=process.argv[3],exe=process.argv[4],stdRoot=process.argv[5],oldExe=process.argv[6],work=process.argv[7];
const deps=path.join(stage,'cycle11-deps'),ts=require(path.join(deps,'node_modules/typescript')),enc=require(path.join(deps,'node_modules/js-tiktoken')).getEncoding('o200k_base');
const sha=b=>createHash('sha256').update(b).digest('hex'),stdManifest=JSON.parse(fs.readFileSync(path.join(stdRoot,'manifest.json'))),standard={root:fs.realpathSync.native(stdRoot),toolchain:stdManifest.toolchain,goos:stdManifest.goos,goarch:stdManifest.goarch,exports:stdManifest.exports},target={goos:'windows',goarch:'amd64'};
assert.ok(path.isAbsolute(work)&&path.basename(work)==='cycle13-retrieval'&&!fs.existsSync(work));fs.mkdirSync(work);
const corpus={},contexts={},dataset={version:1,documents:{},queries:[]};
for(const [cycle,folder,repo,module] of [['12','sync','golang/sync','golang.org/x/sync'],['12','uuid','google/uuid','github.com/google/uuid'],['13','time','golang/time','golang.org/x/time'],['13','btree','google/btree','github.com/google/btree']]){
 const base=path.join(here,'../cycle'+cycle),pins=JSON.parse(fs.readFileSync(path.join(base,'upstream-pins.json'))).filter(p=>p.repo===repo&&p.path.endsWith('.go'));
 const all=M.read(path.join(base,'upstream',folder),pins),out=M.goIndex(all,{goExecutable:exe,goModule:module,goStandard:standard,goTarget:target});
 const files=all.filter(f=>!out.excluded.some(x=>x.path===f.path));
 const prev=B.goIndex(files,{goExecutable:oldExe,goModule:module});
 const stdOff=M.goIndex(all,{goExecutable:exe,goModule:module,goTarget:target});
 assert.deepEqual(stdOff.excluded,out.excluded);
 contexts[folder]={files,entries:out.entries,prev:prev.entries,stdOff:stdOff.entries};
 const stats=r=>({typeErrors:r.typeErrors,unresolvedImports:r.unresolvedImports,entries:r.entries.length,links:r.entries.reduce((n,e)=>n+e.links.length,0)});
 corpus[folder]={files:files.length,allFiles:all.length,previous:stats(prev),noStd:stats(stdOff),current:stats(out),excluded:out.excluded,standardImports:out.standardImports,fileHashes:all.map(({path,sha256,oid})=>({path,sha256,oid}))};
 console.log('CORPUS '+folder+' '+JSON.stringify({before:corpus[folder].previous,after:corpus[folder].current,excluded:out.excluded}));
 if(cycle==='13'){const chunks=M.chunks(files,out.entries,'structural');dataset.documents[folder]=chunks.map((c,i)=>({id:i,text:c.qualified+'\n'+c.path+'\n'+c.text}));}
}
for(const [folder,repo] of [['p-queue','sindresorhus/p-queue'],['click','pallets/click']]){
 const base=path.join(here,'../cycle11'),pins=JSON.parse(fs.readFileSync(path.join(base,'upstream-pins.json'))).filter(p=>p.repo===repo&&/\.(py|ts)$/.test(p.path));
 const files=M.read(path.join(base,'upstream',folder),pins),entries=M.index(files,{ts,python,pythonScript:path.join(here,'python-symbols.py')});
 contexts[folder]={files,entries,prev:entries,stdOff:entries};corpus[folder]={files:files.length,entries:entries.length,links:entries.reduce((n,e)=>n+e.links.length,0)};
}
const p11=fs.readFileSync(path.join(here,'../cycle11/retrieval-plan.json')),p12=fs.readFileSync(path.join(here,'../cycle12/retrieval-plan.json')),p13=fs.readFileSync(path.join(here,'retrieval-plan.json'));
const cases=[...JSON.parse(p11).cases.map(c=>({...c,query:c.ru+' '+c.en,set:'cycle11'})),...JSON.parse(p12).cases.map(c=>({...c,set:'cycle12'})),...JSON.parse(p13).cases.map(c=>({...c,query:c.en,set:'new'}))];
for(const c of cases.filter(c=>c.set==='new'))dataset.queries.push({repo:c.repo,id:c.id,text:c.ru});
fs.writeFileSync(path.join(work,'semantic-input.json'),JSON.stringify(dataset));
const results=[];
for(const c of cases){
 const {files,entries,prev,stdOff}=contexts[c.repo],anchors=c.anchors.map(([p,q])=>{const es=entries.filter(e=>e.path===p&&e.qualified===q);assert.equal(es.length,1,p+' '+q);const {first,last,key}=es[0];return {path:p,qualified:q,first,last,key}});
 const variants={};
 const configs=c.set==='new'?[['ru-lexical',M,entries,c.ru,'lexical'],['en-lexical40',M,entries,c.en,'lexical40'],['old-graph',B,prev,c.en,'graph'],['std-graph',M,entries,c.en,'graph'],['ast-chunks',M,entries,c.en,'ast-chunks'],['ast-graph',M,entries,c.en,'ast-graph']]:[['old-graph',B,prev,c.query,'graph'],['std-graph',M,entries,c.query,'graph'],['ast-graph',M,entries,c.query,'ast-graph']];
 for(const [name,api,es,q,mode] of configs){
  const p=api.packet(files,es,q,mode,3500,enc),tokens=enc.encode(JSON.stringify(p)).length;assert.ok(tokens<=3500);
  const hits=anchors.map(a=>{let coverage=0;for(let i=a.first;i<=a.last;i++)if(p.excerpts.some(e=>e.path===a.path&&e.first<=i&&i<=e.last))coverage++;return {...a,coverage,lines:a.last-a.first+1,start:p.excerpts.some(e=>e.path===a.path&&e.first<=a.first&&e.last>=a.first),full:coverage===a.last-a.first+1}});
  variants[name]={start:hits.filter(h=>h.start).length,full:hits.filter(h=>h.full).length,coveredLines:hits.reduce((n,h)=>n+h.coverage,0),totalLines:hits.reduce((n,h)=>n+h.lines,0),tokens,hits,excerpts:p.excerpts.map(({text,...e})=>e)};
 }
 results.push({id:c.id,repo:c.repo,set:c.set,variants});console.log(c.set+' '+c.id+' '+Object.entries(variants).map(([m,v])=>m+'='+v.full+'/'+anchors.length).join(' '));
}
const totals={};for(const set of ['cycle11','cycle12','new']){const rows=results.filter(r=>r.set===set),modes=Object.keys(rows[0].variants);totals[set]=Object.fromEntries(modes.map(m=>[m,{start:rows.reduce((a,r)=>a+r.variants[m].start,0),full:rows.reduce((a,r)=>a+r.variants[m].full,0),tokens:rows.reduce((a,r)=>a+r.variants[m].tokens,0),total:rows.reduce((a,r)=>a+r.variants[m].hits.length,0),coveredLines:rows.reduce((a,r)=>a+r.variants[m].coveredLines,0),totalLines:rows.reduce((a,r)=>a+r.variants[m].totalLines,0)}]))}
const prior=JSON.parse(fs.readFileSync(path.join(here,'../cycle12/evidence/retrieval.json')));
assert.deepEqual(totals.cycle11['old-graph'],prior.totals.previous.graph);
assert.deepEqual(totals.cycle12['old-graph'],prior.totals.new.graph);
fs.writeFileSync(path.join(here,'evidence/retrieval.json'),JSON.stringify({planSha256:sha(p13),previousPlanHashes:[sha(p11),sha(p12)],tokenizer:'o200k_base proxy',budget:3500,totals,results,corpus,semanticInputSha256:sha(fs.readFileSync(path.join(work,'semantic-input.json')))},null,2)+'\n');console.log(JSON.stringify({totals}));
