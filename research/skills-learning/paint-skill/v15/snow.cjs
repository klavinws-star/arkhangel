'use strict';
const A=require('node:assert/strict'),fs=require('fs'),os=require('os'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=440,H=240,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()],samples:[]};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:830,height:580}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now(),bg=[69,91,117],shadow=[138,166,190],lit=[194,212,222],warm=[202,211,213];
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()-t<90000,'deadline')};
const E=async(k,x,y,X,Y)=>{gate();await a.shape('ellipse',[[x,y],[X,Y]].map(pt),k);r.groups++};
const data=async()=>Uint8Array.from(await a.c.evaluate(e=>Array.from(e.getContext('2d').getImageData(0,0,e.width,e.height).data)));
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
await a.tool('fill');await a.color(bg);await q.p.mouse.click(...a.point(await a.box(),pt([20,20])));
// Same translated snow forms; hard transition baseline on both.
for(const dx of [0,220]){await E(shadow,23+dx,58,197+dx,184);await E(lit,29+dx,60,178+dx,155);await E(warm,44+dx,72,126+dx,112)}
await snap('snow-comparison-before.png');const before=await data();
const mask=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=220;x<W;x++){let k=(y*W+x)*4;mask[y*W+x]=before[k]!==bg[0]||before[k+1]!==bg[1]||before[k+2]!==bg[2]?1:0}
// Conservative 14-pixel disk around each centre, based on previously measured max radius 11 + 3px margin.
const safe=(x,y)=>{x=Math.round(x);y=Math.round(y);for(let j=-14;j<=14;j++)for(let i=-14;i<=14;i++){if(i*i+j*j>196)continue;if(x+i<0||x+i>=W||y+j<0||y+j>=H||!mask[(y+j)*W+x+i])return false}return true};
const spray=async(color,ps)=>{gate();let line=[];for(let i=1;i<ps.length;i++){let p=ps[i-1],z=ps[i],n=Math.ceil(Math.hypot(z[0]-p[0],z[1]-p[1]));for(let j=0;j<n;j++)line.push([p[0]+(z[0]-p[0])*j/n,p[1]+(z[1]-p[1])*j/n])}line.push(ps.at(-1));A(line.every(p=>safe(...p)),'unsafe stroke');await q.p.locator('.tool[title="Airbrush"]').click();const opts=q.p.locator('.chooser-option:visible');A.equal(await opts.count(),3);await opts.nth(2).click();await a.color(color);let box=await a.box();await q.p.mouse.move(...a.point(box,pt(line[0])));await q.p.mouse.down();try{for(let i=0;i<line.length;i+=3){await q.p.mouse.move(...a.point(box,pt(line[i])));await q.p.waitForTimeout(22)}await q.p.mouse.move(...a.point(box,pt(line.at(-1))))}finally{await q.p.mouse.up()}r.groups++;r.samples.push({color,checkedCentres:line.length,margin:14});await a.guard()};
A.equal(safe(244,120),false,'edge refusal sanity');
await spray([164,187,204],[[263,132],[276,143],[299,151],[329,151],[351,144],[370,132]]);
await spray([180,199,213],[[260,124],[277,137],[300,145],[326,145],[349,138],[366,125]]);
await spray([189,206,217],[[270,116],[288,128],[310,136],[333,134],[351,126]]);
await spray([197,211,218],[[272,91],[292,105],[315,108],[335,100]]);
const after=await data();let changed=0,escaped=0;for(let i=0;i<W*H;i++){let k=i*4;if([0,1,2,3].some(j=>before[k+j]!==after[k+j])){changed++;if(!mask[i])escaped++}}
r.changed=changed;r.outside=escaped;A(changed>0&&escaped===0,'boundary check');
await snap('snow-comparison-after.png');fs.writeFileSync('snow-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'snow-comparison-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'snow-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('snow-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();