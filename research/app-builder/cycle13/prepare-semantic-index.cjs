'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
let s=fs.readFileSync('cycle13/structural-index.cjs','utf8');
function swap(a,b){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
swap('function packet(files,entries,query,mode,budget,encoder,required=[]){','function chunkDigest(cs){return sha(JSON.stringify(cs.map(({path,first,last,key,sha256,text})=>({path,first,last,key,sha256,text}))))}\nfunction packet(files,entries,query,mode,budget,encoder,required=[],externalRanks){');
swap("'ast-chunks','ast-graph'].includes(mode)","'ast-chunks','ast-graph','semantic','semantic-graph'].includes(mode)");
swap(' try{db.exec("CREATE VIRTUAL TABLE idx',' try{if(mode===\'semantic\'||mode===\'semantic-graph\'){assert.ok(externalRanks&&externalRanks.chunkDigest===chunkDigest(cs)&&Array.isArray(externalRanks.order)&&externalRanks.order.length===cs.length&&new Set(externalRanks.order).size===cs.length&&externalRanks.order.every(i=>Number.isSafeInteger(i)&&i>=0&&i<cs.length),\'invalid semantic rank binding\');ranks=externalRanks.order.slice(0,400)}else{db.exec("CREATE VIRTUAL TABLE idx');
swap(".map(r=>r.rowid-1)}finally{db.close()}",".map(r=>r.rowid-1)}}finally{db.close()}");
swap("if(mode==='graph'||mode==='ast-graph')for","if(mode==='graph'||mode==='ast-graph'||mode==='semantic-graph')for");
swap('goIndex,chunks};','goIndex,chunks,chunkDigest};');
fs.writeFileSync('cycle13/semantic-index.cjs',s);
