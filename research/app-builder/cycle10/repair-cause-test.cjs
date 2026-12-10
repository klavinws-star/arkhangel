'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {gradeTransition}=require('../app-builder/scripts/repair-gate.cjs');
const reporter=pathToFileURL(path.resolve(__dirname,'../app-builder/scripts/test-events-reporter.cjs')).href,fixture=path.join(__dirname,'repair-fixture.cjs');
const c={failToPass:['target behavior'],passToPass:['preserved behavior']};
function run(mode){const r=spawnSync(process.execPath,['--test','--test-reporter',reporter,fixture],{env:{...process.env,ARK_REPAIR_FIXTURE:mode},encoding:'utf8',timeout:10000});assert.ok(!r.error&&!r.signal);return {stdout:r.stdout,exitCode:r.status}}
const broken=run('broken-harness'),fixed=run('fixed'),expected=run('defect');
const bad=gradeTransition(broken,fixed,c),good=gradeTransition(expected,fixed,c);
const evidence={badResolved:bad.resolved,goodResolved:good.resolved,broken:bad.before,expected:good.before,candidate:good.after};
fs.writeFileSync(path.join(__dirname,'evidence',process.env.ARK_BASELINE==='1'?'cause-before.json':'cause-after.json'),JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify({badResolved:bad.resolved,goodResolved:good.resolved}));
assert.equal(bad.resolved,false,'TypeError is not intended assertion failure');assert.equal(good.resolved,true);
