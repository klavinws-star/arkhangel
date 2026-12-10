import {structuralSimilarity as compare} from '../design-intelligence/references/structural-similarity.mjs';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
const r=path.dirname(fileURLToPath(import.meta.url)),checks=[],results=[],require=createRequire(import.meta.url),{PNG}=require('D:/ArkhangelDevelopment/release-qa/node_modules/playwright-core/lib/utilsBundle.js');
const img=(fn,w=48,h=48)=>({width:w,height:h,data:Uint8Array.from({length:w*h*4},(_,i)=>i%4===3?255:fn(Math.floor(i/4)%w,Math.floor(i/4/w)))});
const base=img((x,y)=>(x>>2&1)^(y>>2&1)?220:30),local=img((x,y)=>x<8&&y<8?125:((x>>2&1)^(y>>2&1)?220:30)),inverted=img((x,y)=>(x>>2&1)^(y>>2&1)?30:220);
function test(name,fn){try{fn();checks.push({name,pass:true});console.log('PASS '+name)}catch(e){checks.push({name,pass:false,error:String(e)});console.log('FAIL '+name,e.message)}}
test('identity',()=>assert.ok(Math.abs(compare(base,base).score-1)<1e-10));
test('symmetry',()=>assert.ok(Math.abs(compare(base,local).score-compare(local,base).score)<1e-10));
test('local edit below one',()=>assert.ok(compare(base,local).score<1));
test('severe inverted checker below local',()=>assert.ok(compare(base,inverted).score<compare(base,local).score));
test('flat brightness change below one',()=>assert.ok(compare(img(()=>100),img(()=>150)).score<1));
test('invisible alpha RGB identical',()=>{const a=img(()=>0),b=img(()=>255);a.data.fill(0);for(let i=3;i<b.data.length;i+=4)b.data[i]=0;assert.ok(Math.abs(compare(a,b).score-1)<1e-10)});
test('dimensions differ rejected',()=>assert.throws(()=>compare(base,img(()=>0,49,48)),/dimensions differ/));
test('tiny rejected',()=>assert.throws(()=>compare(img(()=>0,10,10),img(()=>0,10,10))));
test('RGBA invalid rejected',()=>assert.throws(()=>compare({...base,data:new Uint8Array(4)},base)));
test('context incomplete exploratory',()=>assert.equal(compare(base,local).context.status,'exploratory_only'));
test('no automatic approval',()=>assert.equal(compare(base,base).automaticApproval,false));
function load(rel){const bytes=fs.readFileSync(path.join(r,'..',rel));return {image:PNG.sync.read(bytes),path:rel,sha256:createHash('sha256').update(bytes).digest('hex')}}
for(const [id,p,q] of [['atelier','cycle02/evidence/before-index-390.png','cycle02/evidence/after-index-390.png'],['control','cycle02/evidence/after-index-390.png','cycle02/evidence/final-index-390.png'],['fond','cycle03/evidence/before-390.png','cycle03/evidence/after-390.png']]){const a=load(p),b=load(q),v=compare(a.image,b.image);results.push({id,a:{path:a.path,sha256:a.sha256},b:{path:b.path,sha256:b.sha256},...v});console.log(id,v.score)}
test('historical control identity',()=>assert.ok(Math.abs(results[1].score-1)<1e-10));
fs.writeFileSync(path.join(r,'evidence/ssim.json'),JSON.stringify({checks,results},null,2));if(checks.some(x=>!x.pass))process.exitCode=1;console.log('RESULT '+checks.filter(x=>x.pass).length+'/'+checks.length);
