'use strict';
// Control subject, new original tonal illustration. All marks via editor UI.
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os');
const mem=()=>Math.round(os.freemem()/1048576);
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
const C={sky:[121,153,167],mist:[229,199,161],moon:[248,224,174],far:[156,161,158],mid:[104,133,141],near:[65,100,111],water:[99,138,146],wave:[157,178,171],shore:[49,79,80],grass:[79,109,101],path:[158,153,126],wood:[168,111,75],side:[111,75,58],roof:[57,73,77],roofLight:[113,132,130],window:[249,196,110],frame:[85,63,48],tree:[34,65,66],treeLight:[61,91,87]};
function curve(s,n=7){return s.flatMap((p,i)=>bezier(...p,n).slice(i?1:0))}
(async()=>{let b,ctx,r={status:'FAIL',checks:[],groups:0,memory:[mem()]};try{A(mem()>=1100,'low RAM before browser');b=await launch();const q=await fresh(b,{viewport:{width:950,height:700}});ctx=q.c;const a=new Paint(q.p);await resize(a,520,340);let t=Date.now();
const g=()=>{A(mem()>=350,'low RAM during draw');A(Date.now()-t<125000,'drawing time bound between marks')};
const color=k=>Array.isArray(k)?k:C[k];
const P=async(k,ps)=>{g();await a.shape('polygon',ps,color(k));r.groups++};
const E=async(k,x,y,X,Y)=>{g();await a.shape('ellipse',[[x,y],[X,Y]],color(k));r.groups++};
const R=async(k,x,y,X,Y)=>{g();await a.shape('rect',[[x,y],[X,Y]],color(k));r.groups++};
const L=async(k,ps)=>{g();await a.paintStroke(ps,color(k));r.groups++};
const ck=async(k,p)=>{A.deepEqual((await a.pixel(p)).slice(0,3),color(k),String(k));r.checks.push(String(k))};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
await a.tool('fill');await a.color(C.sky);await q.p.mouse.click(...a.point(await a.box(),[.05,.05]));
// Low-contrast bands deliberately read as atmosphere rather than strong stripes.
for(let i=1;i<=6;i++){await R(mix(C.sky,C.mist,i/6),.006,.065+i*.061,.994,.64)}
await E('moon',.694,.15,.813,.333);await ck('moon',[.75,.24]);
await P('far',[[.006,.55],[.13,.37],[.22,.43],[.37,.28],[.44,.32],[.55,.47],[.63,.40],[.75,.47],[.85,.35],[.994,.53],[.994,.69],[.006,.69]]);
await P('mist',[[.26,.39],[.37,.28],[.44,.32],[.48,.38],[.43,.36],[.39,.33],[.36,.37],[.32,.36]]);
await P('mid',[[.006,.58],[.12,.47],[.22,.54],[.31,.45],[.42,.51],[.53,.39],[.58,.44],[.68,.56],[.79,.49],[.87,.52],[.994,.59],[.994,.69],[.006,.69]]);
await P('near',[[.006,.62],[.1,.55],[.18,.60],[.30,.55],[.38,.58],[.51,.59],[.65,.55],[.77,.6],[.88,.54],[.994,.62],[.994,.69],[.006,.69]]);
await R('water',.006,.64,.994,.994);await ck('water',[.85,.82]);
for(const [x,y,w] of [[.75,.69,.07],[.76,.75,.10],[.73,.80,.14],[.77,.88,.17],[.72,.95,.18]])await P('moon',[[x-w/2,y],[x+w/2,y],[x+w*.31,y+.008],[x-w*.41,y+.01]]);
for(const [x,y,w] of [[.52,.70,.14],[.89,.77,.13],[.54,.87,.10]])await L('wave',[[x-w/2,y],[x+w/2,y]]);
await P('shore',[[.006,.69],...curve([[[.006,.69],[.15,.62],[.28,.66],[.38,.72]],[[.38,.72],[.48,.79],[.42,.84],[.58,.994]]],9).slice(1),[.006,.994]]);
await P('grass',[[.006,.73],[.15,.67],[.29,.70],[.37,.75],[.40,.80],[.31,.82],[.19,.76],[.006,.79]]);
await P('path',[[.24,.75],[.28,.75],[.31,.82],[.36,.88],[.40,.994],[.30,.994],[.29,.91],[.27,.83]]);
await snap('house-stage1.png');r.memory.push(mem());
await P('side',[[.20,.74],[.42,.74],[.47,.80],[.24,.81]]);
await P('wood',[[.18,.56],[.35,.56],[.35,.76],[.18,.76]]);await P('side',[[.35,.56],[.43,.50],[.43,.70],[.35,.76]]);
await R('side',.389,.40,.411,.54);
await P('roofLight',[[.15,.56],[.263,.421],[.34,.38],[.46,.51],[.35,.57]]);
await P('roof',[[.15,.56],[.263,.421],[.365,.56]]);
await P('mist',[[.15,.56],[.263,.421],[.34,.38],[.46,.51],[.44,.511],[.34,.40],[.265,.439],[.167,.56]]);
await R('frame',.208,.604,.246,.677);await R('window',.214,.611,.24,.67);
await R('frame',.282,.604,.32,.677);await R('window',.288,.611,.314,.67);
await R('side',.254,.65,.274,.76);
await P('window',[[.37,.60],[.405,.575],[.405,.633],[.37,.657]]);await ck('window',[.388,.617]);
for(const x of [.227,.301]){await L('frame',[[x,.611],[x,.67]]);await L('frame',[[x-.013,.64],[x+.013,.64]])}
await P('window',[[.213,.77],[.241,.77],[.27,.805],[.208,.80]]);
// Asymmetric branch silhouette, different tiers for each tree; no dense repeated texture.
async function tree(x,y,h,w){const top=y-h;const ps=[[x,top],[x+w*.20,top+h*.23],[x+w*.49,top+h*.34],[x+w*.22,top+h*.34],[x+w*.78,top+h*.59],[x+w*.34,top+h*.54],[x+w,top+h*.88],[x+w*.30,top+h*.79],[x+w*.13,y],[x-w*.13,y],[x-w*.12,top+h*.82],[x-w*.88,top+h*.91],[x-w*.43,top+h*.66],[x-w*.69,top+h*.65],[x-w*.23,top+h*.34],[x-w*.46,top+h*.39]];await P('tree',ps);await P('treeLight',[[x,top],[x-w*.46,top+h*.39],[x-w*.23,top+h*.34],[x-w*.69,top+h*.65],[x-w*.43,top+h*.66],[x-w*.88,top+h*.91],[x-w*.12,top+h*.82]])}
await tree(.08,.92,.72,.066);await tree(.48,.91,.39,.066);await tree(.12,.98,.30,.043);
await snap('house-v06-canvas.png');const capture=async n=>fs.writeFileSync(n,Buffer.from((await a.c.evaluate(c=>c.toDataURL('image/png'))).split(',')[1],'base64'));await capture('house-intrinsic-before.png');r.saved=await savePNG(a,'house-v06-export.png');await capture('house-intrinsic-after.png');r.ms=Date.now()-t;r.memory.push(mem());r.status='PASS';
}catch(e){r.error=e.message;process.exitCode=1;if(ctx)try{await ctx.pages()[0].locator('canvas.main-canvas').screenshot({path:'house-partial.png'})}catch{}}finally{fs.writeFileSync('house-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(ctx)await ctx.close().catch(()=>{});if(b)await b.close().catch(()=>{});console.log('CLOSED')}})().catch(e=>{console.error(e.message);process.exitCode=1});
