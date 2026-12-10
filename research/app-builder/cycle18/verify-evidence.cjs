'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),M=require('../app-builder/scripts/design-contract.cjs');
const b=n=>fs.readFileSync(path.join(__dirname,n)),j=n=>JSON.parse(b(n)),sha=x=>createHash('sha256').update(x).digest('hex'),blob=x=>createHash('sha1').update('blob '+x.length+'\0').update(x).digest('hex'),passed=[];
function check(n,f){f();passed.push(n);console.log('PASS '+n)}
const s=j('evidence/state-tests.json'),r=j('evidence/browser-tests.json'),old=j('evidence/initial/browser-tests.json'),os=j('evidence/initial/state-tests.json'),pins=j('evidence/upstream-pins.json'),protocol=j('protocol.json');
check('frozen before-code inputs unchanged',()=>{for(const [n,h] of Object.entries(s.frozen))assert.equal(sha(b(n)),h);assert.deepEqual(s.frozen,os.frozen);assert.equal(protocol.frozenBeforeCode,true);assert.equal(protocol.tasks.length,8)});
check('valid task-specific brief',()=>assert.equal(M.validateBrief(j('brief.json')).manualReview,true));
check('same exact final source across node and browser receipts',()=>{assert.equal(s.passed.length,20);assert.equal(r.passed.length,29);assert.equal(s.sourceSha256,r.sourceSha256);assert.equal(sha(b('study/patchbay.html')),s.sourceSha256)});
check('original build preserved and matched to initial tests',()=>{assert.equal(old.passed.length,27);assert.equal(sha(b('evidence/initial/patchbay.html')),old.sourceSha256);assert.equal(os.sourceSha256,old.sourceSha256)});
check('all 8 frozen tasks actually exercised in both layouts',()=>{for(const mode of ['timeline','table'])for(let k=1;k<=8;k++)assert.ok(r.passed.some(n=>n.startsWith(mode+' T'+k+' ')))});
check('initial contrast failure retained; final no detected violations',()=>{assert.ok(old.audits.some(a=>a.violations.some(v=>v.id==='color-contrast')));assert.equal(r.audits.length,4);assert.ok(r.audits.every(a=>a.violations.length===0));assert.ok(r.audits.some(a=>a.incomplete.length>0))});
check('all before and after screenshot bytes match',()=>{for(const [v,dir] of [[r,'evidence/'],[old,'evidence/initial/']]){assert.equal(v.screens.length,6);for(const x of v.screens)assert.equal(sha(b(dir+x.file)),x.sha256)}});
check('exact original FullCalendar source and license',()=>{assert.equal(pins.length,4);for(const p of pins){const x=b(p.local);assert.equal(x.length,p.bytes);assert.equal(blob(x),p.blob);assert.equal(sha(x),p.sha256)}});
check('existing candidate remains unchanged',()=>{const p=j('../app-builder/manifest.json');assert.equal(p.version,'0.17.0');assert.equal(p.approved,false)});
const result={passed,frozen:s.frozen,sourceSha256:s.sourceSha256,nodeChecks:s.passed.length,browserChecks:r.passed.length,scenariosPerLayout:8,layouts:2,screens:12,originalSourceBlobs:4,candidate:'0.17.0 unchanged',scope:'authored matched comparison on frozen synthetic data; not blind model A/B, user performance or aesthetic acceptance; workflow brief only; consumer visual brief remains pending'};
fs.writeFileSync(path.join(__dirname,'evidence/verification.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
