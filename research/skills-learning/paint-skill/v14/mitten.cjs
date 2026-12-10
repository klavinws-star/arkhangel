'use strict';
// Chaikin subdivision and distance sampling inspired by ms-paint-mcp, MIT, Ahmed Al Wahaibi,
// commit 5c5b36ba483ff63f0597c88542db08c26e7e0f97. Independent JS implementation.
const A=require('node:assert/strict'),fs=require('fs'),os=require('os'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=480,H=320,mem=()=>Math.round(os.freemem()/1048576),pt=([x,y])=>[x/W,y/H];
function smooth(ps,closed=false,rounds=3){A(ps.length>=3);for(let n=0;n<rounds;n++){const q=closed?[]:[ps[0]];for(let i=0;i<ps.length-(closed?0:1);i++){const a=ps[i],b=ps[(i+1)%ps.length];q.push(a.map((x,k)=>.75*x+.25*b[k]),a.map((x,k)=>.25*x+.75*b[k]))}if(!closed)q.push(ps.at(-1));ps=q}return closed?[...ps,ps[0]]:ps}
function dense(ps,step=5){let q=[ps[0]];for(let i=1;i<ps.length;i++){let a=ps[i-1],b=ps[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));for(let j=1;j<=n;j++)q.push(a.map((v,k)=>v+(b[k]-v)*j/n))}A(q.length<=256,'path budget');return q}
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()]};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:850,height:620}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now(),bg=[255,255,255],red=[140,47,51],light=[183,73,71],half=[159,58,59],dark=[100,34,46],cream=[220,198,172];
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()-t<110000,'deadline')};
const stroke=async(ps,col,opt=0)=>{gate();await a.tool('brush');const opts=q.p.locator('.chooser-option:visible');A.equal(await opts.count(),12);await opts.nth(opt).click();await a.color(col);await a.stroke(ps.map(pt));r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
const fill=async(x,y,col)=>{gate();await a.tool('fill');await a.color(col);await q.p.mouse.click(...a.point(await a.box(),pt([x,y])));A.deepEqual((await a.pixel(pt([x,y]))).slice(0,3),col);A.deepEqual((await a.pixel(pt([240,150]))).slice(0,3),bg,'protected gap');A.deepEqual((await a.pixel(pt([8,8]))).slice(0,3),bg,'background');r.groups++};
// Matched control vertices; left angular, right smoothed. Brush outline then native bucket.
const p=[[65,253],[53,218],[46,181],[35,158],[36,143],[48,135],[62,143],[75,163],[76,109],[83,75],[101,57],[124,57],[143,68],[155,93],[160,138],[153,182],[139,223],[134,253]];
await stroke([...p,p[0]],red);await fill(112,145,red);
const shift=ps=>ps.map(([x,y])=>[x+240,y]);const rounded=smooth(shift(p),true,3);await stroke(dense(rounded,5),red);await fill(352,145,red);
await snap('contours.png');r.memory.push(mem());
// Right-hand study only: curved illumination following mitten volume and cuff.
const S=async(ps,k,opt=0)=>stroke(dense(smooth(shift(ps),false,2),5),k,opt);
for(const ps of [[[85,105],[89,83],[104,71],[125,73]],[[80,128],[85,100],[100,83],[129,82]],[[81,152],[90,127],[107,102],[135,96]],[[85,180],[98,154],[115,132],[140,116]],[[92,201],[105,180],[121,157],[143,144]]])await S(ps,half);
for(const ps of [[[90,101],[98,83],[114,78]],[[88,122],[98,105],[115,92]],[[92,147],[103,127],[120,109]],[[100,174],[114,151],[132,131]]])await S(ps,light);
await S([[43,150],[53,146],[63,161],[72,177],[81,186]],half);
await S([[147,111],[149,151],[139,190],[126,222]],dark);
await S([[80,220],[98,226],[118,225],[140,219]],cream);
await S([[77,228],[97,234],[118,233],[137,227]],cream);
await S([[78,237],[97,243],[119,242],[135,236]],cream);
await S([[80,245],[98,250],[118,249],[132,244]],cream);
A.deepEqual((await a.pixel(pt([240,150]))).slice(0,3),bg);A.deepEqual((await a.pixel(pt([8,8]))).slice(0,3),bg);
await snap('mitten-before.png');console.log('READY');r.memory.push(mem());
const until=Date.now()+35000;while(!fs.existsSync('review.json')&&Date.now()<until){if(mem()<500)throw Error('RAM review');await q.p.waitForTimeout(200)}
if(fs.existsSync('review.json')){const v=JSON.parse(fs.readFileSync('review.json','utf8'));r.review=v.note;for(const o of v.operations)await S(o.points,o.color,o.opt??0);r.corrections=v.operations.length}
await snap('mitten-after.png');fs.writeFileSync('intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'mitten-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();