'use strict';
// Author-selected frozen anchors, not blind independent relevance judgment.
const fs=require('node:fs'),path=require('node:path'),{buildPacket}=require('../app-builder/scripts/context-packet.cjs');
const repo=path.resolve(__dirname,'../../..'),commit='35accc076a56e627add45c80415b8a1705a22aba',prefix='research/app-builder/apps/';
const files=['delta/core.go','delta/main.go','delta/core_test.go','delta/worker_test.go','delta/ui/app.js','sortdesk/engine.cjs','sortdesk/server.cjs','sortdesk/test.cjs','sortdesk/crash-test.cjs'].map(x=>prefix+x);
const cases=[
 {id:'delta-cancellation',query:'worker cancellation Cancel shutdown',anchors:[['delta/main.go',157],['delta/worker_test.go',12]]},
 {id:'delta-archive',query:'Export parseReport archive report hash',anchors:[['delta/main.go',199],['delta/core.go',217],['delta/core_test.go',79]]},
 {id:'sortdesk-recovery',query:'pending retry partial restart recovery',anchors:[['sortdesk/engine.cjs',32],['sortdesk/crash-test.cjs',10]]},
 {id:'ru-only',query:'восстановление после прерывания копирования',anchors:[['sortdesk/engine.cjs',32],['sortdesk/crash-test.cjs',10]]},
 {id:'ru-explicit-code-terms',query:'восстановление pending retry partial restart recovery',anchors:[['sortdesk/engine.cjs',32],['sortdesk/crash-test.cjs',10]]},
];
const results=cases.map(c=>{const p=buildPacket({repo,commit,paths:files,query:c.query,maxBytes:12000});
 const anchors=c.anchors.map(([file,line])=>({file,line,found:p.excerpts.some(e=>e.path===prefix+file&&e.first<=line&&e.last>=line)}));
 return {...c,anchors,found:anchors.filter(x=>x.found).length,total:anchors.length,packetBytes:Buffer.byteLength(JSON.stringify(p)),omissions:p.omissions}
});
fs.writeFileSync(path.join(__dirname,'evidence','retrieval-eval.json'),JSON.stringify({commit,cases:results,limitations:'Author-selected anchors; only line coverage, not semantic relevance; no model benefit claim. Russian-only lexical search may abstain on English code. Add explicit code identifiers or require known source ranges, do not invent translation or claim absence.'},null,2)+'\n');
for(const c of results)console.log(c.id+' '+c.found+'/'+c.total+' bytes '+c.packetBytes);
