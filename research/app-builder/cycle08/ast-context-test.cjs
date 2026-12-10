'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{buildPacket}=require('../app-builder/scripts/context-packet.cjs');
const repo=path.resolve(__dirname,'../../..'),commit='35accc076a56e627add45c80415b8a1705a22aba',prefix='research/app-builder/';
const map=JSON.parse(fs.readFileSync(path.join(__dirname,'../cycle06/evidence/repo-map.json'),'utf8'));
const paths=map.map(f=>prefix+f.path),passed=[];
const check=(n,v)=>{assert.ok(v,n);passed.push(n);console.log('PASS '+n)};
function anchors(names){return names.map(name=>{const hits=map.flatMap(f=>f.symbols.filter(s=>s.name===name).map(s=>({path:prefix+f.path,sha256:f.sha256,first:s.line,last:s.end})));assert.equal(hits.length,1);return hits[0]})}
const cases=[{query:'worker cancellation Cancel shutdown',names:['Cancel','TestActualWorkerCancellation'],maxBytes:12000},{query:'Export parseReport archive report hash',names:['Export','parseReport','TestArchive'],maxBytes:20000}];
const results=cases.map(c=>{const required=anchors(c.names),p=buildPacket({repo,commit,paths,query:c.query,maxBytes:c.maxBytes,required});const found=required.filter(r=>p.excerpts.some(e=>e.path===r.path&&e.first===r.first&&e.last===r.last&&e.sha256===r.sha256&&e.reason==='required')).length;check('actual prior Go AST map exact full function ranges '+c.names.join(','),found===required.length);return {...c,found,total:required.length,sourceBytes:p.sourceBytes,packetBytes:Buffer.byteLength(JSON.stringify(p)),required}});
const r=anchors(['Cancel']);r[0].sha256='0'.repeat(64);assert.throws(()=>buildPacket({repo,commit,paths,query:'Cancel',required:r}),/hash mismatch/);check('stale AST map rejected',true);
fs.writeFileSync(path.join(__dirname,'evidence','ast-context-tests.json'),JSON.stringify({passed,results,note:'Explicit named anchors chosen by author from previous actual Go AST map; not autonomous retrieval recall. Full named functions retained or packet fails.'},null,2)+'\n');
