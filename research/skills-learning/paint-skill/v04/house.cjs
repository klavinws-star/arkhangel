'use strict';
const {Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),A=require('node:assert/strict'),fs=require('node:fs');
const C={sky:[37,51,78],horizon:[196,138,121],moon:[255,220,163],far:[98,120,143],mid:[63,86,111],near:[37,65,84],snow:[234,238,230],snowBlue:[155,183,194],lake:[47,91,110],lakeLight:[95,142,151],bank:[39,65,73],pine:[25,58,65],pineMid:[45,85,87],pineLight:[98,142,137],wood:[150,101,72],woodLight:[185,133,91],woodDark:[85,59,48],roof:[57,65,76],roofSide:[107,131,144],window:[255,202,105],frame:[89,64,51],path:[184,193,186],spark:[255,240,213]};
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
(async()=>{let b,ctx,r={status:'FAIL',checks:[],shapes:0,techniques:['stepped atmospheric gradient','layered snow','wood siding','light accents','asymmetric silhouettes']};try{b=await launch();const q=await fresh(b);ctx=q.c;const p=q.p,a=new Paint(p);await resize(a,880,520);const t=Date.now();
const color=k=>Array.isArray(k)?k:C[k];
const check=async(k,seed)=>{if(seed){A.deepEqual((await a.pixel(seed)).slice(0,3),color(k),String(k));r.checks.push(String(k))}};
const poly=async(k,pts,seed)=>{await a.shape('polygon',pts,color(k));r.shapes++;await check(k,seed)};
const rect=async(k,x,y,X,Y,seed)=>{await a.shape('rect',[[x,y],[X,Y]],color(k));r.shapes++;await check(k,seed)};
const ell=async(k,x,y,X,Y,seed)=>{await a.shape('ellipse',[[x,y],[X,Y]],color(k));r.shapes++;await check(k,seed)};
const stroke=async(k,ps)=>a.paintStroke(ps,color(k));
await a.tool('fill');await a.color(C.sky);await p.mouse.click(...a.point(await a.box(),[.05,.05]));await check('sky',[.05,.05]);
// Layered gradient approximation using real native rectangles; no pixel writes.
for(let i=1;i<=12;i++){const y=.02+i*.037;await rect(mix(C.sky,C.horizon,i/12),.006,y,.994,.64);}
await check(C.horizon,[.10,.54]);await ell('moon',.727,.16,.815,.309,[.77,.23]);
for(const [x,y] of [[.11,.056],[.24,.098],[.46,.06],[.57,.14],[.92,.08],[.88,.18]]){await stroke('spark',[[x-.002,y],[x+.002,y]]);await stroke('spark',[[x,y-.003],[x,y+.003]])}
await poly('far',[[.006,.55],[.13,.34],[.19,.41],[.31,.27],[.42,.39],[.54,.21],[.66,.38],[.77,.32],[.994,.55],[.994,.69],[.006,.69]],[.46,.50]);
await poly('mid',[[.006,.61],[.15,.42],[.20,.46],[.35,.20],[.49,.43],[.58,.35],[.69,.55],[.83,.41],[.994,.61],[.994,.72],[.006,.72]],[.35,.45]);
await poly('snow',[[.26,.36],[.35,.20],[.44,.35],[.397,.326],[.365,.355],[.34,.31],[.313,.35],[.29,.34]],[.35,.26]);
await poly('snowBlue',[[.35,.20],[.44,.35],[.397,.326],[.365,.355]],[.39,.312]);
await poly('near',[[.006,.64],[.09,.49],[.15,.55],[.22,.47],[.31,.60],[.41,.63],[.50,.52],[.56,.60],[.64,.55],[.74,.61],[.86,.50],[.994,.63],[.994,.72],[.006,.72]],[.14,.60]);
await rect('lake',.006,.65,.994,.994,[.72,.80]);await rect('lakeLight',.006,.65,.994,.662);
for(const [x,y,w] of [[.77,.69,.07],[.76,.73,.11],[.80,.77,.07],[.75,.82,.16],[.79,.88,.12],[.73,.94,.18]])await poly('moon',[[x-w/2,y],[x+w/2,y],[x+w*.31,y+.008],[x-w*.41,y+.008]]);
for(const [x,y,w] of [[.47,.70,.11],[.60,.76,.14],[.52,.86,.10],[.88,.90,.12],[.53,.95,.16]])await poly('lakeLight',[[x-w/2,y],[x+w/2,y],[x+w*.37,y+.006],[x-w*.4,y+.006]]);
await poly('bank',[[.006,.68],[.14,.63],[.30,.65],[.40,.73],[.48,.84],[.58,.994],[.006,.994]],[.08,.90]);
await poly('snowBlue',[[.006,.72],[.15,.65],[.31,.67],[.39,.74],[.45,.84],[.53,.97],[.006,.994]],[.10,.85]);
await poly('snow',[[.006,.72],[.15,.66],[.31,.68],[.38,.74],[.31,.76],[.23,.73],[.10,.79],[.006,.81]],[.16,.71]);
await poly('path',[[.22,.75],[.29,.75],[.34,.82],[.40,.90],[.49,.994],[.31,.994],[.26,.88]],[.34,.91]);
await poly('woodDark',[[.10,.77],[.31,.77],[.40,.83],[.16,.84]]);
await poly('wood',[[.12,.57],[.30,.57],[.30,.76],[.12,.76]],[.20,.68]);
await poly('woodDark',[[.30,.57],[.38,.52],[.38,.70],[.30,.76]],[.34,.65]);
for(const y of [.60,.63,.66,.69,.72,.75])await stroke('woodLight',[[.125,y],[.295,y]]);
for(const y of [.59,.63,.67,.71,.745])await stroke('wood',[[.302,y],[.376,y-.048]]);
await rect('woodDark',.338,.405,.36,.53,[.349,.43]);
await poly('roofSide',[[.10,.58],[.21,.43],[.29,.39],[.40,.53],[.31,.59]],[.30,.48]);
await poly('roof',[[.10,.58],[.21,.43],[.32,.58]],[.21,.52]);
await poly('snow',[[.095,.58],[.207,.423],[.29,.385],[.405,.53],[.38,.53],[.29,.405],[.215,.45],[.12,.58]],[.29,.395]);
await rect('frame',.145,.618,.186,.689);await rect('window',.151,.625,.18,.681,[.166,.651]);
await rect('frame',.233,.618,.274,.689);await rect('window',.239,.625,.268,.681,[.253,.65]);
await rect('woodDark',.195,.657,.223,.759,[.205,.71]);await rect('woodLight',.20,.664,.218,.75);await ell('moon',.213,.707,.217,.714);
await poly('window',[[.32,.613],[.36,.588],[.36,.646],[.32,.67]],[.34,.63]);
for(const x of [.1655,.2535]){await stroke('frame',[[x,.625],[x,.68]]);await stroke('frame',[[x-.014,.651],[x+.014,.651]])}
await stroke('frame',[[.34,.60],[.34,.657]]);await stroke('frame',[[.32,.64],[.36,.616]]);
await poly('moon',[[.148,.77],[.18,.77],[.205,.80],[.14,.80]]);await poly('moon',[[.232,.77],[.27,.77],[.29,.81],[.22,.81]]);
async function tree(x,y,h){const w=Math.min(h*.18,x-.008,.992-x);await rect('woodDark',x-w*.10,y-h*.13,x+w*.10,y);for(const [dy,ww] of [[.18,1],[.39,.83],[.59,.66]]){let cy=y-h*dy,top=cy-h*.40;await poly('pine',[[x,top],[x-w*ww,cy+h*.12],[x-w*.34,cy+h*.075],[x,cy+h*.13],[x+w*ww,cy+h*.12],[x+w*.58,cy-h*.03]]);await poly('pineMid',[[x,top],[x-w*ww,cy+h*.12],[x-w*.34,cy+h*.075],[x,cy+h*.06]]);await poly('snowBlue',[[x-w*ww*.72,cy+h*.04],[x-w*.34,cy+h*.015],[x-w*.10,cy+h*.07],[x-w*.58,cy+h*.065]])}}
await tree(.055,.91,.55);await tree(.435,.93,.36);await tree(.065,.98,.25);
await a.guard();r.ms=Date.now()-t;r.actions=a.actions;r.moves=a.moves;await a.c.screenshot({path:'house-v04-canvas.png'});r.saved=await savePNG(a,'house-v04-export.png');r.status='PASS';
}catch(e){r.error=e.message;process.exitCode=1;if(ctx)try{await ctx.pages()[0].locator('canvas.main-canvas').screenshot({path:'house-partial.png'})}catch{}}finally{if(ctx)await ctx.close();if(b)await b.close();fs.writeFileSync('house-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r))}})().catch(e=>{console.error(e.message);process.exitCode=1});
