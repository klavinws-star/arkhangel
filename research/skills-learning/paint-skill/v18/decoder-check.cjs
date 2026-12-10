'use strict';
// Reference scalar dot product uses the published Magenta LSTM gate equations.
// Compare to independent row accumulation of v17; no upstream runtime or RNG parity claimed.
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),crypto=require('crypto'),path=require('path');
const file=path.resolve(__dirname,'../../external-art-research/sketch-rnn-hand.gen.json');
const mem=()=>Math.round(os.freemem()/1048576);
A(mem()>=1250,'RAM start');
const raw=fs.readFileSync(file),sha=crypto.createHash('sha256').update(raw).digest('hex');
A.equal(sha,'542a2a9a016ace6ed84ef6e4596ac1765a50b4458ddf0cbd3afd90762ed1209c');
const [info,dims,encoded]=JSON.parse(raw);A.deepEqual(dims,[[512,123],[123],[5,2048],[512,2048],[2048]]);
const w=encoded.map((x,i)=>{const b=Buffer.from(x,'base64'),n=dims[i].reduce((a,b)=>a*b,1);A.equal(b.length,n*2);return Float32Array.from({length:n},(_,j)=>b.readInt16LE(2*j)*10/32767)});
const sig=x=>1/(1+Math.exp(-x));let hc=()=>[new Float64Array(512),new Float64Array(512)];
function row(out,x,mat,m){for(let i=0;i<x.length;i++)for(let j=0;j<m;j++)out[j]+=x[i]*mat[i*m+j]}
function reference(x,h,c){let z=new Float64Array(2048),out=new Float64Array(123),nh=new Float64Array(512),nc=new Float64Array(512);
for(let j=0;j<2048;j++){let v=0;for(let i=0;i<5;i++)v+=x[i]*w[2][i*2048+j];for(let i=0;i<512;i++)v+=h[i]*w[3][i*2048+j];z[j]=v+w[4][j]}
for(let j=0;j<512;j++){nc[j]=c[j]*sig(z[j+1024]+1)+sig(z[j])*Math.tanh(z[j+512]);nh[j]=sig(z[j+1536])*Math.tanh(nc[j])}
for(let j=0;j<123;j++){let v=0;for(let i=0;i<512;i++)v+=nh[i]*w[0][i*123+j];out[j]=v+w[1][j]}return [nh,nc,out]}
function optimized(x,h,c){let z=Float64Array.from(w[4]);row(z,x,w[2],2048);row(z,h,w[3],2048);let nc=new Float64Array(512),nh=new Float64Array(512);
for(let i=0;i<512;i++){nc[i]=c[i]*sig(z[1024+i]+1)+Math.tanh(z[512+i])*sig(z[i]);nh[i]=Math.tanh(nc[i])*sig(z[1536+i])}
let out=Float64Array.from(w[1]);row(out,nh,w[0],123);return [nh,nc,out]}
let s=hc(),t=hc(),report={status:'FAIL',sha256:sha,source:'Magenta sketch_rnn.js LSTMCell.forward / get_pdf equations; independent scalar reference, NOT upstream runtime',memory:[mem()],steps:[]};
for(let i=0;i<12;i++){A(mem()>=500);let x=i===0?[0,0,0,0,0]:[Math.sin(i)*.45,Math.cos(i)*.4,i%4?1:0,i%4?0:1,0];s=reference(x,s[0],s[1]);t=optimized(x,t[0],t[1]);let dif=s.map((v,k)=>v.reduce((m,z,j)=>Math.max(m,Math.abs(z-t[k][j])),0));A(dif.every(v=>Number.isFinite(v)&&v<1e-10));report.steps.push({i,maxH:dif[0],maxC:dif[1],maxLogits:dif[2]})}
report.status='PASS';report.memory.push(mem());fs.writeFileSync('decoder-check.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
