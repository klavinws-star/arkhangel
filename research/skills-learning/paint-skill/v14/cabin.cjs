'use strict';
const A=require('node:assert/strict'),fs=require('fs'),os=require('os'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=480,H=360,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
function sm(ps){for(let n=0;n<2;n++){const q=[ps[0]];for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i];q.push(a.map((x,k)=>.75*x+.25*b[k]),a.map((x,k)=>.25*x+.75*b[k]))}q.push(ps.at(-1));ps=q}return ps}
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()]};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:850,height:650}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();
const C={sky:[53,75,99],snow:[170,194,212],ice:[193,213,225],shade:[115,149,181],roof:[59,70,83],dark:[70,48,48],front:[132,79,53],side:[104,64,52],line:[87,55,47],trim:[168,108,66],glass:[244,187,94],bright:[255,221,151],warm:[205,183,164],ground:[151,174,194]};
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()-t<150000,'deadline')};
const P=async(k,ps)=>{gate();await a.shape('polygon',ps.map(pt),C[k]||k);r.groups++};
const L=async(k,ps,opt=0,curve=false)=>{gate();await a.tool('brush');const o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(C[k]||k);await a.stroke((curve?sm(ps):ps).map(pt));r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
await a.tool('fill');await a.color(C.sky);await q.p.mouse.click(...a.point(await a.box(),[.04,.04]));
await P('snow',[[3,246],[96,228],[176,243],[269,231],[370,220],[477,238],[477,357],[3,357]]);
await P('shade',[[99,287],[244,310],[401,268],[445,284],[365,305],[247,331],[101,309]]);
// Front gable and receding side, consistent vanishing direction.
await P('front',[[100,157],[180,82],[262,168],[262,301],[100,285]]);
await P('side',[[262,168],[405,129],[405,261],[262,301]]);
// Siding seams drawn before doors and windows; later trim masks them.
for(const [y,k] of [[168,'line'],[183,'trim'],[197,'line'],[212,'trim'],[227,'line'],[242,'trim'],[257,'line'],[272,'trim']])await L(k,[[103,y],[259,y+16]],2);
for(const [y,k] of [[177,'line'],[192,'trim'],[207,'line'],[222,'trim'],[237,'line'],[252,'trim'],[267,'line'],[282,'trim']])await L(k,[[265,y],[402,y-38]],2);
// Front and side glazing with thick frame and perspective-consistent divisions.
await P('dark',[[117,193],[163,197],[163,242],[117,238]]);
await P('glass',[[123,199],[157,202],[157,235],[123,232]]);
await L('dark',[[140,201],[140,233]],2);await L('dark',[[123,216],[157,219]],2);
await P('dark',[[187,211],[237,216],[237,298],[187,293]]);
await P('trim',[[193,218],[230,222],[230,294],[193,290]]);
await L('line',[[205,220],[205,291]],2);await L('line',[[218,221],[218,292]],2);
await P('dark',[[300,187],[360,170],[360,223],[300,240]]);
await P('glass',[[307,192],[353,179],[353,219],[307,232]]);
await L('dark',[[330,185],[330,225]],2);await L('dark',[[307,212],[353,199]],2);
await L('bright',[[309,196],[350,184]],2);
await L('trim',[[298,241],[362,223]],0);
await L('trim',[[116,239],[165,244]],0);
// Thick roof/fascia, snow drapes over eave, single continuous ridge.
await P('roof',[[84,159],[179,67],[325,30],[421,127],[263,178],[179,91],[99,172]]);
await P('ice',[[88,151],[179,60],[325,23],[424,118],[415,131],[325,42],[181,77],[98,164]]);
await P('snow',[[181,77],[325,42],[415,131],[265,167]]);
await L('ice',[[193,74],[220,66],[255,58],[292,48],[325,40],[354,67],[383,93],[409,119]],0,true);
await L('roof',[[100,169],[179,91],[262,178]],0);
await L('roof',[[265,178],[416,133]],0);
await L('ice',[[92,151],[104,149],[116,140],[129,128],[145,111],[158,97],[179,76]],0,true);
await L('dark',[[103,285],[184,294],[262,302],[404,262]],0);
await L('ice',[[100,293],[123,291],[149,299],[172,297],[190,303],[214,301],[240,309],[266,307]],0,true);
await L('ice',[[272,303],[291,299],[312,291],[337,286],[356,278],[382,273],[403,264]],0,true);
await L('warm',[[123,259],[140,260],[157,260]],0);
await L('warm',[[302,248],[321,246],[344,238]],0);
await snap('cabin-before.png');console.log('READY');r.memory.push(mem());
const until=Date.now()+35000;while(!fs.existsSync('cabin-review.json')&&Date.now()<until){if(mem()<500)throw Error('RAM review');await q.p.waitForTimeout(200)}
if(fs.existsSync('cabin-review.json')){const v=JSON.parse(fs.readFileSync('cabin-review.json','utf8'));r.review=v.note;for(const o of v.operations)await L(o.color,o.points,o.opt??0,o.curve??true);r.corrections=v.operations.length}
await snap('cabin-after.png');fs.writeFileSync('cabin-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'cabin-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'cabin-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('cabin-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();