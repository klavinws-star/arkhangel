'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),crypto=require('crypto'),path=require('path'),vm=require('node:vm');
const mem=()=>Math.round(os.freemem()/1048576),dir=path.resolve(__dirname,'../../external-art-research'),source=path.join(dir,'magenta-upstream-1146656');
let report={status:'FAIL',sourceCommit:'1146656d0ac54951ddf89486c264582c037f11e4',memory:[mem()],steps:[]};
try{
A(mem()>=1250,'RAM start');
const pinned={'sketch_rnn.js':'5136480e9628dd073a17b26019fc9f0854092974','numjs.js':'8d43bc8a0e4849b8febc2e2195f561465a4b9ec7'};
const code={};for(const [f,h] of Object.entries(pinned)){let b=fs.readFileSync(path.join(source,f));A.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),h);code[f]=b.toString('utf8')}
report.sourceBlobs=pinned;
const raw=fs.readFileSync(path.join(dir,'sketch-rnn-hand.gen.json'));report.weightSHA256=crypto.createHash('sha256').update(raw).digest('hex');A.equal(report.weightSHA256,'542a2a9a016ace6ed84ef6e4596ac1765a50b4458ddf0cbd3afd90762ed1209c');
const [info,dims,encoded]=JSON.parse(raw);A.deepEqual(dims,[[512,123],[123],[5,2048],[512,2048],[2048]]);
const w=encoded.map((x,i)=>{const b=Buffer.from(x,'base64'),n=dims[i].reduce((a,b)=>a*b,1);A.equal(b.length,n*2);return Float32Array.from({length:n},(_,j)=>b.readInt16LE(2*j)*10/32767)});
const ctx=vm.createContext({modelJSON:raw.toString('utf8')},{codeGeneration:{strings:false,wasm:false}});const run=(s,ms=20000)=>vm.runInContext(s,ctx,{timeout:ms});
run(`var window=globalThis,self=globalThis;var console={log:function(){},warn:function(){},error:function(){}};function atob(s){var chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',buf=0,bits=0,out=[];for(var i=0;i<s.length;i++){if(s[i]==='=')break;var j=chars.indexOf(s[i]);if(j<0)continue;buf=(buf<<6)|j;bits+=6;if(bits>=8){bits-=8;out.push(String.fromCharCode((buf>>bits)&255))}}return out.join('')}`);
run(code['numjs.js']);A(run('typeof nj !== "undefined"'));
run(code['sketch_rnn.js']);run('var model=new SketchRNN(JSON.parse(modelJSON));modelJSON=null;var st=model.zero_state();model.set_scale_factor(1);');
const sig=x=>1/(1+Math.exp(-x));let h=new Float64Array(512),c=new Float64Array(512);
function row(out,x,mat,m){for(let i=0;i<x.length;i++)for(let j=0;j<m;j++)out[j]+=x[i]*mat[i*m+j]}
function softmax(xs){let max=Math.max(...xs),p=xs.map(v=>Math.exp(v-max)),n=p.reduce((a,b)=>a+b,0);return p.map(v=>v/n)}
function pdf(out){let a=Array.from(out);return [softmax(a.slice(3,23)),a.slice(23,43),a.slice(43,63),a.slice(63,83).map(Math.exp),a.slice(83,103).map(Math.exp),a.slice(103,123).map(Math.tanh),softmax(a.slice(0,3))]}
const maxdiff=(a,b)=>{A.equal(a.length,b.length);return a.reduce((m,v,i)=>Math.max(m,Math.abs(v-b[i])),0)};
for(let i=0;i<12;i++){
A(mem()>=500,'RAM stop');let x=i===0?[0,0,0,0,0]:[Math.sin(i)*.45,Math.cos(i)*.4,i%4?1:0,i%4?0:1,0];
let z=Float64Array.from(w[4]);row(z,x,w[2],2048);row(z,h,w[3],2048);
let nc=new Float64Array(512),nh=new Float64Array(512);
for(let j=0;j<512;j++){nc[j]=c[j]*sig(z[1024+j]+1)+Math.tanh(z[512+j])*sig(z[j]);nh[j]=Math.tanh(nc[j])*sig(z[1536+j])}h=nh;c=nc;
let out=Float64Array.from(w[1]);row(out,h,w[0],123);
let reference=JSON.parse(run('st=model.update('+JSON.stringify(x)+',st);JSON.stringify({h:st[0].tolist(),c:st[1].tolist(),pdf:model.get_pdf(st).map(function(v){return v.tolist()})})'));
let p=pdf(out),d={step:i,maxH:maxdiff(h,reference.h),maxC:maxdiff(c,reference.c),maxPDF:p.map((v,k)=>maxdiff(v,reference.pdf[k]))};report.steps.push(d);
A(d.maxH<0.0001&&d.maxC<0.0001&&d.maxPDF.every(v=>Number.isFinite(v)&&v<0.001),'upstream numeric difference exceeds tolerance');
}
report.status='PASS';report.memory.push(mem());report.limitations='Fixed normalized inputs, scale_factor=1, no RNG/sample parity; compares h/c and probability-distribution outputs, not raw logits. Upstream code and weights remain local.';
}catch(e){report.error=e.message;report.stack=String(e.stack).split('\n').slice(0,4).join('\n');process.exitCode=1}finally{fs.writeFileSync('upstream-results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))}
