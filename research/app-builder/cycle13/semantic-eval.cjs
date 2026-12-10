'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),M=require('./semantic-index.cjs');
const here=__dirname,stage=process.argv[2],exe=process.argv[3],stdRoot=process.argv[4],work=process.argv[5],enc=require(path.join(stage,'cycle11-deps/node_modules/js-tiktoken')).getEncoding('o200k_base'),sha=b=>createHash('sha256').update(b).digest('hex');
const plan=JSON.parse(fs.readFileSync(path.join(here,'retrieval-plan.json'))),prev=JSON.parse(fs.readFileSync(path.join(here,'evidence/retrieval.json'))),input=fs.readFileSync(path.join(work,'semantic-input.json')),dataset=JSON.parse(input),inference=JSON.parse(fs.readFileSync(path.join(work,'semantic-ranks.json')));
assert.equal(sha(input),inference.inputSha256);assert.equal(prev.semanticInputSha256,inference.inputSha256);
const man=JSON.parse(fs.readFileSync(path.join(stdRoot,'manifest.json'))),standard={root:fs.realpathSync.native(stdRoot),toolchain:man.toolchain,goos:man.goos,goarch:man.goarch,exports:man.exports},target={goos:'windows',goarch:'amd64'};
const results=[],passed=[];
for(const [folder,repo,module] of [['time','golang/time','golang.org/x/time'],['btree','google/btree','github.com/google/btree']]){
 const pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))).filter(p=>p.repo===repo&&p.path.endsWith('.go')),all=M.read(path.join(here,'upstream',folder),pins),out=M.goIndex(all,{goExecutable:exe,goModule:module,goStandard:standard,goTarget:target}),files=all.filter(f=>!out.excluded.some(x=>x.path===f.path)),entries=out.entries,cs=M.chunks(files,entries,'structural');
 assert.deepEqual(dataset.documents[folder],cs.map((c,i)=>({id:i,text:c.qualified+'\n'+c.path+'\n'+c.text})));
 for(const c of plan.cases.filter(c=>c.repo===folder)){
  assert.equal(dataset.queries.find(x=>x.id===c.id).text,c.ru);
  const rank={chunkDigest:M.chunkDigest(cs),order:inference.ranks[c.id].order},anchor=prev.results.find(r=>r.id===c.id&&r.set==='new').variants['std-graph'].hits.map(({coverage,lines,start,full,...a})=>a),variants={};
  for(const mode of ['semantic','semantic-graph']){
   const p=M.packet(files,entries,c.ru,mode,3500,enc,[],rank),tokens=enc.encode(JSON.stringify(p)).length;assert.ok(tokens<=3500);
   const hits=anchor.map(a=>{let coverage=0;for(let i=a.first;i<=a.last;i++)if(p.excerpts.some(e=>e.path===a.path&&e.first<=i&&i<=e.last))coverage++;return {...a,coverage,lines:a.last-a.first+1,start:p.excerpts.some(e=>e.path===a.path&&e.first<=a.first&&e.last>=a.first),full:coverage===a.last-a.first+1}});
   variants[mode]={start:hits.filter(h=>h.start).length,full:hits.filter(h=>h.full).length,coveredLines:hits.reduce((n,h)=>n+h.coverage,0),totalLines:hits.reduce((n,h)=>n+h.lines,0),tokens,hits,excerpts:p.excerpts.map(({text,...e})=>e)};
  }
  if(results.length===0){
   assert.throws(()=>M.packet(files,entries,c.ru,'semantic',3500,enc,[],{...rank,chunkDigest:'0'.repeat(64)}),/invalid semantic rank binding/);passed.push('stale chunk digest rejected');
   assert.throws(()=>M.packet(files,entries,c.ru,'semantic',3500,enc,[],{...rank,order:Array(cs.length).fill(0)}),/invalid semantic rank binding/);passed.push('duplicate indices rejected');
   const f=files[0],pkt=M.packet(files,entries,c.ru,'semantic',3500,enc,[{path:f.path,first:1,last:1,sha256:f.sha256}],rank);assert.equal(pkt.excerpts[0].text,f.lines[0]);assert.ok(enc.encode(JSON.stringify(pkt)).length<=3500);passed.push('required SHA range preserved with semantic ranking');
  }
  results.push({id:c.id,repo:folder,variants});console.log(c.id+' '+Object.entries(variants).map(([m,v])=>m+'='+v.full+'/3').join(' '));
 }
}
const totals=Object.fromEntries(['semantic','semantic-graph'].map(m=>[m,{start:results.reduce((a,r)=>a+r.variants[m].start,0),full:results.reduce((a,r)=>a+r.variants[m].full,0),tokens:results.reduce((a,r)=>a+r.variants[m].tokens,0),total:results.reduce((a,r)=>a+r.variants[m].hits.length,0),coveredLines:results.reduce((a,r)=>a+r.variants[m].coveredLines,0),totalLines:results.reduce((a,r)=>a+r.variants[m].totalLines,0)}]));
fs.writeFileSync(path.join(here,'evidence/semantic-retrieval.json'),JSON.stringify({inputSha256:sha(input),inferenceSha256:sha(fs.readFileSync(path.join(work,'semantic-ranks.json'))),indexSha256:sha(fs.readFileSync(path.join(here,'semantic-index.cjs'))),passed,budget:3500,totals,results},null,2)+'\n');console.log(JSON.stringify({totals,passed}));
