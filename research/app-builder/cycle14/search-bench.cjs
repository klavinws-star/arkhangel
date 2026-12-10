'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),M=require('../app-builder/scripts/structural-index.cjs'),H=require('./hybrid-ranker.cjs');
const here=__dirname,stage=process.argv[2],python=process.argv[3],work=process.argv[4],deps=path.join(stage,'cycle11-deps'),ts=require(path.join(deps,'node_modules/typescript')),enc=require(path.join(deps,'node_modules/js-tiktoken')).getEncoding('o200k_base'),sha=b=>createHash('sha256').update(b).digest('hex');
assert.ok(path.isAbsolute(work)&&path.basename(work)==='cycle14-search-resume');fs.mkdirSync(work,{recursive:true});const cache=path.join(work,'cache');fs.mkdirSync(cache,{recursive:true});
const planBytes=fs.readFileSync(path.join(here,'retrieval-plan.json')),plan=JSON.parse(planBytes),pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))),results=[],receipts=[],tests=[];
const model=path.join(stage,'cycle13-embedding'),base=path.join(here,'../app-builder/scripts/semantic-ranker.py'),candidate=path.join(here,'windowed-ranker.py');
function invoke(script,raw,args,label){const r=spawnSync(python,['-I','-B',script,model,...args],{input:raw,encoding:'buffer',timeout:220000,maxBuffer:2*1024*1024,windowsHide:true});assert.equal(r.status,0,r.stderr?.toString());const j=JSON.parse(r.stdout);assert.equal(j.inputSha256,sha(raw));console.log(label+' '+JSON.stringify({seconds:j.elapsedSeconds,processed:j.processed,windows:j.windows,cacheHit:j.cacheHit,documentInference:j.documentInference,long:j.longDocuments,truncated:j.truncatedTexts}));return j}
for(const [repo,source] of [['state','codemirror/state'],['table','TanStack/table']]){
 const files=M.read(path.join(here,'upstream',repo),pins.filter(p=>p.repo===source&&p.path.endsWith('.ts')&&!p.path.startsWith('test/'))),entries=M.index(files,{ts}),cs=M.chunks(files,entries,'structural'),cases=plan.cases.filter(c=>c.repo===repo);
 const raw=Buffer.from(JSON.stringify({version:1,documents:{[repo]:cs.map((c,i)=>({id:i,text:c.qualified+'\n'+c.path+'\n'+c.text}))},queries:cases.map(c=>({id:c.id,repo,text:c.ru}))}));
 fs.writeFileSync(path.join(work,repo+'-input.json'),raw);const recorded=(script,args,phase)=>{const f=path.join(work,repo+'-'+phase+'.json');if(fs.existsSync(f)){const j=JSON.parse(fs.readFileSync(f));assert.equal(j.inputSha256,sha(raw));console.log('REUSE '+repo+' '+phase);return j}const j=invoke(script,raw,args,repo+' '+phase);fs.writeFileSync(f,JSON.stringify(j),{flag:'wx'});return j};const cold=recorded(candidate,[cache],'cold'),warm=recorded(candidate,[cache],'warm'),old=recorded(base,[],'old');
 assert.equal(cold.cacheHit,false);assert.equal(warm.cacheHit,true);assert.equal(warm.documentInference,0);assert.equal(cold.originalTokens,cold.coveredTokens);assert.equal(cold.cacheKey,warm.cacheKey);assert.deepEqual(cold.ranks,warm.ranks);tests.push(repo+' exact cached order and all passage tokens covered');
 receipts.push({repo,inputSha256:sha(raw),chunks:cs.length,files:files.length,old,cold,warm});
 for(const c of cases){
  const anchors=c.anchors.map(([p,q,line])=>{const es=entries.filter(e=>e.path===p&&e.qualified===q&&(!line||e.first===line));assert.equal(es.length,1,p+' '+q);const {first,last,key}=es[0];return {path:p,qualified:q,first,last,key}});
  const rank=(r)=>({chunkDigest:M.chunkDigest(cs),...r.ranks[c.id]}),a=rank(old),b=rank(cold),h=H.hybridRank(cs,c.ru,b,M),variants={};
  for(const [name,q,mode,x] of [['ru-lexical',c.ru,'structural',null],['en-ast',c.en,'ast-chunks',null],['old-dense',c.ru,'semantic',a],['window-dense',c.ru,'semantic',b],['hybrid-rrf',c.ru,'semantic',h],['hybrid-graph',c.ru,'semantic-graph',h]]){
   const packet=M.packet(files,entries,q,mode,3500,enc,[],x),tokens=enc.encode(JSON.stringify(packet)).length;assert.ok(tokens<=3500);
   const hits=anchors.map(a=>{let coverage=0;for(let i=a.first;i<=a.last;i++)if(packet.excerpts.some(e=>e.path===a.path&&e.first<=i&&i<=e.last))coverage++;return {...a,coverage,lines:a.last-a.first+1,full:coverage===a.last-a.first+1,start:packet.excerpts.some(e=>e.path===a.path&&e.first<=a.first&&e.last>=a.first)}});
   variants[name]={start:hits.filter(x=>x.start).length,full:hits.filter(x=>x.full).length,coveredLines:hits.reduce((n,x)=>n+x.coverage,0),totalLines:hits.reduce((n,x)=>n+x.lines,0),tokens,hits};
  }
  results.push({id:c.id,repo,sparseMatches:h.sparseMatches,variants});console.log(c.id+' '+Object.entries(variants).map(([m,v])=>m+'='+v.full+'/3').join(' '));
 }
 fs.writeFileSync(path.join(here,'evidence/search-partial.json'),JSON.stringify({planSha256:sha(planBytes),receipts,results,tests},null,2)+'\n');
}
assert.deepEqual(H.fuse([[2,1],[1,2,3],[5,3,1]],6),[1,2,3,5]);tests.push('published example ordering with standard k60');
assert.deepEqual(H.fuse([[2,0,1],[]],3),[2,0,1]);tests.push('no lexical hits preserve dense ordering');
assert.throws(()=>H.fuse([[0,0]],2));tests.push('duplicate ranking rejected');
const totals=Object.fromEntries(Object.keys(results[0].variants).map(m=>[m,{start:results.reduce((a,r)=>a+r.variants[m].start,0),full:results.reduce((a,r)=>a+r.variants[m].full,0),tokens:results.reduce((a,r)=>a+r.variants[m].tokens,0),coveredLines:results.reduce((a,r)=>a+r.variants[m].coveredLines,0),totalLines:results.reduce((a,r)=>a+r.variants[m].totalLines,0),total:results.reduce((a,r)=>a+r.variants[m].hits.length,0)}]));
fs.writeFileSync(path.join(here,'evidence/search.json'),JSON.stringify({planSha256:sha(planBytes),windowedSha256:sha(fs.readFileSync(candidate)),hybridSha256:sha(fs.readFileSync(path.join(here,'hybrid-ranker.cjs'))),receipts,results,tests,totals},null,2)+'\n');console.log(JSON.stringify({totals,tests}));
