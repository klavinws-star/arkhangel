'use strict';
const A=require('node:assert/strict');
const lum=(a,i)=>.299*a[i*3]+.587*a[i*3+1]+.114*a[i*3+2];
function createGates({width:w,height:h,reference:ref,labels,planner,excessStep=.035,excessTotal=.12,islandStep=12,islandTotal=24}){
 const n=w*h; A(ref.length===3*n&&labels.length===n);
 const ns=i=>[i%w?i-1:-1,i%w<w-1?i+1:-1,i>=w?i-w:-1,i<n-w?i+w:-1];
 function islands(cur){let seen=new Uint8Array(n),sign=new Int8Array(n),count=0,pixels=0;for(let i=0;i<n;i++)if(labels[i]){let d=lum(cur,i)-lum(ref,i);sign[i]=d>18?1:d< -18?-1:0}
 for(let i=0;i<n;i++){if(seen[i]||!sign[i])continue;let q=[i];seen[i]=1;for(let j=0;j<q.length;j++)for(let k of ns(q[j]))if(k>=0&&!seen[k]&&labels[k]===labels[i]&&sign[k]===sign[i]){seen[k]=1;q.push(k)}if(q.length<=24){count++;pixels+=q.length}}
 return {count,pixels}}
 function region(cur,label){let sum=0,abs=0,c=0;for(let i=0;i<n;i++)if(labels[i]===label){let d=lum(cur,i)-lum(ref,i);sum+=d;abs+=Math.abs(d);c++}return {mean:sum/Math.max(1,c),abs:abs/Math.max(1,c)}}
 function alignment(s){let sum=0,num=0;for(let i=1;i<s.points.length;i++){let [x,y]=s.points[i-1],[u,v]=s.points[i],j=Math.round(y)*w+Math.round(x),dx=u-x,dy=v-y,len=Math.hypot(dx,dy);if(len&&planner.field.C[j]>.25){sum+=Math.abs(dx*planner.field.X[j]+dy*planner.field.Y[j]);num+=len}}return num?sum/num:null}
 function measure(cur){return {...planner.metrics(cur),islands:islands(cur)}}
 function evaluate(before,after,base,s){let a=measure(before),b=measure(after),delta=planner.changes(before,after,s.label),dir=alignment(s),r0=region(before,s.label),r1=region(after,s.label);let checks={changed:delta.changed>0,mask:delta.outside===0,rgb:b.rgb<a.rgb,edgeStep:b.excess<=a.excess+excessStep,edgeTotal:b.excess<=base.excess+excessTotal,islandStep:b.islands.pixels<=a.islands.pixels+islandStep,islandTotal:b.islands.pixels<=base.islands.pixels+islandTotal,direction:dir===null||dir>=.65,lighting:Math.abs(r1.mean)<=Math.abs(r0.mean)+.75};return {before:a,attempt:b,delta,direction:dir,regionBefore:r0,regionAfter:r1,checks,accepted:Object.values(checks).every(Boolean)}}
 return {measure,evaluate,islands}
}
module.exports={createGates};
