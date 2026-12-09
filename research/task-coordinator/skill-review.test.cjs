'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {digest,reviewProfile}=require('./skill-review.cjs');
const manifest=Buffer.from(JSON.stringify({id:'arkhangel.paint',version:'0.1.0',capabilities:['stroke','fill','read_pixel']}));
const skill=Buffer.from('# Paint fixture\nDraw a closed shape and verify its interior.');
const approvedHash=digest(manifest,skill);
test('intersection of reviewed profile and host grants',()=>{
 const p=reviewProfile({manifest,skill,approvedHash,grants:['stroke','read_pixel','shell']});
 assert.deepEqual(p.allowed,['stroke','read_pixel']);assert(p.requireCapability('stroke'));
 assert.throws(()=>p.requireCapability('fill'),/denied/);assert.throws(()=>p.requireCapability('shell'),/denied/);
});
test('changed instruction or manifest rejected',()=>{
 for(const patch of [{skill:Buffer.from('changed')},{manifest:Buffer.from('{}')}])
 assert.throws(()=>reviewProfile({manifest,skill,approvedHash,grants:['stroke'],...patch}),/unapproved/);
});
test('even approved malformed manifest is rejected',()=>{
 const bad=Buffer.from(JSON.stringify({id:'../bad',version:'0.1.0',capabilities:['stroke']}));
 assert.throws(()=>reviewProfile({manifest:bad,skill,approvedHash:digest(bad,skill),grants:[]}),/invalid manifest/);
});
test('profile never grants its own capability',()=>{
 const p=reviewProfile({manifest,skill,approvedHash,grants:[]});
 assert.deepEqual(p.allowed,[]);assert.throws(()=>p.requireCapability('stroke'),/denied/);
});
test('Windows UTF-8 BOM is parsed but remains part of the reviewed bytes',()=>{
 const win=Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),manifest]);
 assert.throws(()=>reviewProfile({manifest:win,skill,approvedHash,grants:[]}),/unapproved/);
 assert.equal(reviewProfile({manifest:win,skill,approvedHash:digest(win,skill),grants:['stroke']}).id,'arkhangel.paint');
});
