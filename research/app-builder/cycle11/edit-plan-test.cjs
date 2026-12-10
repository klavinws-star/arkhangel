'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),{planEdits}=require('../app-builder/scripts/edit-plan.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex'),b=Buffer.from;
const passed=[],check=(n,v)=>{assert.ok(v,n);passed.push(n);console.log('PASS '+n)};
const a=b('one\r\n  two\r\nthree\r\nfour\r\n'),z=b('alpha\nbeta'),files=new Map([['a.js',a],['b.js',z]]);
const e=(p,search,replace)=>({path:p,beforeSha256:sha(files.get(p)),search,replace});
const edits=[e('a.js',['four'],['last']),e('a.js',['  two'],['  two!','  extra']),e('b.js',['beta'],['gamma'])],plans=planEdits(files,edits);
check('ordered simultaneous edits preserve CRLF and final newline',plans[0].bytes.equals(b('one\r\n  two!\r\n  extra\r\nthree\r\nlast\r\n')));
check('LF and no final newline retained',plans[1].bytes.equals(b('alpha\ngamma')));
check('source bytes not modified',a.equals(b('one\r\n  two\r\nthree\r\nfour\r\n'))&&z.equals(b('alpha\nbeta')));
check('source and result hashes exact',plans.every(p=>p.beforeSha256===sha(files.get(p.path))&&p.afterSha256===sha(p.bytes)));
const reject=(n,fn,re)=>{assert.throws(fn,re);check(n,true)};
reject('stale base rejected',()=>planEdits(files,[{...edits[0],beforeSha256:'0'.repeat(64)}]),/Stale/);
reject('no fuzzy whitespace match',()=>planEdits(files,[e('a.js',['two'],['x'])]),/No exact/);
reject('overlapping original ranges denied',()=>planEdits(files,[e('a.js',['one','  two'],['x']),e('a.js',['  two','three'],['y'])]),/Overlapping/);
reject('second invalid file cannot produce partial proposal',()=>planEdits(files,[edits[0],e('b.js',['missing'],['x'])]),/No exact/);
reject('no cross-file fallback',()=>planEdits(files,[e('a.js',['beta'],['x'])]),/No exact/);
const dup=new Map([['a.js',b('same\nsame\n')]]);reject('ambiguous exact matches denied',()=>planEdits(dup,[{path:'a.js',beforeSha256:sha(dup.get('a.js')),search:['same'],replace:['x']}]),/Ambiguous/);
reject('path outside allowlist denied',()=>planEdits(files,[{...edits[0],path:'../other.js'}]),/Invalid edit/);
reject('device filename denied',()=>planEdits(new Map([['CON.js',a]]),[edits[0]]),/Invalid approved/);
reject('case alias denied',()=>planEdits(new Map([['a.js',a],['A.js',a]]),[edits[0]]),/Invalid approved/);
reject('mixed newline rejected',()=>planEdits(new Map([['a.js',b('a\r\nb\n')]]),[edits[0]]),/mixed EOL/);
reject('empty search rejected',()=>planEdits(files,[e('a.js',[],['x'])]),/Invalid edit/);
reject('no-op denied',()=>planEdits(files,[e('a.js',['one'],['one'])]),/No effective/);
const u=b('\uFEFFПривет\nмир'),up=planEdits(new Map([['u.js',u]]),[{path:'u.js',beforeSha256:sha(u),search:['мир'],replace:['世界']}]);
check('Unicode and BOM preserved',up[0].bytes.equals(b('\uFEFFПривет\n世界')));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ark-edit09-'));
function git(args,input){const r=spawnSync('git',['-C',tmp,...args],{input,encoding:null,timeout:10000,maxBuffer:1048576,windowsHide:true});assert.ok(!r.error&&!r.signal);return r}
function ok(args,input){const r=git(args,input);assert.equal(r.status,0,r.stderr.toString());return r.stdout}
try{
 ok(['init','--template=','-q']);ok(['config','core.autocrlf','false']);
 fs.writeFileSync(path.join(tmp,'a.js'),a);fs.writeFileSync(path.join(tmp,'b.js'),z);ok(['add','--','a.js','b.js']);
 for(const p of plans)fs.writeFileSync(path.join(tmp,p.path),p.bytes);
 const patch=ok(['diff','--no-ext-diff','--binary','--','a.js','b.js']);
 fs.writeFileSync(path.join(tmp,'a.js'),a);fs.writeFileSync(path.join(tmp,'b.js'),z);
 ok(['apply','--check','--index','-'],patch);check('real git apply check has no working-tree effect',fs.readFileSync(path.join(tmp,'a.js')).equals(a)&&fs.readFileSync(path.join(tmp,'b.js')).equals(z));
 fs.writeFileSync(path.join(tmp,'b.js'),b('stale\n'));check('actual Git rejects stale second file',git(['apply','--index','-'],patch).status!==0&&fs.readFileSync(path.join(tmp,'a.js')).equals(a));
 fs.writeFileSync(path.join(tmp,'b.js'),z);ok(['add','--','b.js']);assert.ok(ok(['show',':b.js']).equals(z),'restaged exact baseline');ok(['apply','--index','-'],patch);
 check('actual Git applied exact expected bytes for both files',plans.every(p=>fs.readFileSync(path.join(tmp,p.path)).equals(p.bytes)));
 check('index matches actual file bytes',plans.every(p=>ok(['show',':'+p.path]).equals(p.bytes)));
 fs.writeFileSync(path.join(__dirname,'evidence','edit-plan-tests.json'),JSON.stringify({passed,patchSha256:sha(patch),outputs:plans.map(({bytes,...p})=>p),note:'Disposable Git repository, no crash or OS hostile same-user qualification.'},null,2)+'\n');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
