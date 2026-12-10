'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=680,H=280,mem=()=>Math.round(os.freemem()/1048576),pt=([x,y])=>[x/W,y/H],cubic=(a,b,c,d,n=22)=>Array.from({length:n+1},(_,i)=>{let t=i/n,s=1-t;return a.map((v,k)=>s**3*v+3*s*s*t*b[k]+3*s*t*t*c[k]+t**3*d[k])});
(async()=>{let b,c,r={status:'FAIL',groups:0,corrections:0,memory:[mem()]};try{A(mem()>=1250);let plans=JSON.parse(fs.readFileSync('upstream-trajectories.json','utf8')),p=plans[2].paths[0];A.equal(p.length,84);
let merged=[...p.slice(0,22),...cubic(p[21],[-.5,-18.5],[13.2,-19.2],p[72]).slice(1),...p.slice(73)];
const angle=-Math.PI/15,co=Math.cos(angle),si=Math.sin(angle);
let map=([x,y])=>{let xx=(x-3.1)*7.0,yy=y*5.8;return [588+xx*co-yy*si,210+xx*si+yy*co]};
r.source={seed:1903,temperature:.35,originalPoints:p.length,retainedPoints:34,replacedIndices:[22,71],mergedPoints:merged.length,controlPoints:[[-.5,-18.5],[13.2,-19.2]],scale:[7,5.8],rotationDegrees:-12};
b=await launch();const q=await fresh(b,{viewport:{width:950,height:540}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+90000;
const gate=()=>{A(mem()>=500);A(Date.now()<deadline)};
const L=async(col,ps,opt=0)=>{gate();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(col);await a.stroke(ps.map(pt));r.groups++};
const P=async(col,ps)=>{gate();await a.shape('polygon',ps.map(pt),col);r.groups++};
const F=async(col,x,y)=>{gate();await a.tool('fill');await a.color(col);await q.p.mouse.click(...a.point(await a.box(),pt([x,y])));r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
await F([228,231,228],8,8);
const dark=[54,61,72],red=[145,68,61],light=[182,99,81],shade=[105,48,49];
for(let k=0;k<3;k++){let s=plans[k],z=s.bounds,scale=Math.min(133/(z[2]-z[0]),166/(z[3]-z[1]));for(const stroke of s.paths){gate();await a.paintStroke(stroke.map(([x,y])=>pt([80+160*k+(x-(z[0]+z[2])/2)*scale,135+(y-(z[1]+z[3])/2)*scale])),dark,'pen');r.groups++}}
await L([186,192,190],[[482,20],[482,260]],2);
let m=merged.map(map),close=[...m,m[0]];
await L(dark,close,2);let center=map([6,-6]);await F(red,...center);A.deepEqual((await a.pixel(pt(center))).slice(0,3),red);A.deepEqual((await a.pixel(pt([494,20]))).slice(0,3),[228,231,228]);
await P(shade,[[.2,-1.2],[6.3,.5],[6.4,6.2],[.1,5.2]].map(map));
await L([173,89,73],[[.4,.4],[5.8,1.9]].map(map),0);
await L(light,[[.4,-5.1],[1.6,-7.2],[2.6,-9.6]].map(map),0);
await L(light,[[3.6,-11.8],[5.2,-12.6],[7.2,-12.1]].map(map),0);
await snap('hand-before.png');r.baseMs=Date.now()-t;console.log('READY '+JSON.stringify(r));let wait=Date.now();while(!fs.existsSync('hand-review.json')&&Date.now()-wait<75000){A(mem()>=500);await q.p.waitForTimeout(300)}r.waitMs=Date.now()-wait;deadline=Date.now()+45000;
if(fs.existsSync('hand-review.json')){let v=JSON.parse(fs.readFileSync('hand-review.json'));r.review=v.note;for(const o of v.operations){if(o.type==='polygon')await P(o.color,o.points);else await L(o.color,o.points,o.opt??0);r.corrections++}}
await snap('hand-after.png');fs.writeFileSync('hand-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'hand-transfer-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'hand-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('hand-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
