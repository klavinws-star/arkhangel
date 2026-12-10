'use strict';
const A=require('node:assert/strict'),fs=require('fs'),os=require('os'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=440,H=400,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
function smooth(ps,closed=false){for(let n=0;n<3;n++){const q=closed?[]:[ps[0]];for(let i=0;i<ps.length-(closed?0:1);i++){const a=ps[i],b=ps[(i+1)%ps.length];q.push(a.map((x,k)=>.75*x+.25*b[k]),a.map((x,k)=>.25*x+.75*b[k]))}if(!closed)q.push(ps.at(-1));ps=q}return closed?[...ps,ps[0]]:ps}
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()]};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:830,height:660}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();
const C={bg:[44,65,84],snow:[170,196,211],soft:[183,205,216],shadow:[118,151,177],contact:[77,110,139],dark:[25,47,63],deep:[35,67,92],blue:[49,106,144],mid:[77,150,179],light:[130,194,209],bright:[191,222,221],glass:[17,36,49],glasslight:[34,65,79],eye:[133,231,224],warm:[246,180,118],metal:[94,115,128],rim:[153,175,179],red:[220,100,86]};
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()-t<160000,'deadline')};
const L=async(k,ps,opt=0,curve=true)=>{gate();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(C[k]||k);await a.stroke((curve&&ps.length>2?smooth(ps):ps).map(pt));r.groups++};
const E=async(k,x,y,X,Y)=>{gate();await a.shape('ellipse',[[x,y],[X,Y]].map(pt),C[k]||k);r.groups++};
const F=async(k,ps,inside,guard)=>{gate();await a.tool('brush');await q.p.locator('.chooser-option:visible').nth(0).click();await a.color(C[k]||k);await a.stroke(smooth(ps,true).map(pt));r.groups++;await a.tool('fill');await a.color(C[k]||k);await q.p.mouse.click(...a.point(await a.box(),pt(inside)));r.groups++;A.deepEqual((await a.pixel(pt(inside))).slice(0,3),C[k]||k);if(guard)A.deepEqual((await a.pixel(pt(guard[0]))).slice(0,3),guard[1],'protected background')};
const spray=async(k,ps,index=2,delay=32)=>{gate();await q.p.locator('.tool[title="Airbrush"]').click();const o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),3);await o.nth(index).click();await a.color(C[k]||k);const box=await a.box();const line=smooth(ps);await q.p.mouse.move(...a.point(box,pt(line[0])));await q.p.mouse.down();try{for(const p of line){await q.p.mouse.move(...a.point(box,pt(p)));await q.p.waitForTimeout(delay)}}finally{await q.p.mouse.up()}r.groups++;await a.guard()};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),pt([20,20])));
// Snow: curved bank, contact shadow and restrained close-colour spray, BEFORE robot.
await F('snow',[[4,285],[52,269],[115,281],[180,267],[265,282],[350,269],[436,285],[436,396],[4,396]],[200,350],[[20,20],C.bg]);
await E('shadow',105,330,361,376);
await spray('soft',[[94,313],[145,307],[201,305],[256,311],[302,309],[350,305]],2,25);
await spray([150,177,197],[[122,345],[159,339],[219,338],[280,341],[328,352]],2,24);
await E('contact',142,344,316,362);await snap('snow-stage.png');
// Far limb silhouettes first; joint spheres then arm plates. Asymmetric pose waving.
await E('dark',285,186,337,237);
await F('deep',[[309,212],[336,207],[352,234],[346,257],[325,260],[305,238]],[332,235],[[20,20],C.bg]);
await E('metal',321,241,357,275);
await F('blue',[[333,257],[355,254],[368,275],[360,291],[344,292],[330,277]],[350,273],[[20,20],C.bg]);
await E('dark',341,282,369,304);
// Left shoulder, elbow and raised forearm.
await E('dark',101,185,158,238);
await F('blue',[[105,210],[126,214],[141,235],[124,251],[105,248],[91,231]],[116,231],[[20,20],C.bg]);
await E('metal',76,216,112,251);
await F('mid',[[77,229],[63,209],[48,183],[52,169],[74,169],[94,211],[97,226]],[73,202],[[20,20],C.bg]);
await F('deep',[[48,181],[31,172],[27,155],[32,143],[39,147],[45,157],[45,137],[53,132],[60,139],[65,153],[73,144],[80,150],[75,166],[66,182]],[53,161],[[20,20],C.bg]);
// legs: independent hip/knee/ankle silhouettes and separate contact.
await E('dark',151,267,208,318);await E('dark',234,266,290,318);
await F('blue',[[154,295],[198,294],[202,330],[193,345],[152,344],[145,325]],[177,319],[[20,20],C.bg]);
await F('deep',[[239,294],[282,290],[290,331],[279,344],[237,345],[231,328]],[262,320],[[20,20],C.bg]);
await F('dark',[[148,332],[181,330],[199,341],[202,356],[143,359],[133,351]],[169,347],[[20,20],C.bg]);
await F('dark',[[236,332],[269,330],[289,342],[299,356],[233,359],[225,349]],[260,347],[[20,20],C.bg]);
await L('mid',[[145,344],[163,340],[186,344]],0);await L('blue',[[238,344],[256,340],[279,344]],0);
// Main solid chest and shell, rounded mass rather than skeletal gaps.
await F('deep',[[144,174],[181,165],[248,165],[295,184],[309,213],[297,264],[270,291],[173,291],[143,269],[130,224]],[218,231],[[20,20],C.bg]);
await F('mid',[[151,185],[190,179],[247,180],[277,193],[290,218],[280,255],[257,277],[178,277],[154,254],[144,215]],[216,227],[[20,20],C.bg]);
await F('blue',[[264,191],[283,206],[288,227],[278,254],[255,277],[232,277],[253,255],[263,230]],[271,231],[[20,20],C.bg]);
await E('deep',190,209,249,268);
await E('glass',196,215,243,262);
await F('red',[[219,251],[202,235],[204,225],[212,222],[219,230],[228,222],[236,225],[238,235]],[219,237],[[20,20],C.bg]);
// Solid head shell, visible rear plane and opaque screen.
await E('dark',186,150,251,190);
await F('deep',[[116,56],[157,31],[251,30],[301,46],[324,79],[324,126],[304,155],[274,171],[150,171],[119,151],[103,118],[103,80]],[215,96],[[20,20],C.bg]);
await F('mid',[[112,59],[146,39],[233,39],[281,50],[304,74],[305,124],[285,148],[255,158],[148,157],[121,142],[111,111]],[206,98],[[20,20],C.bg]);
await F('glass',[[134,72],[154,59],[233,59],[268,69],[284,88],[283,119],[269,136],[245,142],[154,142],[135,130],[126,110],[126,88]],[201,100],[[20,20],C.bg]);
await E('eye',151,87,177,116);await E('eye',232,87,258,116);
await L('eye',[[181,121],[193,129],[209,130],[222,121]],0);
await E('blue',298,75,325,125);await E('rim',303,82,320,117);await E('deep',307,89,317,110);
await L('bright',[[126,60],[145,47],[176,44],[200,44]],0);
await L('light',[[153,194],[168,186],[189,185]],0);await L('rim',[[52,176],[59,191],[72,211]],0);
await L('warm',[[123,69],[120,90],[121,106]],2);
await snap('robot-before.png');r.memory.push(mem());console.log('READY');
const until=Date.now()+45000;while(!fs.existsSync('review.json')&&Date.now()<until){if(mem()<500)throw Error('RAM review');await q.p.waitForTimeout(200)}
if(fs.existsSync('review.json')){const v=JSON.parse(fs.readFileSync('review.json','utf8'));r.review=v.note;for(const o of v.operations){if(o.type==='ellipse')await E(o.color,...o.box);else if(o.type==='spray')await spray(o.color,o.points,o.opt??1,o.delay??24);else await L(o.color,o.points,o.opt??0,o.curve??true)}r.corrections=v.operations.length}
await snap('robot-after.png');fs.writeFileSync('intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'robot-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();