import {gate,colorFromHex,contrast,resolveToken,fromGenerator} from '../design-intelligence/references/token-gate.mjs';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),checks=[];
function test(name,fn){try{fn();checks.push({name,pass:true});console.log('PASS '+name)}catch(e){checks.push({name,pass:false,error:String(e)});console.log('FAIL '+name,e.message)}}
const tok=x=>({$type:'color',$value:colorFromHex(x)}),alias=x=>({$type:'color',$value:'{'+x+'}'}),pair={foreground:'text',background:'paper',role:'text'},base={ink:tok('#000000'),paper:tok('#ffffff'),text:alias('ink')};
test('black white 21',()=>assert.equal(contrast([0,0,0],[1,1,1]),21));
test('alias chain exact',()=>assert.deepEqual(resolveToken({...base,other:alias('text')},'other'),[0,0,0]));
test('valid manual only',()=>assert.equal(gate(base,[pair]).status,'manual_review_required'));
test('text fails 4.5',()=>assert.equal(gate({...base,text:tok('#777777')},[pair]).status,'blocked'));
test('large same pair passes 3',()=>assert.equal(gate({...base,text:tok('#777777')},[{...pair,role:'large'}]).status,'manual_review_required'));
test('cycle rejected',()=>assert.equal(gate({...base,ink:alias('text')},[pair]).status,'blocked'));
test('missing alias rejected',()=>assert.equal(gate({...base,text:alias('missing')},[pair]).status,'blocked'));
test('unused invalid token blocked',()=>assert.equal(gate({...base,x:{$type:'dimension',$value:0}},[pair]).status,'blocked'));
test('alpha rejected',()=>assert.equal(gate({...base,text:{$type:'color',$value:{...colorFromHex('#000000'),alpha:.5}}},[pair]).status,'blocked'));
test('P3 unsupported',()=>assert.equal(gate({...base,text:{$type:'color',$value:{colorSpace:'display-p3',components:[0,0,0]}}},[pair]).status,'blocked'));
test('channels bounded',()=>assert.equal(gate({...base,text:{$type:'color',$value:{colorSpace:'srgb',components:[-1,0,0]}}},[pair]).status,'blocked'));
test('invalid role rejected',()=>assert.throws(()=>gate(base,[{...pair,role:'guess'}])));
test('missing generated role blocked',()=>assert.equal(fromGenerator({foreground:'#000000',background:'#ffffff'}).status,'blocked'));
test('no automatic approval',()=>assert.equal(gate(base,[pair]).automaticApproval,false));
fs.writeFileSync(path.join(root,'evidence/token-tests.json'),JSON.stringify({checks},null,2));console.log('RESULT '+checks.filter(x=>x.pass).length+'/'+checks.length);if(checks.some(x=>!x.pass))process.exitCode=1;