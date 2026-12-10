'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=540,H=420,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
const palette={paper:[233,230,212],dark:[39,60,49],deep:[49,75,60],green:[66,99,77],sage:[86,119,91],pale:[126,151,111],cool:[99,132,119],gold:[145,156,111],bark:[87,66,47],barkLight:[137,104,72],coneDark:[77,48,36]};
let seed=2017;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const c3=(a,b,c,d,n=10)=>Array.from({length:n+1},(_,i)=>{let t=i/n,s=1-t;return a.map((v,k)=>s*s*s*v+3*s*s*t*b[k]+3*s*t*t*c[k]+t*t*t*d[k])});
(async()=>{let b,c,r={status:'FAIL',groups:0,needleStrokes:0,scaleCount:0,corrections:0,memory:[mem()]};try{
A(mem()>=1250);b=await launch();const q=await fresh(b,{viewport:{width:830,height:690}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+360000;
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const L=async(col,ps,opt=0)=>{gate();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(col);await a.stroke(ps.map(pt));r.groups++};
const P=async(col,ps)=>{gate();await a.shape('polygon',ps.map(pt),col);r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
const data=async()=>Uint8Array.from(await a.c.evaluate(e=>Array.from(e.getContext('2d').getImageData(0,0,e.width,e.height).data)));
await a.tool('fill');await a.color(palette.paper);await q.p.mouse.click(...a.point(await a.box(),pt([10,10])));
// Observation-led botanical composition: a diagonal branch, hanging woody cone, individual needles.
// Geometry is a stroke plan only: every mark is produced by JSPaint's existing UI brush.
const branches=[
{p:[[46,121],[142,105],[250,89],[361,67],[474,47]],step:7,lo:18,hi:43,side:1},
{p:[[109,109],[92,146],[64,183],[35,206]],step:6,lo:16,hi:39,side:1},
{p:[[164,102],[141,67],[105,43],[64,26]],step:6,lo:16,hi:34,side:1},
{p:[[219,94],[202,136],[173,172],[140,203]],step:6,lo:21,hi:42,side:1},
{p:[[306,79],[336,109],[373,137],[423,153]],step:6,lo:18,hi:40,side:1},
{p:[[358,68],[388,44],[422,24],[464,17]],step:6,lo:15,hi:32,side:1},
{p:[[399,61],[432,92],[471,111],[510,117]],step:6,lo:14,hi:33,side:1}];
for(const z of branches)await L(palette.deep,z.p,z===branches[0]?0:1);
const layers=[[],[],[],[]];
for(let bi=0;bi<branches.length;bi++){const z=branches[bi];for(let j=1;j<z.p.length;j++){let p=z.p[j-1],v=z.p[j],dx=v[0]-p[0],dy=v[1]-p[1],d=Math.hypot(dx,dy),ux=dx/d,uy=dy/d;for(let s=2;s<d;s+=z.step*(.8+rand()*.45)){for(const sign of [-1,1]){let root=[p[0]+ux*s,p[1]+uy*s],length=z.lo+(z.hi-z.lo)*rand(),angle=(.62+rand()*.65)*sign;let vx=ux*Math.cos(angle)-uy*Math.sin(angle),vy=uy*Math.cos(angle)+ux*Math.sin(angle);let bend=(rand()-.5)*8;let end=[root[0]+vx*length,root[1]+vy*length],mid=[root[0]+vx*length*.55-uy*bend,root[1]+vy*length*.55+ux*bend];if([root,mid,end].every(([x,y])=>x>=4&&x<=536&&y>=4&&y<=416)){let k=Math.floor(rand()*4);layers[k].push([root,mid,end])}}}}}
async function strokes(col,paths,opt){gate();await a.tool('brush');await q.p.locator('.chooser-option:visible').nth(opt).click();await a.color(col);const box=await a.box();for(let j=0;j<paths.length;j++){if(j%12===0){gate();await a.guard()}const ps=paths[j].map(p=>a.point(box,pt(p)));await q.p.mouse.move(...ps[0]);await q.p.mouse.down();try{for(const xy of ps.slice(1))await q.p.mouse.move(...xy)}finally{await q.p.mouse.up()}r.groups++;r.needleStrokes++}}
await strokes(palette.deep,layers[0],5);
await strokes(palette.green,layers[1],5);
await strokes(palette.sage,layers[2],2);
await strokes(palette.cool,layers[3],2);
// Fine woody axis, broken warm highlights and exposed attachment buds.
for(const z of branches)await L(palette.bark,z.p,z===branches[0]?1:2);
await L(palette.barkLight,[[49,120],[103,109],[150,103],[187,98]],2);
await L(palette.barkLight,[[232,92],[278,85],[332,73]],2);
await L(palette.barkLight,[[381,65],[430,56],[469,49]],2);
await L(palette.bark,[[266,85],[276,111],[280,136]],1);
await L(palette.barkLight,[[268,88],[277,109],[280,126]],2);
await snap('foliage-stage.png');
// Cone: compact overlapping papery scales, bottom-to-top so the upper edges actually occlude lower scales.
const outline=[[276,120],[292,117],[307,124],[323,137],[337,155],[349,179],[359,205],[367,236],[369,268],[365,297],[355,324],[340,348],[326,365],[314,371],[304,363],[290,348],[278,328],[265,302],[254,273],[246,242],[241,211],[243,180],[251,152],[263,133]];
await P(palette.coneDark,outline);
const rows=[
{y:352,c:318,w:14,n:2,h:21},
{y:331,c:318,w:26,n:3,h:24},
{y:308,c:316,w:38,n:3,h:27},
{y:284,c:313,w:47,n:4,h:29},
{y:257,c:309,w:53,n:4,h:31},
{y:229,c:304,w:57,n:4,h:32},
{y:200,c:299,w:55,n:4,h:32},
{y:172,c:292,w:47,n:4,h:30},
{y:146,c:286,w:34,n:3,h:28},
{y:126,c:281,w:17,n:2,h:21}];
const scalePalette=[[146,103,67],[166,122,80],[179,138,91],[155,110,73],[119,78,52],[105,65,46]];
const details=[];
for(let ri=0;ri<rows.length;ri++){const z=rows[ri];let cell=z.w*2/z.n;for(let j=0;j<z.n;j++){let cx=z.c-z.w+cell*(j+.5)+(rand()-.5)*3;let width=cell*(.57+rand()*.04),h=z.h*(.92+rand()*.12),y=z.y+(Math.abs(j-(z.n-1)/2)*2.8)+(rand()-.5)*3;let bend=(rand()-.5)*6;let poly=[[cx-width,y-9],[cx-width*.64,y-h*.7],[cx-width*.14,y-h*.84],[cx+width*.62,y-h*.63],[cx+width,y-5],[cx+width*.73,y+h*.16],[cx+bend,y+h*.42],[cx-width*.59,y+h*.23]];
let idx=Math.min(5,Math.round(j/(z.n-1)*4)+(ri%3===0?1:0));if(j===0)idx=1;if(j===1&&z.n>2)idx=2;
await P(scalePalette[idx],poly);r.scaleCount++;details.push({cx,y,width,h,bend,idx})}}
await snap('cone-stage.png');
// Short highlights and fibrous scoring: selected rather than evenly repeated, with muted edge on right.
for(const z of details){let {cx,y,width,h,bend,idx}=z;let color=idx<=2?[202,161,111]:[159,112,74];if(idx<=3&&rand()>.20)await L(color,[[cx-width*.63,y-3],[cx-width*.4,y+h*.10],[cx+bend*.6,y+h*.28]],2);if(rand()>.26){let color2=idx<=2?[118,77,51]:[82,50,37];await L(color2,[[cx-width*.12,y-h*.32],[cx+width*.12,y-h*.05],[cx+bend,y+h*.20]],2)}}
await L([87,59,43],[[270,127],[276,121],[285,121],[292,125]],2);
await snap('before.png');fs.writeFileSync('before-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.baseMs=Date.now()-t;r.memory.push(mem());console.log('BASE_READY '+JSON.stringify(r));
const prior=JSON.parse(fs.readFileSync('../review.json'));r.replayedCorrections=0;deadline=Date.now()+150000;for(const o of prior.operations){if(o.type==='polygon')await P(o.color,o.points);else await L(o.color,o.points,o.opt??2);r.replayedCorrections++}await snap('replayed-stage.png');console.log('REPLAY_READY '+JSON.stringify(r));let wait=Date.now();while(!fs.existsSync('review.json')&&Date.now()-wait<120000){A(mem()>=500);await q.p.waitForTimeout(300)}r.waitMs=Date.now()-wait;deadline=Date.now()+100000;
if(fs.existsSync('review.json')){let v=JSON.parse(fs.readFileSync('review.json'));r.review=v.note;for(const o of v.operations){if(o.type==='polygon')await P(o.color,o.points);else await L(o.color,o.points,o.opt??2);r.corrections++}}
await snap('after.png');fs.writeFileSync('intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'botanical-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
