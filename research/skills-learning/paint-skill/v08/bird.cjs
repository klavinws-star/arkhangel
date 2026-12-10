'use strict';
// Original robin-like illustration; no copied reference or image import.
// UI-only drawing, read-only intrinsic canvas for diagnostic comparison.
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os');
const mem=()=>Math.round(os.freemem()/1048576);
const C={bg:[236,230,210],halo:[245,239,220],ink:[49,66,69],wing:[83,111,113],light:[131,156,147],chest:[189,91,61],warm:[225,143,93],belly:[221,199,164],branch:[110,91,68],leaf:[104,132,99],eye:[24,38,39],white:[253,242,219]};
function pts(segs,n=5){let v=segs.flatMap((s,i)=>bezier(...s,n).slice(i?1:0));let out=[];for(const p of v){if(!out.length||Math.hypot((p[0]-out.at(-1)[0])*420,(p[1]-out.at(-1)[1])*300)>=7)out.push(p)}if(Math.hypot((out[0][0]-out.at(-1)[0])*420,(out[0][1]-out.at(-1)[1])*300)<7)out.pop();return out}
(async()=>{let b,ctx,r={status:'FAIL',checks:[],groups:0,memory:[mem()]};try{A(mem()>=1250,'low RAM before browser (1250 MiB required)');b=await launch();const q=await fresh(b,{viewport:{width:800,height:640}});ctx=q.c;const a=new Paint(q.p);await resize(a,420,300);const start=Date.now();
const g=()=>{A(mem()>=500,'low RAM between marks');A(Date.now()-start<120000,'bounded drawing interval')};
const P=async(k,p)=>{g();await a.shape('polygon',p,C[k]);r.groups++};
const E=async(k,x,y,X,Y)=>{g();await a.shape('ellipse',[[x,y],[X,Y]],C[k]);r.groups++};
const L=async(k,p)=>{g();await a.paintStroke(p,C[k]);r.groups++};
const check=async(k,p)=>{A.deepEqual((await a.pixel(p)).slice(0,3),C[k],k);r.checks.push(k)};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
const capture=async n=>fs.writeFileSync(n,Buffer.from((await a.c.evaluate(c=>c.toDataURL('image/png'))).split(',')[1],'base64'));
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),[.05,.05]));
await E('halo',.13,.08,.88,.95);
await P('ink',[[.48,.57],[.31,.61],[.14,.73],[.31,.71],[.22,.79],[.54,.67]]);
// Unified contour: body axis runs from head at upper right to tail at lower left.
await P('ink',pts([[[.35,.49],[.39,.38],[.52,.35],[.57,.29]],[[.57,.29],[.59,.18],[.68,.16],[.73,.23]],[[.73,.23],[.76,.27],[.75,.34],[.72,.38]],[[.72,.38],[.78,.49],[.71,.66],[.61,.69]],[[.61,.69],[.51,.75],[.40,.68],[.35,.62]],[[.35,.62],[.32,.57],[.32,.53],[.35,.49]]],6));
await P('ink',[[.735,.267],[.826,.30],[.735,.333]]);
await P('belly',pts([[[.66,.35],[.74,.40],[.75,.54],[.68,.62]],[[.68,.62],[.63,.69],[.54,.70],[.49,.65]],[[.49,.65],[.54,.54],[.60,.45],[.66,.35]]],6));
await P('chest',pts([[[.69,.30],[.73,.36],[.74,.43],[.72,.50]],[[.72,.50],[.66,.56],[.61,.58],[.56,.55]],[[.56,.55],[.55,.47],[.62,.39],[.62,.34]],[[.62,.34],[.63,.29],[.65,.28],[.69,.30]]],6));
await P('wing',pts([[[.58,.40],[.45,.39],[.37,.46],[.36,.54]],[[.36,.54],[.37,.61],[.44,.63],[.48,.61]],[[.48,.61],[.56,.58],[.61,.46],[.58,.40]]],6));
await E('eye',.675,.25,.705,.29);
await L('branch',[[.54,.68],[.55,.76],[.58,.78]]);await L('branch',[[.61,.68],[.61,.74],[.64,.76]]);
await P('branch',[[.09,.84],[.31,.80],[.50,.77],[.70,.74],[.91,.73],[.91,.78],[.70,.79],[.50,.83],[.27,.87],[.09,.88]]);
await check('bg',[.05,.05]);await check('ink',[.66,.23]);await check('chest',[.685,.43]);await check('wing',[.47,.49]);await check('branch',[.40,.815]);
await snap('bird-before.png');r.memory.push(mem());console.log('READY '+JSON.stringify(r));
// The model must inspect the actual screenshot before authoring review.json.
const until=Date.now()+65000;
while(!fs.existsSync('review.json')&&Date.now()<until){if(mem()<500)throw Error('low RAM during visual review');await q.p.waitForTimeout(300)}
if(!fs.existsSync('review.json')){await capture('bird-intrinsic-before.png');r.saved=await savePNG(a,'bird-unreviewed.png');r.status='review-not-run';return}
const plan=JSON.parse(fs.readFileSync('review.json','utf8').replace(/^\\uFEFF/,''));A(Array.isArray(plan.operations)&&plan.operations.length<=12&&typeof plan.note==='string');g();r.review=plan.note;
await a.batch(0,plan.operations);
for(const c of plan.checks??[]){A.deepEqual((await a.pixel(c.point)).slice(0,3),c.rgb,c.name);r.checks.push(c.name)}
await snap('bird-after.png');await capture('bird-intrinsic-before.png');r.saved=await savePNG(a,'bird-export.png');await capture('bird-intrinsic-after.png');r.status='PASS';r.memory.push(mem());
}catch(e){r.error=e.message;process.exitCode=1;if(ctx)try{await ctx.pages()[0].locator('canvas.main-canvas').screenshot({path:'bird-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('bird-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(ctx)await ctx.close().catch(()=>{});if(b)await b.close().catch(()=>{});console.log('CLOSED')}})().catch(e=>{console.error(e.message);process.exitCode=1});
