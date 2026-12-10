'use strict';
const A=require('node:assert/strict'),fs=require('fs'),{field,createPlanner}=require('./coherent-planner.cjs');
const w=24,h=24,n=w*h,labels=new Uint8Array(n).fill(1),make=fn=>Buffer.from(Array.from({length:n*3},(_,k)=>fn(Math.floor(k/3)%w,Math.floor(k/3/w))));
const i=12*w+12,report={};
for(const [name,fn,expected] of [['xGradient',(x,y)=>x*8,[0,1]],['yGradient',(x,y)=>y*8,[1,0]],['constant',()=>100,null]]){
 const f=field(make(fn),w,h,labels),v=[f.X[i],f.Y[i]],c=f.C[i];
 if(expected){A(Math.abs(v[0]*expected[0]+v[1]*expected[1])>.999);A(c>.99)}else A.equal(c,0);
 report[name]={vector:v,coherence:c};
}
let ref=make(()=>100),cur=Buffer.from(ref),p=createPlanner({width:w,height:h,reference:ref,labels,palette:[[100,100,100]]});
const base=p.metrics(cur);cur.fill(160,i*3,i*3+3);const island=p.metrics(cur);
A.equal(base.excess,0);A(island.excess>0&&island.objective>base.objective);
report.edgeTest={base,island};report.status='PASS';fs.writeFileSync('field-tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
