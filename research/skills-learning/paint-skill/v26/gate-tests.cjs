'use strict';
const A=require('node:assert/strict'),fs=require('fs'),{createPlanner}=require('../v25/coherent-planner.cjs'),{createGates}=require('./separate-gates.cjs');
const w=24,h=24,n=w*h,labels=new Uint8Array(n).fill(1);labels[0]=0;const ref=Buffer.alloc(n*3,100),p=createPlanner({width:w,height:h,reference:ref,labels,palette:[[80,80,80],[100,100,100]]}),g=createGates({width:w,height:h,reference:ref,labels,planner:p}),s={label:1,points:[[8,8],[12,8]]};
let a=Buffer.alloc(n*3,80),b=Buffer.from(a);for(let y=8;y<12;y++)for(let x=8;x<12;x++)b.fill(100,(y*w+x)*3,(y*w+x)*3+3);let edge=g.evaluate(a,b,g.measure(a),s);A(edge.checks.rgb&&!edge.checks.edgeStep&&!edge.accepted);
a=Buffer.from(ref);b=Buffer.from(a);for(let y=3;y<=15;y+=3)for(let x=3;x<=15;x+=3)b.fill(140,(y*w+x)*3,(y*w+x)*3+3);let islands=g.evaluate(a,b,g.measure(a),s);A(!islands.checks.islandStep&&!islands.checks.islandTotal&&!islands.accepted);
b=Buffer.from(a);b[0]=150;let mask=g.evaluate(a,b,g.measure(a),s);A(!mask.checks.mask&&!mask.accepted);
fs.writeFileSync('gate-tests.json',JSON.stringify({status:'PASS',edge,islands,mask},null,2));console.log('gate-tests PASS');
