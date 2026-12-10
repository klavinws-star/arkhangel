'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{spawnSync}=require('node:child_process'),M=require('../app-builder/scripts/structural-index.cjs');
const here=__dirname,stage=process.argv[2],python=process.argv[3],exe=process.argv[4],stdRoot=path.join(stage,'cycle13-stdlib'),work=path.join(stage,'cycle13-retrieval'),embedding=path.join(stage,'cycle13-embedding'),enc=require(path.join(stage,'cycle11-deps/node_modules/js-tiktoken')).getEncoding('o200k_base'),sha=b=>createHash('sha256').update(b).digest('hex');
const input=fs.readFileSync(path.join(work,'semantic-input.json')),dataset=JSON.parse(input),earlier=JSON.parse(fs.readFileSync(path.join(work,'semantic-ranks.json')));
const ranker=path.join(here,'../app-builder/scripts/semantic-ranker.py'),r=spawnSync(python,['-I','-B',ranker,embedding],{input,encoding:'buffer',timeout:120000,maxBuffer:2097152,windowsHide:true});
assert.equal(r.status,0,r.stderr?.toString());const report=JSON.parse(r.stdout);assert.equal(report.inputSha256,sha(input));assert.equal(report.modelSha256,earlier.modelSha256);
for(const [id,value] of Object.entries(report.ranks))assert.deepEqual(value.order,earlier.ranks[id].order,id);
const man=JSON.parse(fs.readFileSync(path.join(stdRoot,'manifest.json'))),standard={root:fs.realpathSync.native(stdRoot),toolchain:man.toolchain,goos:man.goos,goarch:man.goarch,exports:man.exports},target={goos:'windows',goarch:'amd64'};
const pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))).filter(p=>p.repo==='golang/time'&&p.path.endsWith('.go')),all=M.read(path.join(here,'upstream/time'),pins),out=M.goIndex(all,{goExecutable:exe,goModule:'golang.org/x/time',goStandard:standard,goTarget:target}),files=all.filter(f=>!out.excluded.some(x=>x.path===f.path)),cs=M.chunks(files,out.entries,'structural');
assert.deepEqual(dataset.documents.time,cs.map((c,i)=>({id:i,text:c.qualified+'\n'+c.path+'\n'+c.text})));
const query=dataset.queries.find(x=>x.repo==='time'),rank={chunkDigest:M.chunkDigest(cs),...report.ranks[query.id]};
const passed=['candidate CPU ranker reproduces every experimental ordering','input/model binding exact'];
function check(n,fn){fn();passed.push(n);console.log('PASS '+n)}
check('candidate semantic packet exact proxy budget',()=>{const p=M.packet(files,out.entries,query.text,'semantic',3500,enc,[],rank);assert.ok(enc.encode(JSON.stringify(p)).length<=3500&&p.excerpts.length>0)});
check('stale query rejected',()=>assert.throws(()=>M.packet(files,out.entries,query.text+' другой','semantic',3500,enc,[],rank),/invalid semantic rank binding/));
check('stale chunk digest rejected',()=>assert.throws(()=>M.packet(files,out.entries,query.text,'semantic',3500,enc,[],{...rank,chunkDigest:'0'.repeat(64)}),/invalid semantic rank binding/));
check('duplicate ranking indices rejected',()=>assert.throws(()=>M.packet(files,out.entries,query.text,'semantic',3500,enc,[],{...rank,order:Array(cs.length).fill(0)}),/invalid semantic rank binding/));
check('semantic required source span preserved',()=>{const f=files[0],p=M.packet(files,out.entries,query.text,'semantic',3500,enc,[{path:f.path,first:1,last:1,sha256:f.sha256}],rank);assert.equal(p.excerpts[0].text,f.lines[0]);assert.ok(enc.encode(JSON.stringify(p)).length<=3500)});
fs.writeFileSync(path.join(here,'evidence/candidate-semantic.json'),JSON.stringify({passed,rankerSha256:sha(fs.readFileSync(ranker)),indexSha256:sha(fs.readFileSync(path.join(here,'../app-builder/scripts/structural-index.cjs'))),report},null,2)+'\n');console.log('CHECKS '+passed.length+' elapsed '+report.elapsedSeconds);
