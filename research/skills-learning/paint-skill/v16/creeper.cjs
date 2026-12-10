'use strict';
const A=require('node:assert/strict'),fs=require('fs'),os=require('os'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=400,H=420,mem=()=>Math.round(os.freemem()/1048576),pt=([x,y])=>[x/W,y/H];
// Original drawing from dimensions observed in Mojang bedrock-samples creeper.geo.json:
// 8x8x8 head, 8x12x4 body, four 4x6x4 feet. No texture data used.
const pr=([x,y,z])=>[196+13*x+8*z,350-11*y+3*x-4*z];
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()]};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:830,height:660}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();
const C={bg:[58,78,88],snow:[170,190,195],shadow:[116,144,157],contact:[81,111,125],front:[88,143,67],side:[49,93,51],top:[139,182,98],dark:[27,52,36],mid:[67,116,53],pale:[158,184,119],light:[115,164,77],sideLight:[73,118,64],sideDark:[38,76,45],topDark:[105,154,75],black:[24,38,31],toe:[37,65,41]};
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()-t<110000,'deadline')};
const P=async(k,ps)=>{gate();await a.shape('polygon',ps.map(pt),C[k]||k);r.groups++};
const L=async(k,ps)=>{gate();await a.paintStroke(ps.map(pt),C[k]||k,'pen');r.groups++};
const E=async(k,x,y,X,Y)=>{gate();await a.shape('ellipse',[[x,y],[X,Y]].map(pt),C[k]||k);r.groups++};
const face=async(k,x,y,X,Y,z)=>P(k,[[x,Y,z],[X,Y,z],[X,y,z],[x,y,z]].map(pr));
const side=async(k,x,y,Y,z,Z)=>P(k,[[x,Y,z],[x,Y,Z],[x,y,Z],[x,y,z]].map(pr));
const top=async(k,x,X,y,z,Z)=>P(k,[[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]].map(pr));
const box=async(x,y,z,w,h,d)=>{await top('top',x,x+w,y+h,z,z+d);await side('side',x+w,y,y+h,z,z+d);await face('front',x,y,x+w,y+h,z)};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),pt([20,20])));
await P('snow',[[4,303],[99,288],[202,305],[303,283],[396,294],[396,416],[4,416]]);
await E('shadow',87,317,320,383);await E('contact',127,333,290,365);
// Rear feet, central body, near feet, head. All six cuboids included;
// pose keeps near feet adjacent as in game, seam intentionally differentiated.
await box(-4,0,2,4,6,4);await box(0,0,2,4,6,4);
await side('sideDark',4,0,2,2,6);await side('sideLight',4,3,5,4,6);
await box(-4,6,-2,8,12,4);
await face('mid',-4,9,-2,13,-2);await face('light',0,10,2,16,-2);await face('pale',2,14,4,16,-2);await face('mid',-2,15,0,18,-2);
await side('sideLight',4,11,15,-2,0);await side('sideDark',4,8,11,0,2);
await box(-4,0,-6,4,6,4);await box(0,0,-6,4,6,4);
await face('toe',-4,0,0,1.5,-6);await face('toe',0,0,4,1.5,-6);
await face('light',-4,3,-2,5,-6);await face('mid',2,2,4,4,-6);
await top('pale',-4,-2,6,-6,-4);await top('light',0,2,6,-4,-2);
await L('dark',[pr([0,0,-6]),pr([0,6,-6])]);
await box(-4,18,-4,8,8,8);
// Original mottled patches mapped to each plane. No imported game pixels.
await top('light',-4,-1,26,-4,-1);await top('pale',0,3,26,-1,1);await top('topDark',-1,2,26,2,4);await top('topDark',2,4,26,-4,-2);
await side('sideLight',4,23,26,-4,-2);await side('sideDark',4,20,23,-2,0);await side('sideLight',4,18,21,0,2);await side('sideDark',4,23,25,2,4);
await face('light',-4,24,-2,26,-4);await face('pale',1,24,3,26,-4);await face('mid',-4,18,-2,21,-4);await face('light',2,18,4,21,-4);
await face('black',-3,22,-1,24,-4);await face('black',1,22,3,24,-4);
await face('black',-1,20,1,22,-4);await face('black',-2,19,2,21,-4);
await face('black',-2,18,-1,19,-4);await face('black',1,18,2,19,-4);
await snap('creeper-before.png');console.log('READY');r.memory.push(mem());
const until=Date.now()+32000;while(!fs.existsSync('creeper-review.json')&&Date.now()<until){if(mem()<500)throw Error('RAM review');await q.p.waitForTimeout(200)}
if(fs.existsSync('creeper-review.json')){const v=JSON.parse(fs.readFileSync('creeper-review.json','utf8'));r.review=v.note;for(const o of v.operations){if(o.type==='line')await L(o.color,o.points);else if(o.type==='face')await face(o.color,...o.coords);else if(o.type==='side')await side(o.color,...o.coords);else if(o.type==='top')await top(o.color,...o.coords)}r.corrections=v.operations.length}
await snap('creeper-after.png');fs.writeFileSync('creeper-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'creeper-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'creeper-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('creeper-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();