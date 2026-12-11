'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),crypto=require('crypto');
const {ReliablePaint:Paint}=require('../v24/reliable-paint.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=620,H=280,R=86,CY=133,CX=[155,465],pt=([x,y])=>[x/W,y/H],gray=v=>[v,v,v],mem=()=>os.freemem()/1048576;
let browser,q,a,groups=0;const report={status:'FAIL',groups:0,spray:[],artQualified:false,mode:'headless JSPaint UI gestures',nativeMSPaint:false,imageGen:false,canvasWriteAPI:false};
const log=stage=>fs.writeFileSync('status.json',JSON.stringify({stage,groups}));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const norm=Math.hypot(.55,.58,.60),L=[-.55/norm,-.58/norm,.60/norm];
function light(x,y){let u=x/R,v=y/R,z=Math.sqrt(Math.max(0,1-u*u-v*v));return u*L[0]+v*L[1]+z*L[2]}
function cap(k,t){let rows=[];for(let y=-R;y<=R;y+=6){let hits=[];for(let x=-R;x<=R;x++)if(x*x+y*y<=R*R&&light(x,y)>=t)hits.push(x);if(hits.length)rows.push([y,hits[0],hits.at(-1)])}let ps=[...rows.map(([y,x])=>[CX[k]+x,CY+y]),...rows.slice().reverse().map(([y,_,x])=>[CX[k]+x,CY+y])];ps=ps.filter((p,i)=>!i||Math.hypot(p[0]-ps[i-1][0],p[1]-ps[i-1][1])>=2);if(ps.length>3&&Math.hypot(ps[0][0]-ps.at(-1)[0],ps[0][1]-ps.at(-1)[1])<2)ps.pop();A(ps.length>=3&&ps.length<=64);return ps}
async function snap(name){await q.p.mouse.move(8,8);fs.writeFileSync(name+'.png',Buffer.from((await a.c.evaluate(c=>c.toDataURL('image/png'))).split(',')[1],'base64'));log(name)}
async function pixels(){return Buffer.from(await a.c.evaluate(e=>{let b=e.getContext('2d').getImageData(0,0,e.width,e.height).data,s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s)}),'base64')}
function stats(buf,k){let err=0,n=0,large=0,adj=0,meanDiff=0;for(let y=-R+5;y<R-5;y++)for(let x=-R+5;x<R-5;x++){if(x*x+y*y>(R-5)**2)continue;let i=((CY+y)*W+CX[k]+x)*4;let v=buf[i],target=64+174*Math.max(0,light(x,y));err+=Math.abs(v-target);n++;if((x+1)**2+y*y<=(R-5)**2){let d=Math.abs(v-buf[i+4]);large+=d>=18;meanDiff+=d;adj++}}return {pixels:n,mae:err/n,adjacentPairs:adj,largeJumpFraction:large/adj,meanNeighborDifference:meanDiff/adj}}
async function gate(n){for(let i=0;i<120;i++){if(fs.existsSync(n+'-review.json')){let j=JSON.parse(fs.readFileSync(n+'-review.json','utf8'));A(j.reviewed&&j.sha256===sha(n+'.png'));return j}await new Promise(r=>setTimeout(r,1000))}throw Error('review gate timeout '+n)}
async function main(){A(mem()>=1250);browser=await launch();q=await fresh(browser,{viewport:{width:950,height:560}});a=new Paint(q.p);await resize(a,W,H);const P=async(c,ps)=>{A(mem()>500);await a.shape('polygon',ps.map(pt),c);groups++};const E=async(c,x,y,u,v)=>{await a.shape('ellipse',[[x,y],[u,v]].map(pt),c);groups++};
await a.tool('fill');await a.color([144,144,144]);await q.p.mouse.click(...a.point(await a.box(),pt([10,10])));groups++;
await P(gray(119),[[4,190],[616,190],[616,276],[4,276]]);
for(let k=0;k<2;k++){let x=CX[k];await E(gray(98),x-52,199,x+120,239);await E(gray(80),x-35,207,x+70,230);await E(gray(64),x-R,CY-R,x+R,CY+R);for(const t of [.20,.48,.76])await P(gray(Math.round(64+174*(t+.12))),cap(k,t))}
await snap('01-common');
let initial=await pixels();report.common=[stats(initial,0),stats(initial,1)];let equal=0,n=0;for(let y=-R+5;y<=R-5;y++)for(let x=-R+5;x<=R-5;x++){if(x*x+y*y>(R-5)**2)continue;let i=((CY+y)*W+CX[0]+x)*4,j=((CY+y)*W+CX[1]+x)*4;n++;if(initial.subarray(i,i+4).equals(initial.subarray(j,j+4)))equal++}report.equalInitialInterior={equal,n};A((n-equal)/n<=.003,'control interior mismatch exceeds 0.3 percent');report.comparison='within each sphere before-after, initial pair is near-identical, not exact';
await gate('01-common');
// Rebuild only the treatment sphere, keeping same light and silhouette. Nine intervals rather than three.
let k=1,x=CX[k];await E(gray(64),x-R,CY-R,x+R,CY+R);
for(const t of [.10,.20,.30,.40,.50,.60,.70,.80,.90])await P(gray(Math.round(64+174*(t+.05))),cap(k,t));
await snap('02-gradated');let middle=await pixels();report.gradated=[stats(middle,0),stats(middle,1)];let review=await gate('02-gradated');
// True Airbrush UI, opaque dots, not alpha blending. Use small and medium radii, reject any centre close to silhouette.
const before=await pixels();async function spray(col,ps,opt,delay){let line=[];for(let i=1;i<ps.length;i++){let p=ps[i-1],z=ps[i],n=Math.max(1,Math.ceil(Math.hypot(z[0]-p[0],z[1]-p[1])/3));for(let j=0;j<n;j++)line.push([p[0]+(z[0]-p[0])*j/n,p[1]+(z[1]-p[1])*j/n])}line.push(ps.at(-1));let rad=opt===1?10:7;A(line.every(([x,y])=>Math.hypot(x-CX[1],y-CY)<=R-rad-3),'unsafe spray centre');await q.p.locator('.tool[title="Airbrush"]').click();let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),3);await o.nth(opt).click();await a.color(gray(col));let box=await a.box();await q.p.mouse.move(...a.point(box,pt(line[0])));await q.p.mouse.down();try{for(let p of line){await q.p.mouse.move(...a.point(box,pt(p)));await q.p.waitForTimeout(delay)}}finally{await q.p.mouse.up()}await a.guard();groups++;report.spray.push({col,centres:line.length,opt,delay})}
// Draw only the selected contour segments supplied in the actual stage review, following the form.
A(Array.isArray(review.sprays)&&review.sprays.length<=12);for(let z of review.sprays)await spray(z.col,z.points,z.opt,z.delay);
await snap('03-finish');let after=await pixels(),changed=0,outside=0,controlChanged=0;for(let i=0;i<W*H;i++){let p=i*4;if(!before.subarray(p,p+4).equals(after.subarray(p,p+4))){changed++;let x=i%W,y=Math.floor(i/W);if(Math.hypot(x-CX[1],y-CY)>R)outside++;if(x<W/2)controlChanged++}}report.sprayChange={changed,outside,controlChanged};report.final=[stats(after,0),stats(after,1)];report.result=await savePNG(a,'light-study.png');report.groups=groups;report.status='PASS';fs.writeFileSync('result.json',JSON.stringify(report,null,2));log('done');
}
main().catch(e=>{report.error=String(e.stack||e);report.groups=groups;fs.writeFileSync('result.json',JSON.stringify(report,null,2));log('error');process.exitCode=1}).finally(async()=>{if(q)await q.c.close().catch(()=>{});if(browser)await browser.close().catch(()=>{})});