import {compare,compareContext} from '../design-intelligence/references/visual-diff.mjs';
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),checks=[];
function test(name,fn){try{fn();checks.push({name,pass:true});console.log('PASS '+name)}catch(e){checks.push({name,pass:false,error:String(e)});console.log('FAIL '+name,e.message)}}
const image=(w=8,h=8,c=255)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(c)});
const a=image(),b=image();for(let y=2;y<4;y++)for(let x=2;x<4;x++){let k=(y*8+x)*4;b.data[k]=b.data[k+1]=b.data[k+2]=0}
const ctx={viewportWidth:8,viewportHeight:8,dpr:1,theme:'light',route:'fixture',state:'default',fontEnvironment:'fixture'};
test('identical zero',()=>assert.equal(compare(a,a).count,0));
test('exact four changed pixels',()=>assert.equal(compare(a,b,{threshold:0,includeAA:true}).count,4));
test('transparent RGB differences invisible',()=>{const a=image(2,2,0),b=image(2,2,0);b.data[0]=255;assert.equal(compare(a,b,{threshold:0,includeAA:true}).count,0)});
test('threshold monotonic',()=>{const x=image(8,8,244);for(let i=3;i<x.data.length;i+=4)x.data[i]=255;const v=[0,.1,.2,1].map(threshold=>compare(a,x,{threshold,includeAA:true}).count);assert.ok(v.every((x,i)=>!i||x<=v[i-1]));assert.equal(v.at(-1),0)});
test('mismatched dimensions rejected',()=>assert.throws(()=>compare(a,image(4,16)),/dimensions differ/));
test('oversize rejected',()=>assert.throws(()=>compare({width:4001,height:1000,data:new Uint8Array(0)},a),/oversized/));
test('bad length rejected',()=>assert.throws(()=>compare({...a,data:new Uint8Array(2)},b),/RGBA/));
test('bad thresholds rejected',()=>{for(const t of [-1,1.1,NaN,'0.1'])assert.throws(()=>compare(a,b,{threshold:t}),/options/)});
test('bad AA flag rejected',()=>assert.throws(()=>compare(a,b,{includeAA:'false'}),/options/));
test('mask alpha count equals reported pixels',()=>{const d=compare(a,b,{threshold:0,includeAA:true});assert.equal(d.mask.filter((v,i)=>i%4===3&&v===255).length,4);assert.equal(d.count,4)});
test('fresh mask identical clears',()=>assert.ok(compare(a,a).mask.every(x=>x===0)));
test('nonaligned RGBA byte offset',()=>{const data=new Uint8Array(a.data.length+1);data.set(a.data,1);assert.equal(compare({...a,data:data.subarray(1)},a).count,0)});
test('missing context exploratory',()=>assert.equal(compare(a,b).context.status,'exploratory_only'));
test('mismatched context blocked',()=>assert.equal(compareContext(ctx,{...ctx,theme:'dark'}).status,'blocked'));
test('matched context manual only',()=>{const d=compare(a,b,{contextA:ctx,contextB:ctx});assert.equal(d.context.status,'manual_review_required');assert.equal(d.automaticApproval,false)});
test('context actual dimensions inconsistent blocked',()=>assert.equal(compare(a,b,{contextA:{...ctx,dpr:2},contextB:{...ctx,dpr:2}}).context.status,'blocked'));
fs.writeFileSync(path.join(root,'evidence/diff-tests.json'),JSON.stringify({checks},null,2));console.log('RESULT '+checks.filter(x=>x.pass).length+'/'+checks.length);if(checks.some(x=>!x.pass))process.exitCode=1;
