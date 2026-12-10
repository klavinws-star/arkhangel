'use strict';
// Research only. Continue-style multiple retrieval channels, reusing actual Git/FTS packet builder.
// No autonomous semantic translation, no ranking library import, no new permissions.
const fs=require('node:fs'),path=require('node:path'),{buildPacket}=require('../app-builder/scripts/context-packet.cjs');
const source=JSON.parse(fs.readFileSync(path.join(__dirname,'evidence/bilingual-retrieval.json'))),repo=path.resolve(__dirname,'../../..'),prefix='research/app-builder/apps/',maxBytes=source.maxBytes;
const isTest=p=>/(?:^|\/)(?:[^/]*_test\.go|[^/]*test\.cjs)$/.test(p);
const results=[];
for(const c of source.results){
 const query=c.query+' '+c.hints,paths=c.files.map(x=>prefix+x),opts={repo,commit:source.commit,query,maxBytes};
 const channels=[paths.filter(p=>!isTest(p)),paths.filter(isTest)],candidates=[];
 for(const files of channels){if(!files.length)continue;const p=buildPacket({...opts,paths:files});if(p.excerpts.length){const e=p.excerpts[0];candidates.push({path:e.path,first:e.first,last:e.last,sha256:e.sha256})}}
 let packet=null,reason='two channels';try{packet=buildPacket({...opts,paths,required:candidates})}catch(e){if(!/Required context exceeds byte budget/.test(e.message))throw e;reason='required ranges did not fit; ordinary lexical fallback';packet=buildPacket({...opts,paths})}
 const hits=c.anchors.map(([file,line])=>({file,line,found:packet.excerpts.some(e=>e.path===prefix+file&&e.first<=line&&e.last>=line)}));
 results.push({id:c.id,lexical:c.variants['explicit-en-hints'].found,found:hits.filter(x=>x.found).length,total:hits.length,bytes:Buffer.byteLength(JSON.stringify(packet)),candidates,reason,hits});console.log(c.id+' '+results.at(-1).lexical+' -> '+results.at(-1).found+'/'+hits.length+' '+reason);
}
fs.writeFileSync(path.join(__dirname,'evidence/channel-retrieval.json'),JSON.stringify({results,notice:'Exploratory separate implementation/test channels, author-translated query, exact pinned chunks, same final byte budget; no hidden anchors used for selection. Failed budget attempts revert to ordinary lexical retrieval; do not promote without independent coverage evidence.'},null,2)+'\n');
