'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=630,H=250,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
const base=[132,158,183],light=[204,216,226],shadow=[98,126,157],mid=[168,188,207],ground=[92,116,140],bg=[54,73,95],cast=[72,95,119];
const shift=(ps,k)=>ps.map(([x,y])=>[x+k*210,y]);
const silhouette=[[16,181],[22,166],[35,158],[49,143],[58,120],[71,97],[87,84],[103,81],[116,87],[129,101],[138,126],[153,141],[177,151],[193,170],[195,183],[177,189],[149,188],[118,193],[92,191],[65,193],[38,188],[19,189]];
const Lmass=[[16,181],[22,166],[35,158],[49,143],[58,120],[71,97],[87,84],[103,81],[116,87],[125,96],[128,108],[117,115],[102,121],[93,136],[76,154],[57,169],[38,180]];
const Mmass=[[18,181],[39,177],[62,168],[80,152],[96,134],[105,120],[128,105],[133,119],[119,133],[112,151],[94,167],[73,182],[54,188],[36,187]];
const Smass=[[82,190],[111,177],[133,166],[157,159],[177,151],[193,170],[195,183],[177,189],[149,188],[118,193],[92,191]];
(async()=>{let b,c,r={status:'FAIL',groups:0,corrections:0,memory:[mem()],spray:[],brushDabs:0};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:850,height:520}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+220000;
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const P=async(col,ps,k=0)=>{gate();await a.shape('polygon',shift(ps,k).map(pt),col);r.groups++};
const L=async(col,ps,k=0,opt=0)=>{gate();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(col);await a.stroke(shift(ps,k).map(pt));r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
const data=async()=>Uint8Array.from(await a.c.evaluate(e=>Array.from(e.getContext('2d').getImageData(0,0,e.width,e.height).data)));
await a.tool('fill');await a.color(bg);await q.p.mouse.click(...a.point(await a.box(),pt([7,7])));
for(let k=0;k<3;k++){
await P(ground,[[6,146],[204,146],[204,243],[6,243]],k);
await P(cast,[[12,184],[44,173],[92,174],[149,167],[190,179],[201,191],[186,199],[129,201],[71,205],[29,201]],k);
await P(base,silhouette,k);await P(shadow,Smass,k);await P(mid,Mmass,k);await P(light,Lmass,k);
}
await snap('common-stage.png');
const initial=await data();
const mask=new Uint8Array(W*H),allowed=[base,light,shadow,mid];for(let y=70;y<196;y++)for(let x=14;x<617;x++){let i=y*W+x,j=i*4;if(allowed.some(v=>v.every((z,k)=>initial[j+k]===z)))mask[i]=1}
function safeLine(ps,k,radius){let line=[];ps=shift(ps,k);for(let n=1;n<ps.length;n++){let p=ps[n-1],z=ps[n],count=Math.max(1,Math.ceil(Math.hypot(z[0]-p[0],z[1]-p[1])));for(let j=0;j<count;j++)line.push(p.map((v,i)=>v+(z[i]-v)*j/count))}line.push(ps.at(-1));return {line,ok:line.every(([x,y])=>{x=Math.round(x);y=Math.round(y);for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++)if(i*i+j*j<=radius*radius&&!mask[(y+j)*W+x+i])return false;return true})}}
async function dabs(col,paths,opt=0){for(let ps of paths){const v=safeLine(ps,1,opt===0?7:4);if(!v.ok){r.rejectedDabs=(r.rejectedDabs||0)+1;continue}await L(col,ps,1,opt);r.brushDabs++}}
// Deliberately grouped, overlapping short strokes along the changing contour of the snow.
await dabs([187,204,218],[[[48,169],[57,163],[66,156]],[[65,150],[75,142],[83,133]],[[80,136],[87,126],[94,117]],[[93,119],[101,111],[110,105]],[[103,111],[112,107],[120,104]],[[40,176],[50,172],[58,169]]]);
await dabs([181,199,215],[[[55,175],[67,167],[76,159]],[[76,159],[85,149],[93,140]],[[91,144],[98,132],[107,124]],[[106,127],[115,119],[123,112]],[[117,118],[124,112],[128,114]]]);
await dabs([156,179,200],[[[65,180],[80,171],[90,163]],[[91,163],[101,153],[110,144]],[[106,146],[116,133],[125,125]],[[117,135],[126,125],[130,124]],[[43,183],[55,180],[63,179]]]);
await dabs([145,169,193],[[[85,180],[97,171],[106,163]],[[105,165],[116,153],[123,144]],[[124,144],[132,133],[137,137]],[[130,147],[138,145],[149,151]],[[139,155],[150,157],[157,160]]]);
await dabs([117,145,172],[[[103,183],[117,176],[128,172]],[[128,172],[140,166],[150,162]],[[150,164],[161,163],[173,166]],[[165,173],[176,176],[182,177]],[[120,184],[136,182],[149,181]]]);
await dabs([218,228,235],[[[59,139],[65,124],[72,113]],[[75,110],[84,101],[94,95]],[[86,97],[96,93],[105,94]],[[43,162],[51,155],[55,146]]],2);
await snap('brush-stage.png');
async function spray(col,ps,k,opt=2,delay=32){gate();const radius=opt===2?14:opt===1?10:7;const v=safeLine(ps,k,radius);if(!v.ok){r.spray.push({status:'rejected',centres:v.line.length,radius});return}
const before=await data();await q.p.locator('.tool[title="Airbrush"]').click();const o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),3);await o.nth(opt).click();await a.color(col);let box=await a.box();await q.p.mouse.move(...a.point(box,pt(v.line[0])));await q.p.mouse.down();try{for(let i=0;i<v.line.length;i+=3){await q.p.mouse.move(...a.point(box,pt(v.line[i])));await q.p.waitForTimeout(delay)}await q.p.mouse.move(...a.point(box,pt(v.line.at(-1))))}finally{await q.p.mouse.up()}await a.guard();r.groups++;let after=await data(),changed=0,outside=0;for(let i=0;i<W*H;i++){let j=i*4;if([0,1,2,3].some(k=>before[j+k]!==after[j+k])){changed++;if(!mask[i])outside++}}r.spray.push({status:'applied',centres:v.line.length,radius,changed,outside});A.equal(outside,0,'spray outside mask')}
// Near-tone passes on the middle transitions, not an alpha blending operation.
await spray([187,204,218],[[47,170],[65,153],[84,131],[104,113],[119,109]],2,1,35);
await spray([179,198,214],[[60,175],[78,160],[96,141],[112,124],[127,117]],2,1,30);
await spray([156,179,200],[[74,177],[91,164],[108,148],[122,133],[132,129]],2,1,34);
await spray([145,169,193],[[88,179],[106,165],[121,153],[135,143],[148,154]],2,1,32);
await spray([117,145,172],[[115,177],[132,170],[152,165],[172,171]],2,1,40);
await snap('before.png');r.baseMs=Date.now()-t;r.memory.push(mem());console.log('READY '+JSON.stringify(r));
let wait=Date.now();while(!fs.existsSync('review.json')&&Date.now()-wait<120000){A(mem()>=500);await q.p.waitForTimeout(300)}r.waitMs=Date.now()-wait;deadline=Date.now()+65000;
if(fs.existsSync('review.json')){let v=JSON.parse(fs.readFileSync('review.json'));r.review=v.note;for(const o of v.operations){if(o.type==='spray'){let count=r.groups;await spray(o.color,o.points,o.panel,o.opt??1,o.delay??35);if(r.groups>count)r.corrections++}else{const check=safeLine(o.points,o.panel,o.opt===2?4:7);if(!check.ok){r.rejectedCorrections=(r.rejectedCorrections||0)+1;continue}await L(o.color,o.points,o.panel,o.opt??0);r.corrections++}}}
await snap('after.png');fs.writeFileSync('intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'snow-methods-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
