'use strict';
// Adapted fail-to-pass / pass-to-pass grading and execution-evidence idea from
// SWE-bench swebench/harness/grading.py, 02e7a74ffd0b707aab73d203fe87bdc7c76afc8e, MIT.
// Original license retained in ../upstream/swe-bench/LICENSE; original code in cycle08.
// Stricter ARKHANGEL policy: no skipped, xfail, missing, truncated IDs or empty categories.
const {createHash}=require('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex');
function parseRun({stdout,exitCode,signal=null,error=null},expected){
 if(error||signal||![0,1].includes(exitCode)||typeof stdout!=='string'||Buffer.byteLength(stdout)>1048576)throw Error('Unverified runner exit');
 if(!Array.isArray(expected)||!expected.length||expected.length>200||new Set(expected).size!==expected.length||expected.some(x=>typeof x!=='string'||!x))throw Error('Explicit unique expected tests required');
 let rows;
 try{rows=stdout.trim().split(/\r?\n/).map(x=>JSON.parse(x))}catch{throw Error('Invalid runner evidence')}
 const tests=rows.filter(x=>x.kind==='test'),summary=rows.filter(x=>x.kind==='summary'&&x.file===null);
 if(rows.some(x=>!['test','summary'].includes(x.kind))||summary.length!==1||rows.at(-1)!==summary[0]||tests.length!==expected.length)throw Error('Missing or unexpected runner results');
 const statuses=new Map(),errorCodes=new Map();
 for(const t of tests){if(!expected.includes(t.name)||statuses.has(t.name)||t.nesting!==0||!['passed','failed','skipped','todo'].includes(t.status))throw Error('Unexpected or duplicate test');statuses.set(t.name,t.status);errorCodes.set(t.name,t.errorCode??null)}
 const count=k=>tests.filter(x=>x.status===k).length,c=summary[0].counts;
 if(!c||c.tests!==tests.length||c.topLevel!==tests.length||c.suites!==0||c.cancelled!==0||c.passed!==count('passed')||c.failed!==count('failed')||c.skipped!==count('skipped')||c.todo!==count('todo')||summary[0].success!==(exitCode===0)||(exitCode===0)!==(c.failed===0))throw Error('Summary or exit inconsistent');
 return {exitCode,statuses:Object.fromEntries(statuses),errorCodes:Object.fromEntries(errorCodes),stdoutSha256:sha(stdout),counts:c};
}
function gradeTransition(baseline,candidate,{failToPass,passToPass}){
 if(!Array.isArray(failToPass)||!failToPass.length||!Array.isArray(passToPass)||!passToPass.length)throw Error('Both repair and preservation tests required');
 const expected=[...failToPass,...passToPass];if(new Set(expected).size!==expected.length)throw Error('Overlapping categories');
 const before=parseRun(baseline,expected),after=parseRun(candidate,expected);
 const fail=failToPass.filter(x=>before.statuses[x]!=='failed'||before.errorCodes[x]!=='ERR_ASSERTION'||after.statuses[x]!=='passed');
 const regress=passToPass.filter(x=>before.statuses[x]!=='passed'||after.statuses[x]!=='passed');
 const resolved=fail.length===0&&regress.length===0&&before.exitCode===1&&after.exitCode===0;
 return {resolved,failToPass:{success:failToPass.filter(x=>!fail.includes(x)),failure:fail},passToPass:{success:passToPass.filter(x=>!regress.includes(x)),failure:regress},before,after,notice:'Trusted reviewed test fixture only; not a sandbox or approval. No proof against malicious runner/test tampering.'};
}
module.exports={parseRun,gradeTransition};
