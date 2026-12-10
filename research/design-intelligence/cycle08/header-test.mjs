import {dimensions} from './review/header.mjs';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const r=path.dirname(fileURLToPath(import.meta.url)),require=createRequire(import.meta.url),{jpegjs}=require('D:/ArkhangelDevelopment/release-qa/node_modules/playwright-core/lib/utilsBundle.js'),checks=[];
function test(name,fn){try{fn();checks.push({name,pass:true});console.log('PASS '+name)}catch(e){checks.push({name,pass:false,error:String(e)});console.log('FAIL '+name,e.message)}}
const png=fs.readFileSync(path.join(r,'../cycle02/evidence/after-index-390.png')),jpg=jpegjs.encode({width:8,height:4,data:Buffer.alloc(8*4*4,255)},80).data;
test('real historical PNG header',()=>assert.deepEqual(dimensions(png,'image/png'),{width:390,height:844}));
test('actual encoded JPEG header',()=>assert.deepEqual(dimensions(jpg,'image/jpeg'),{width:8,height:4}));
test('oversize PNG preflight',()=>{const p=Buffer.from(png);p.writeUInt32BE(50000,16);assert.throws(()=>dimensions(p,'image/png'),/oversized/)});
test('type mismatch',()=>assert.throws(()=>dimensions(jpg,'image/png')));
test('truncated JPEG',()=>assert.throws(()=>dimensions(jpg.subarray(0,20),'image/jpeg')));
test('truncated PNG',()=>assert.throws(()=>dimensions(png.subarray(0,30),'image/png')));
test('invalid file length',()=>assert.throws(()=>dimensions(Buffer.alloc(5),'image/png')));
test('unsupported type',()=>assert.throws(()=>dimensions(png,'image/svg+xml')));
fs.writeFileSync(path.join(r,'evidence/header-tests.json'),JSON.stringify({checks},null,2));if(checks.some(x=>!x.pass))process.exitCode=1;console.log('RESULT '+checks.filter(x=>x.pass).length+'/'+checks.length);
