'use strict';
// A new drawing from a geometric plan, not an imported image or copied reference.
// Exercise: large silhouettes, curved contours, controlled hatching, then highlights.
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),A=require('node:assert/strict'),fs=require('node:fs');
const P={paper:[246,237,218],ink:[65,70,53],fruit:[209,184,81],light:[239,218,122],shade:[144,150,68],deep:[103,123,67],stem:[103,75,47],leaf:[88,126,83],shadow:[211,204,182]};
function curves(segments,n=10){return segments.flatMap((s,i)=>bezier(...s,n).slice(i?1:0))}
const outline=curves([[[.49,.22],[.36,.18],[.39,.38],[.29,.50]],[[.29,.50],[.13,.77],[.36,.89],[.49,.86]],[[.49,.86],[.76,.91],[.83,.72],[.68,.49]],[[.68,.49],[.60,.35],[.63,.19],[.49,.22]]],12);
const dark=curves([[[.55,.235],[.60,.30],[.57,.41],[.67,.51]],[[.67,.51],[.81,.72],[.70,.84],[.53,.85]],[[.53,.85],[.62,.75],[.66,.65],[.59,.52]],[[.59,.52],[.52,.40],[.57,.32],[.55,.235]]],10);
(async()=>{let b,ctx,r={status:'FAIL',checks:[],strokes:0};try{b=await launch();const q=await fresh(b);ctx=q.c;const a=new Paint(q.p);await resize(a,480,360);const t=Date.now();
const check=async(k,pt)=>{A.deepEqual((await a.pixel(pt)).slice(0,3),P[k],k);r.checks.push(k)};
const shape=async(k,kind,pts)=>{await a.shape(kind,pts,P[k]);r.strokes++};
const line=async(k,pts)=>{await a.paintStroke(pts,P[k]);r.strokes++};
await a.tool('fill');await a.color(P.paper);await q.p.mouse.click(...a.point(await a.box(),[.05,.05]));await check('paper',[.05,.05]);
await shape('shadow','ellipse',[[.23,.81],[.80,.905]]);
await shape('ink','polygon',outline.slice(0,-1));await shape('fruit','polygon',outline.slice(0,-1).map(([x,y])=>[.5+(x-.5)*.988,.54+(y-.54)*.988]));await check('fruit',[.48,.57]);
await shape('shade','polygon',dark.slice(0,-1));await check('shade',[.685,.65]);
await shape('light','polygon',curves([[[.42,.34],[.36,.43],[.38,.49],[.32,.56]],[[.32,.56],[.28,.66],[.34,.73],[.39,.71]],[[.39,.71],[.42,.63],[.42,.57],[.44,.50]],[[.44,.50],[.46,.40],[.46,.35],[.42,.34]]],9).slice(0,-1));await check('light',[.385,.57]);
await line('ink',outline);
await line('stem',bezier([.49,.23],[.49,.17],[.53,.13],[.54,.09],20));
await shape('leaf','polygon',curves([[[.51,.18],[.60,.09],[.67,.10],[.73,.14]],[[.73,.14],[.64,.20],[.59,.22],[.51,.18]]],16).slice(0,-1));await line('deep',bezier([.52,.18],[.59,.15],[.65,.15],[.71,.14],16));
await a.tool('pen');await a.color(P.deep);
// Curved hatching follows form: shorter arcs towards top, larger towards base.
for(let i=0;i<9;i++){let y=.50+i*.034;let x=.626+Math.sin((i+1)/10*Math.PI)*.035;await a.stroke(bezier([x,y],[x+.026,y+.014],[x+.032,y+.025],[x+.017,y+.040],9));r.strokes++}
await a.color(P.ink);for(let i=0;i<7;i++){const y=.855+i*.004;await a.stroke([[.57+i*.018,y],[.61+i*.018,y-.012]]);r.strokes++}
await check('paper',[.10,.10]);await a.c.screenshot({path:'pear-study-canvas.png'});r.saved=await savePNG(a,'pear-study-export.png');r.ms=Date.now()-t;r.status='PASS';
}catch(e){r.error=e.message;process.exitCode=1;if(ctx)try{await ctx.pages()[0].locator('canvas.main-canvas').screenshot({path:'pear-study-partial.png'})}catch{}}finally{if(ctx)await ctx.close();if(b)await b.close();fs.writeFileSync('pear-study-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r))}})().catch(e=>{console.error(e.message);process.exitCode=1});
