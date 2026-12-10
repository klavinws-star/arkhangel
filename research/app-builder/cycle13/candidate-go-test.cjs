'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),M=require('../app-builder/scripts/structural-index.cjs');
const exe=process.argv[2],deps=process.argv[3],enc=require(path.join(deps,'node_modules/js-tiktoken')).getEncoding('o200k_base');
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'ark-go12-')),pins=[],passed=[];
function put(p,text){const b=Buffer.from(text),f=path.join(root,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b);const pin={path:p,size:b.length,blob:blob(b)};pins.push(pin);return pin}
function check(n,f){f();passed.push(n);console.log('PASS '+n)}
try{
 put('api/api.go','package api\nfunc ComputeValue(x int) int { return x+1 }\ntype Worker struct{}\nfunc (*Worker) Run() int { return ComputeValue(1) }\n');
 put('other/api.go','package other\nfunc ComputeValue(x int) int { return x-1 }\n');
 put('client/client.go','package client\nimport a "example.org/lab/api"\nfunc Run() int { return a.ComputeValue(2) }\nfunc Method() int { w := &a.Worker{}; return w.Run() }\nfunc Shadow() int { a := struct{ComputeValue func(int) int}{func(x int) int{return x}}; return a.ComputeValue(2) }\n');
 put('client/client_test.go','package client_test\nimport c "example.org/lab/client"\nfunc TestExternal(){_ = c.Run()}\n');
 put('client/line.go','package client\n//line fake.go:999\nfunc Actual() int { return Run() }\n');
 const opts={goExecutable:exe,goModule:'example.org/lab'},files=M.read(root,pins),out=M.goIndex(files,opts),entries=M.index(files,opts);
 const get=(p,q)=>{const a=entries.filter(e=>e.path===p&&e.qualified===q);assert.equal(a.length,1);return a[0]};
 const links=(p,q)=>get(p,q).links.map(l=>l.key);
 check('native Go parser emits exact physical lines ignoring line directive',()=>assert.equal(get('client/line.go','Actual').first,3));
 check('type checker cross-package alias resolves precise declaration',()=>assert.deepEqual(links('client/client.go','Run'),[get('api/api.go','ComputeValue').key]));
 check('method selector resolves actual receiver',()=>assert.ok(links('client/client.go','Method').includes(get('api/api.go','Worker.Run').key)));
 check('same-name different package does not link',()=>assert.ok(!links('client/client.go','Run').includes(get('other/api.go','ComputeValue').key)));
 check('local shadow does not link to import',()=>assert.ok(!links('client/client.go','Shadow').includes(get('api/api.go','ComputeValue').key)));
 check('external test package links approved production definition',()=>assert.deepEqual(links('client/client_test.go','TestExternal'),[get('client/client.go','Run').key]));
 check('fixture fully typechecks',()=>assert.equal(out.typeErrors,0));
 check('Go analysis deterministic',()=>assert.deepEqual(out,M.goIndex(files,opts)));
 check('all four supported retrieval modes stay within exact proxy budget',()=>{for(const m of ['lexical','lexical40','structural','graph'])assert.ok(enc.encode(JSON.stringify(M.packet(files,entries,'compute value run',m,2000,enc))).length<=2000)});
 check('Go required exact lines and hash',()=>{const f=files.find(f=>f.path==='api/api.go'),p=M.packet(files,entries,'unmatched','structural',2000,enc,[{path:f.path,first:2,last:2,sha256:f.sha256}]);assert.equal(p.excerpts[0].text,f.lines[1])});
 check('unapproved import never loaded and reported',()=>{const p=put('bad/import.go','package bad\nimport "not.approved/anything"\nfunc F(){anything.Run()}\n');const r=M.goIndex(M.read(root,[p]),opts);assert.deepEqual(r.unresolvedImports,['not.approved/anything']);assert.ok(r.typeErrors>0)});
 check('partial Go analysis cannot silently discard diagnostics',()=>{const p=put('bad/partial.go','package bad\nimport "not.approved/another"\nfunc F(){another.Run()}\n'),f=M.read(root,[p]);assert.throws(()=>M.index(f,opts),/partial type resolution/);let diagnostics;const e=M.index(f,{...opts,onGoDiagnostics:x=>diagnostics=x});assert.ok(e.length&&diagnostics.typeErrors>0);assert.deepEqual(diagnostics.unresolvedImports,['not.approved/another'])});
 check('syntax errors fail closed',()=>{const p=put('bad/syntax.go','package bad\nfunc X( {');assert.throws(()=>M.goIndex(M.read(root,[p]),opts))});
 check('wrong hash rejected before parser',()=>assert.throws(()=>M.read(root,[{...pins[0],blob:'0'.repeat(40)}]),/blob mismatch/));
 fs.writeFileSync(path.join(__dirname,'evidence/candidate-go-tests.json'),JSON.stringify({passed,adapterSha256:sha(fs.readFileSync(path.join(__dirname,'go-symbols.go'))),exeSha256:sha(fs.readFileSync(exe)),indexSha256:sha(fs.readFileSync(path.join(__dirname,'../app-builder/scripts/structural-index.cjs')))},null,2)+'\n');
 console.log('CHECKS '+passed.length);
}finally{fs.rmSync(root,{recursive:true,force:true})}
