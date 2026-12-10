'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),M=require('../app-builder/scripts/structural-index.cjs');
const deps=process.argv[2],python=process.argv[3],ts=require(path.join(deps,'node_modules/typescript')),enc=require(path.join(deps,'node_modules/js-tiktoken')).getEncoding('o200k_base');
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'ark-struct11-')),passed=[],pins=[];
function put(p,text){const b=Buffer.from(text),f=path.join(root,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b);const pin={path:p,size:b.length,blob:blob(b)};pins.push(pin);return pin}
function check(n,fn){fn();passed.push(n);console.log('PASS '+n)}
try{
 put('src/api.ts','export function computeValue(x:number) {\n  return x+1;\n}\n');
 put('src/use.ts',"import {computeValue as calc} from './api.js';\nexport class Worker {\n  #run() { return calc(2); }\n  start() { return this.#run(); }\n}\n");
 put('src/other.ts','export function computeValue(x:number) {return x-1;}\n');
 put('src/pkg/helper.py','def normalize(x):\n    return x.lower()\n');
 put('src/pkg/use.py','from .helper import normalize as norm\nclass Worker:\n    def run(self, value):\n        return norm(value)\n    def start(self):\n        return self.run("ABC")\n    def shadow(self, norm):\n        return norm("ABC")\n');
 put('src/pkg/other.py','def normalize(x):\n    return x\n');
 put('src/pkg/long.py','def long_task():\n'+Array.from({length:85},(_,i)=>'    item'+i+' = '+i).join('\n')+'\n    return item84\n');
 const files=M.read(root,pins),entries=M.index(files,{ts,python,pythonScript:path.join(__dirname,'python-symbols.py')});
 const get=(p,q)=>{const a=entries.filter(e=>e.path===p&&e.qualified===q);assert.equal(a.length,1);return a[0]};
 const byKey=new Map(entries.map(e=>[e.key,e]));
 check('exact Git blob and SHA256 provenance',()=>assert.ok(files.every(f=>f.sha256===sha(fs.readFileSync(path.join(root,f.path)))&&f.oid===pins.find(p=>p.path===f.path).blob)));
 check('real TypeScript compiler alias resolves correct definition not duplicate',()=>{const l=get('src/use.ts','Worker.#run').links;assert.ok(l.some(x=>byKey.get(x.key)?.path==='src/api.ts'));assert.ok(!l.some(x=>byKey.get(x.key)?.path==='src/other.ts'))});
 check('TypeScript private method declaration resolves',()=>assert.ok(get('src/use.ts','Worker.start').links.some(x=>byKey.get(x.key)?.qualified==='Worker.#run')));
 check('Python relative alias resolves module candidate not duplicate',()=>{const l=get('src/pkg/use.py','Worker.run').links;assert.ok(l.some(x=>byKey.get(x.key)?.path==='src/pkg/helper.py'));assert.ok(!l.some(x=>byKey.get(x.key)?.path==='src/pkg/other.py'))});
 check('Python self candidate resolves same class',()=>assert.ok(get('src/pkg/use.py','Worker.start').links.some(x=>byKey.get(x.key)?.qualified==='Worker.run')));
 check('Python parameter shadowing blocks imported name candidate',()=>assert.ok(!get('src/pkg/use.py','Worker.shadow').links.some(x=>byKey.get(x.key)?.path==='src/pkg/helper.py')));
 check('long Python function retained in index',()=>assert.equal(get('src/pkg/long.py','long_task').last,87));
 const make=(q,mode,b=3500,r=[])=>M.packet(files,entries,q,mode,b,enc,r);
 check('long function emitted as bounded windows not silently dropped',()=>{const p=make('long task item84','structural');assert.ok(p.excerpts.some(e=>e.symbol==='long_task'&&e.last===87));assert.ok(p.excerpts.every(e=>e.last-e.first<40))});
 check('actual proxy token budget all modes',()=>{for(const m of ['lexical','lexical40','structural','graph'])assert.ok(enc.encode(JSON.stringify(make('worker normalize task',m,2000))).length<=2000)});
 check('deterministic graph ranking',()=>assert.deepEqual(make('worker compute value','graph'),make('worker compute value','graph')));
 const f=files.find(f=>f.path==='src/api.ts'),required={path:f.path,first:1,last:3,sha256:f.sha256};
 check('exact required source range regardless of query',()=>{const p=make('unmatched','graph',3500,[required]);assert.equal(p.excerpts[0].reason,'required');assert.equal(p.excerpts[0].text,f.lines.slice(0,3).join('\n'))});
 check('stale required hash rejected',()=>assert.throws(()=>make('worker','graph',3500,[{...required,sha256:'0'.repeat(64)}]),/required hash/));
 check('overlapping required ranges rejected',()=>assert.throws(()=>make('worker','graph',3500,[required,required]),/overlapping/));
 check('metadata or mandatory overflow rejected',()=>assert.throws(()=>make('worker','graph',512,[required]),/token budget/));
 check('traversal rejected before read',()=>assert.throws(()=>M.read(root,[{...pins[0],path:'../api.ts'}]),/invalid/));
 check('device names rejected',()=>assert.throws(()=>M.read(root,[{...pins[0],path:'src/CON.ts'}]),/invalid/));
 check('case aliases rejected',()=>assert.throws(()=>M.read(root,[pins[0],{...pins[0],path:'SRC/API.ts'}]),/invalid/));
 check('changed bytes rejected',()=>{const p=path.join(root,pins[0].path),old=fs.readFileSync(p);try{const b=Buffer.from(old);b[0]=88;fs.writeFileSync(p,b);assert.throws(()=>M.read(root,[pins[0]]),/blob mismatch/)}finally{fs.writeFileSync(p,old)}});
 check('actual TypeScript syntax error rejected',()=>{const p=put('bad.ts','export function broken( {\n');assert.throws(()=>M.index(M.read(root,[p]),{ts}),/syntactic error/)});
 check('external module is not loaded by virtual compiler',()=>{const p=put('external.ts',"import {readFileSync} from 'node:fs';\nexport function f(){return readFileSync('never-executed');}\n");const e=M.index(M.read(root,[p]),{ts});assert.equal(e.length,1);assert.equal(e[0].links.length,0)});
 fs.writeFileSync(path.join(__dirname,'evidence/structural-tests.json'),JSON.stringify({passed,parser:ts.version,tokenizer:'o200k_base',sourceSha256:sha(fs.readFileSync(path.join(__dirname,'../app-builder/scripts/structural-index.cjs'))),pythonSha256:sha(fs.readFileSync(path.join(__dirname,'python-symbols.py')))},null,2)+'\n');console.log('CHECKS '+passed.length);
}finally{fs.rmSync(root,{recursive:true,force:true})}
