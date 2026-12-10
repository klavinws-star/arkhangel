'use strict';
// Preserve exact Git blob bytes instead of relying on archive/checkout EOL
// conversion. An independently supplied expected bundle digest is mandatory.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {bundleHash,verifyBundle}=require('./skill-bundle.cjs'),{candidateManifest,loadCandidate}=require('./professional-catalog.cjs');
const [repo,commit,subdir,dst,expected]=process.argv.slice(2);
if(process.argv.length!==7||![repo,dst].every(p=>path.isAbsolute(p||''))||!(/^[a-f0-9]{40}$/.test(commit))||!(/^[a-f0-9]{64}$/.test(expected))||!subdir.split('/').every(n=>/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(n))||fs.existsSync(dst))throw Error('explicit immutable source and new destination required');
function read(n){
 if(!n.split('/').every(x=>/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(x)&&!x.endsWith('.')&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(x)))throw Error('invalid member');
 const r=spawnSync('git',['-C',repo,'cat-file','blob',commit+':'+subdir+'/'+n],{windowsHide:true,maxBuffer:1048577,timeout:5000});
 if(r.status!==0||r.stdout.length<1||r.stdout.length>1048576)throw Error('blob unavailable: '+n);
 return r.stdout;
}
const manifest=read('manifest.json'),p=JSON.parse(manifest.toString('utf8').replace(/^\uFEFF/,''));
if(!candidateManifest(p)||!Array.isArray(p.assets)||p.assets.length>62)throw Error('candidate shape');
const names=['manifest.json','SKILL.md',...p.assets];
if(new Set(names.map(x=>x.toLowerCase())).size!==names.length)throw Error('duplicate members');
const files=new Map([['manifest.json',manifest]]);let total=manifest.length;
for(const n of names.slice(1)){const b=read(n);total+=b.length;if(total>4194304)throw Error('bundle size');files.set(n,b)}
const actual=bundleHash(files);
if(actual!==expected){console.error(JSON.stringify({expected,actual,members:files.size}));throw Error('committed bytes differ from published pin')}
verifyBundle({files,approvedHash:expected,grants:[]});
fs.mkdirSync(dst);
for(const [n,b] of files){const f=path.join(dst,...n.split('/'));fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b,{flag:'wx'})}
const config={root:fs.realpathSync.native(dst),sha256:expected,sourceCommit:commit},loaded=loadCandidate(config);
A.equal(loaded.hash,expected);console.log(JSON.stringify({id:loaded.id,version:loaded.version,members:loaded.members.length,hash:loaded.hash,config,grants:[]}));
