'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),M=require('../app-builder/scripts/structural-index.cjs');
const exe=process.argv[2],stdRoot=process.argv[3],deps=process.argv[4],python=process.argv[5],manifest=JSON.parse(fs.readFileSync(path.join(stdRoot,'manifest.json'))),std={root:fs.realpathSync.native(stdRoot),toolchain:manifest.toolchain,goos:manifest.goos,goarch:manifest.goarch,exports:manifest.exports},ts=require(path.join(deps,'node_modules/typescript')),enc=require(path.join(deps,'node_modules/js-tiktoken')).getEncoding('o200k_base');
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'ark-go13-')),pins=[],passed=[];
function put(p,text){const b=Buffer.from(text),f=path.join(root,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b);const pin={path:p,size:b.length,blob:blob(b)};pins.push(pin);return pin}
function check(n,f){f();passed.push(n);console.log('PASS '+n)}
const opts={goExecutable:exe,goModule:'example.org/lab',goStandard:std,goTarget:{goos:'windows',goarch:'amd64'}};
try{
 put('api/api.go','package api\nimport "context"\ntype Worker struct{}\nfunc (*Worker) Run(c context.Context) error {return c.Err()}\nfunc Make() *Worker {return &Worker{}}\n');
 put('client/client.go','package client\nimport ("context"; a "example.org/lab/api")\nfunc Run() error {return a.Make().Run(context.Background())}\n');
 put('client/client_windows.go','package client\nfunc Platform() string {return "windows"}\n');
 put('client/client_linux.go','package client\nfunc Platform() string {return "linux"}\n');
 put('client/old.go','//go:build !go1.18\n\npackage client\nfunc Old() {}\n');
 put('client/new.go','//go:build go1.18\n\npackage client\nfunc New() {}\n');
 put('client/native.go','package client\nimport "C"\nfunc Native() {}\n');
 put('client/client_test.go','package client_test\nimport ("testing"; c "example.org/lab/client")\nfunc TestExternal(t *testing.T){if c.Run()!=nil{t.Fatal("failed")}}\n');
 const long='package client\nfunc Long() int {\n n:=0\n'+Array.from({length:12},(_,i)=>' if n >= '+i+' {\n  n++\n  n++\n  n++\n  n++\n }\n').join('')+' return n\n}\n';put('client/long.go',long);
 const files=M.read(root,pins),out=M.goIndex(files,opts),get=(p,q)=>{const a=out.entries.filter(e=>e.path===p&&e.qualified===q);assert.equal(a.length,1,p+' '+q);return a[0]};
 check('actual standard context and testing types resolve',()=>{assert.equal(out.typeErrors,0);assert.deepEqual(out.unresolvedImports,[]);assert.ok(out.standardImports.includes('context')&&out.standardImports.includes('testing'))});
 check('resolved receiver through standard typed signature',()=>assert.ok(get('client/client.go','Run').links.some(l=>l.key===get('api/api.go','Worker.Run').key)));
 check('native OS suffix selects Windows',()=>assert.deepEqual(out.entries.filter(e=>e.qualified==='Platform').map(e=>e.path),['client/client_windows.go']));
 check('native release and cgo constraints are explicit',()=>assert.deepEqual(out.excluded.map(x=>[x.path,x.reason]),[['client/client_linux.go','build-constraint'],['client/native.go','cgo-disabled'],['client/old.go','build-constraint']]));
 check('target selection requires explicit diagnostics callback',()=>assert.throws(()=>M.index(files,opts),/partial type resolution/));
 check('build exclusions reported to index consumer',()=>{let report;M.index(files,{...opts,onGoDiagnostics:r=>report=r});assert.deepEqual(report.excluded,out.excluded)});
 check('unapproved standard import stays unresolved',()=>{const p=put('bad/x.go','package bad\nimport "archive/tar"\nfunc F(){_ = tar.TypeReg}\n');const reduced={...std,exports:{context:std.exports.context}};const x=M.goIndex(M.read(root,[p]),{...opts,goStandard:reduced});assert.ok(x.typeErrors>0);assert.deepEqual(x.unresolvedImports,['archive/tar'])});
 check('toolchain/target mismatch rejected',()=>assert.throws(()=>M.goIndex(files,{...opts,goStandard:{...std,toolchain:'go1.0'}})));
 check('bad export digest rejected',()=>{const p=put('hash/x.go','package hash\nimport "context"\nfunc F(){_ = context.Background()}\n');const fake={...std,exports:{context:{sha256:'0'.repeat(64),size:std.exports.context.size}}};assert.throws(()=>M.goIndex(M.read(root,[p]),{...opts,goStandard:fake}))});
 check('actual byte tampering is rejected',()=>{const dir=path.join(root,'exports');fs.mkdirSync(dir);const p=std.exports.context,b=fs.readFileSync(path.join(std.root,p.sha256+'.a'));b[b.length-1]^=1;fs.writeFileSync(path.join(dir,p.sha256+'.a'),b);const f=put('hash2/x.go','package hash2\nimport "context"\nfunc F(){_ = context.Background()}\n');assert.throws(()=>M.goIndex(M.read(root,[f]),{...opts,goStandard:{...std,root:dir,exports:{context:p}}}),/hash mismatch/)});
 check('native Go statement boundaries used and complete',()=>{const e=get('client/long.go','Long'),cs=M.chunks(files,[e],'ast-chunks');assert.ok(cs.length>1&&e.cuts.includes(cs[0].last));assert.equal(cs[0].first,e.first);assert.equal(cs.at(-1).last,e.last);for(let i=0;i<cs.length;i++){assert.ok(cs[i].last-cs[i].first<40);if(i+1<cs.length){assert.ok(e.cuts.includes(cs[i].last));assert.equal(cs[i].last+1,cs[i+1].first)}}});
 const pp=put('python/example.py','def longer():\n    n = 0\n'+Array.from({length:12},(_,i)=>'    if n >= '+i+':\n        n += 1\n        n += 1\n        n += 1\n        n += 1\n').join('')+'    return n\n');
 const tp=put('typescript/example.ts','export function longer(): number {\n let n=0;\n'+Array.from({length:12},(_,i)=>' if(n>='+i+') {\n  n++;\n  n++;\n  n++;\n  n++;\n }\n').join('')+' return n;\n}\n');
 const tf=M.read(root,[pp,tp]),entries=M.index(tf,{ts,python,pythonScript:path.join(__dirname,'../app-builder/scripts/python-symbols.py')});
 check('Python and TypeScript actual AST boundaries produced',()=>{for(const e of entries.filter(e=>e.name==='longer')){assert.ok(e.cuts.length>20);const cs=M.chunks(tf,[e],'ast-chunks');assert.ok(cs.length>1);assert.equal(cs.at(-1).last,e.last);assert.ok(e.cuts.includes(cs[0].last));assert.ok(cs.every(c=>c.last-c.first<40))}});
 check('AST modes preserve mandatory ranges and exact token cap',()=>{for(const mode of ['ast-chunks','ast-graph']){const f=tf[0],pkt=M.packet(tf,entries,'longer',mode,1600,enc,[{path:f.path,first:1,last:1,sha256:f.sha256}]);assert.ok(enc.encode(JSON.stringify(pkt)).length<=1600);assert.equal(pkt.excerpts[0].text,f.lines[0]);assert.deepEqual(pkt,M.packet(tf,entries,'longer',mode,1600,enc,[{path:f.path,first:1,last:1,sha256:f.sha256}]))}});
 check('oversized statement fallback is bounded and complete',()=>{const f=tf[0],e={path:f.path,first:1,last:Math.min(f.lines.length,81),key:'x',qualified:'longer',name:'longer',cuts:[],links:[]};const cs=M.chunks(tf,[e],'ast-chunks');assert.equal(cs[0].last,40);assert.equal(cs.at(-1).last,e.last)});
 fs.writeFileSync(path.join(__dirname,'evidence/candidate-adapter-tests.json'),JSON.stringify({passed,adapterSha256:sha(fs.readFileSync(path.join(__dirname,'go-symbols.go'))),exeSha256:sha(fs.readFileSync(exe)),indexSha256:sha(fs.readFileSync(path.join(__dirname,'../app-builder/scripts/structural-index.cjs'))),pythonSha256:sha(fs.readFileSync(path.join(__dirname,'../app-builder/scripts/python-symbols.py'))),standardManifestSha256:sha(fs.readFileSync(path.join(stdRoot,'manifest.json')))},null,2)+'\n');console.log('CHECKS '+passed.length)
}finally{fs.rmSync(root,{recursive:true,force:true})}
