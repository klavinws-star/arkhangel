const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
// Graph fixture only. Explicit known pack order, no assumed mod_data internals.
const base={'pool:start':{refs:['nbt:old']},'nbt:old':{refs:[]}},top={'pool:start':{refs:['nbt:new']}},fix={'nbt:new':{refs:[]}};
function audit(packs){const effective=Object.assign({},...packs);return Object.entries(effective).flatMap(([from,r])=>r.refs.filter(to=>!(to in effective)).map(to=>({from,to})))}
const tests=[];function check(n,f){f();tests.push(n)}
check('base resolved',()=>assert.deepEqual(audit([base]),[]));
check('overlay replaces edges',()=>assert.deepEqual(audit([base,top]),[{from:'pool:start',to:'nbt:new'}]));
check('reverse changes effective graph',()=>assert.deepEqual(audit([top,base]),[]));
check('target provider resolves',()=>assert.deepEqual(audit([base,top,fix]),[]));
check('unreferenced absent target does not cause error',()=>assert.deepEqual(audit([{'pool:start':{refs:[]}}]),[]));
const out={status:'PASS',assertions:tests.length,tests,scope:'synthetic graph fixture, explicit last-wins order consistent with actual ResourceManager fixture; no Minecraft registry decoding'};
fs.writeFileSync(path.join(__dirname,'graph-fixture-results.json'),JSON.stringify(out,null,2));console.log(JSON.stringify(out));
