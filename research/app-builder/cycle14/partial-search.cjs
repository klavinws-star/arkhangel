'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),M=require('../app-builder/scripts/structural-index.cjs'),H=require('./hybrid-ranker.cjs');
const here=__dirname,stage=process.argv[2],ts=require(path.join(stage,'cycle11-deps/node_modules/typescript')),enc=require(path.join(stage,'cycle11-deps/node_modules/js-tiktoken')).getEncoding('o200k_base'),sha=b=>createHash('sha256').update(b).digest('hex');
const planBytes=fs.readFileSync(path.join(here,'retrieval-plan.json')),plan=JSON.parse(planBytes),pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))),results=[],tests=[];
const check=(n,fn)=>{fn();tests.push(n)};
check('RRF standard rank fusion ordering',()=>assert.deepEqual(H.fuse([[2,1],[1,2,3],[5,3,1]],6),[1,2,3,5]));
check('no lexical hits preserve dense ordering',()=>assert.deepEqual(H.fuse([[2,0,1],[]],3),[2,0,1]));
check('duplicates rejected',()=>assert.throws(()=>H.fuse([[0,0]],2)));
check('tie ordering deterministic',()=>assert.deepEqual(H.fuse([[1,0],[0,1]],2),[0,1]));
const work=path.join(stage,'cycle14-search-resume');
function score(packet,anchors){const tokens=enc.encode(JSON.stringify(packet)).length;assert.ok(tokens<=3500);const hits=anchors.map(a=>{let coverage=0;for(let i=a.first;i<=a.last;i++)if(packet.excerpts.some(e=>e.path===a.path&&e.first<=i&&i<=e.last))coverage++;return {...a,coverage,lines:a.last-a.first+1,full:coverage===a.last-a.first+1,start:packet.excerpts.some(e=>e.path===a.path&&e.first<=a.first&&e.last>=a.first)}});return {start:hits.filter(x=>x.start).length,full:hits.filter(x=>x.full).length,coveredLines:hits.reduce((n,x)=>n+x.coverage,0),totalLines:hits.reduce((n,x)=>n+x.lines,0),tokens,hits}}
const newCorpora=[];
for(const [repo,source] of [['state','codemirror/state'],['table','TanStack/table']]){
 const files=M.read(path.join(here,'upstream',repo),pins.filter(p=>p.repo===source&&p.path.endsWith('.ts')&&!p.path.startsWith('test/'))),entries=M.index(files,{ts}),cs=M.chunks(files,entries,'structural'),cases=plan.cases.filter(c=>c.repo===repo);
 const raw=Buffer.from(JSON.stringify({version:1,documents:{[repo]:cs.map((c,i)=>({id:i,text:c.qualified+'\n'+c.path+'\n'+c.text}))},queries:cases.map(c=>({id:c.id,repo,text:c.ru}))}));
 const f=path.join(work,repo+'-input.json');if(fs.existsSync(f))assert.deepEqual(raw,fs.readFileSync(f));else fs.writeFileSync(f,raw,{flag:'wx'});
 newCorpora.push({repo,files:files.length,chunks:cs.length,inputSha256:sha(raw)});
 for(const c of cases){const anchors=c.anchors.map(([p,q,line])=>{const es=entries.filter(e=>e.path===p&&e.qualified===q&&(!line||e.first===line));assert.equal(es.length,1,p+' '+q);const {first,last,key}=es[0];return {path:p,qualified:q,first,last,key}});
 const sparse=H.bm25(cs,c.ru,M.terms),v={};for(const [name,q,mode] of [['ru-structural',c.ru,'structural'],['en-ast',c.en,'ast-chunks']])v[name]=score(M.packet(files,entries,q,mode,3500,enc),anchors);
 results.push({set:'new',repo,id:c.id,sparseMatches:sparse.length,variants:v});console.log('NEW '+c.id+' '+Object.entries(v).map(([m,x])=>m+'='+x.full+'/3').join(' '))}
}
// Reuse actual cycle13 E5 candidate orderings; historical replay, NOT new independent model evidence.
const past=path.join(here,'../cycle13'),pastPlan=JSON.parse(fs.readFileSync(path.join(past,'retrieval-plan.json'))),pastEvidence=JSON.parse(fs.readFileSync(path.join(past,'evidence/retrieval.json'))),rankReport=JSON.parse(fs.readFileSync(path.join(past,'evidence/candidate-semantic.json'))).report,oldInput=fs.readFileSync(path.join(stage,'cycle13-retrieval/semantic-input.json')),dataset=JSON.parse(oldInput);
assert.equal(sha(oldInput),rankReport.inputSha256);
const oldPins=JSON.parse(fs.readFileSync(path.join(past,'upstream-pins.json'))),stdRoot=path.join(stage,'cycle13-stdlib'),man=JSON.parse(fs.readFileSync(path.join(stdRoot,'manifest.json'))),standard={root:fs.realpathSync.native(stdRoot),toolchain:man.toolchain,goos:man.goos,goarch:man.goarch,exports:man.exports},target={goos:'windows',goarch:'amd64'},exe=path.join(stage,'cycle13-go/go-symbols.exe');
for(const [folder,repo,module] of [['time','golang/time','golang.org/x/time'],['btree','google/btree','github.com/google/btree']]){
 const all=M.read(path.join(past,'upstream',folder),oldPins.filter(p=>p.repo===repo&&p.path.endsWith('.go'))),out=M.goIndex(all,{goExecutable:exe,goModule:module,goStandard:standard,goTarget:target}),files=all.filter(f=>!out.excluded.some(x=>x.path===f.path)),cs=M.chunks(files,out.entries,'structural');
 assert.deepEqual(dataset.documents[folder],cs.map((c,i)=>({id:i,text:c.qualified+'\n'+c.path+'\n'+c.text})));
 for(const c of pastPlan.cases.filter(c=>c.repo===folder)){
 const a={chunkDigest:M.chunkDigest(cs),...rankReport.ranks[c.id]},h=H.hybridRank(cs,c.ru,a,M),anchors=pastEvidence.results.find(x=>x.id===c.id&&x.set==='new').variants['std-graph'].hits.map(({coverage,lines,start,full,...a})=>a),variants={};
 variants.dense=score(M.packet(files,out.entries,c.ru,'semantic',3500,enc,[],a),anchors);
 variants.hybrid=score(M.packet(files,out.entries,c.ru,'semantic',3500,enc,[],h),anchors);
 if(!tests.includes('stale query and chunk binding rejected')){
 assert.throws(()=>H.hybridRank(cs,c.ru+' другое',a,M));assert.throws(()=>H.hybridRank(cs,c.ru,{...a,chunkDigest:'0'.repeat(64)},M));tests.push('stale query and chunk binding rejected')}
 results.push({set:'historical',repo:folder,id:c.id,sparseMatches:h.sparseMatches,variants});console.log('HISTORICAL '+c.id+' dense='+variants.dense.full+'/3 hybrid='+variants.hybrid.full+'/3');
 }
}
const totals={};for(const set of ['new','historical']){const rows=results.filter(x=>x.set===set);totals[set]=Object.fromEntries(Object.keys(rows[0].variants).map(m=>[m,{start:rows.reduce((a,r)=>a+r.variants[m].start,0),full:rows.reduce((a,r)=>a+r.variants[m].full,0),coveredLines:rows.reduce((a,r)=>a+r.variants[m].coveredLines,0),totalLines:rows.reduce((a,r)=>a+r.variants[m].totalLines,0),tokens:rows.reduce((a,r)=>a+r.variants[m].tokens,0),total:18}]))}
assert.equal(totals.historical.dense.full,11);
fs.writeFileSync(path.join(here,'evidence/search-partial.json'),JSON.stringify({planSha256:sha(planBytes),hybridSha256:sha(fs.readFileSync(path.join(here,'hybrid-ranker.cjs'))),newCorpora,tests,totals,results,limitation:'New inference blocked by 3072 MiB resource gate; historical cached E5 orderings only, no held-out semantic score.'},null,2)+'\n');console.log(JSON.stringify({totals,tests,newCorpora}));
