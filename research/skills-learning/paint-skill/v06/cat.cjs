'use strict';
// Original illustration, no copied demonstrations. All effects via JSPaint native UI.
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os');
const mem=()=>Math.round(os.freemem()/1048576);
const C={paper:[237,223,194],moon:[247,235,209],shadow:[206,187,154],ink:[53,63,66],shade:[81,94,92],light:[125,145,132],eye:[235,190,103],pink:[174,115,98]};
function curve(segs,n=6){return segs.flatMap((s,i)=>bezier(...s,n).slice(i?1:0))}
const torso=curve([[[.35,.43],[.34,.50],[.29,.62],[.32,.74]],[[.32,.74],[.33,.79],[.30,.82],[.29,.84]],[[.29,.84],[.31,.87],[.39,.86],[.43,.85]],[[.43,.85],[.50,.86],[.58,.85],[.64,.85]],[[.64,.85],[.73,.82],[.74,.71],[.67,.62]],[[.67,.62],[.63,.55],[.52,.52],[.48,.46]],[[.48,.46],[.43,.43],[.39,.42],[.35,.43]]]).slice(0,-1);
const tail=curve([[[.62,.76],[.71,.78],[.80,.70],[.77,.57]],[[.77,.57],[.76,.50],[.71,.47],[.69,.49]],[[.69,.49],[.66,.53],[.71,.56],[.71,.62]],[[.71,.62],[.72,.70],[.66,.71],[.62,.69]],[[.62,.69],[.61,.71],[.61,.74],[.62,.76]]]).slice(0,-1);
const head=curve([[[.27,.39],[.25,.34],[.27,.31],[.29,.29]],[[.29,.29],[.28,.25],[.26,.17],[.275,.16]],[[.275,.16],[.31,.17],[.35,.24],[.37,.25]],[[.37,.25],[.41,.24],[.45,.24],[.47,.26]],[[.47,.26],[.51,.22],[.55,.18],[.56,.19]],[[.56,.19],[.58,.24],[.56,.30],[.55,.33]],[[.55,.33],[.58,.40],[.54,.48],[.48,.51]],[[.48,.51],[.39,.55],[.31,.49],[.27,.39]]],5).slice(0,-1);
(async()=>{let b,ctx,r={status:'FAIL',checks:[],memory:[mem()],groups:0};try{A(mem()>=1100,'low RAM before browser');b=await launch();const q=await fresh(b,{viewport:{width:850,height:650}});ctx=q.c;const a=new Paint(q.p);await resize(a,420,320);
const guard=()=>A(mem()>=350,'low RAM during draw');
const P=async(k,pts)=>{guard();await a.shape('polygon',pts,C[k]);r.groups++};
const E=async(k,x,y,X,Y)=>{guard();await a.shape('ellipse',[[x,y],[X,Y]],C[k]);r.groups++};
const L=async(k,pts)=>{guard();await a.paintStroke(pts,C[k]);r.groups++};
const ck=async(k,p)=>{A.deepEqual((await a.pixel(p)).slice(0,3),C[k],k);r.checks.push(k)};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
await a.tool('fill');await a.color(C.paper);await q.p.mouse.click(...a.point(await a.box(),[.05,.05]));await ck('paper',[.05,.05]);
await E('moon',.11,.07,.87,.94);await E('shadow',.19,.82,.79,.90);
await P('ink',tail.filter((_,i)=>i%2===0));await E('ink',.31,.45,.69,.85);await E('ink',.27,.25,.56,.52);await P('ink',[[.275,.16],[.376,.28],[.29,.34]]);await P('ink',[[.557,.19],[.548,.34],[.468,.28]]);
await snap('cat-silhouette.png');await ck('ink',[.41,.38]);await ck('ink',[.51,.71]);await ck('moon',[.18,.44]);
r.memory.push(mem());
await P('shade',curve([[[.46,.53],[.39,.56],[.38,.63],[.39,.72]],[[.39,.72],[.41,.76],[.45,.79],[.48,.79]],[[.48,.79],[.46,.70],[.51,.62],[.46,.53]]],8).slice(0,-1));
await P('shade',curve([[[.57,.64],[.64,.66],[.67,.74],[.62,.79]],[[.62,.79],[.59,.82],[.55,.81],[.52,.80]],[[.52,.80],[.61,.76],[.61,.68],[.57,.64]]],7).slice(0,-1));
await P('pink',[[.295,.21],[.345,.28],[.308,.29]]);await P('pink',[[.539,.235],[.493,.281],[.536,.294]]);
await E('eye',.325,.357,.367,.405);await E('eye',.45,.357,.492,.405);
await E('ink',.346,.365,.36,.397);await E('ink',.457,.365,.471,.397);
await P('pink',[[.39,.426],[.423,.426],[.406,.448]]);
await L('light',curve([[[.406,.448],[.406,.475],[.383,.48],[.375,.466]],[[.406,.448],[.406,.475],[.431,.48],[.44,.466]]],9).slice(0,10));
await L('light',bezier([.406,.448],[.412,.478],[.433,.478],[.44,.466],12));
for(const [x,y,X,Y] of [[.34,.44,.22,.415],[.34,.46,.21,.465],[.47,.44,.58,.415],[.47,.46,.59,.465]])await L('shade',[[x,y],[X,Y]]);
await L('light',bezier([.36,.55],[.35,.64],[.35,.74],[.39,.81],15));
await L('shade',bezier([.73,.63],[.74,.69],[.71,.73],[.66,.74],13));
await ck('eye',[.335,.38]);await ck('pink',[.407,.432]);
await snap('cat-canvas.png');
// Read-only canvas snapshots are diagnostic evidence, not drawing or import.
const capture=async name=>fs.writeFileSync(name,Buffer.from((await a.c.evaluate(c=>c.toDataURL('image/png'))).split(',')[1],'base64'));
await capture('cat-intrinsic-before.png');r.saved=await savePNG(a,'cat-export.png');await capture('cat-intrinsic-after.png');r.status='PASS';r.memory.push(mem());
}catch(e){r.error=e.message;process.exitCode=1;if(ctx)try{await ctx.pages()[0].locator('canvas.main-canvas').screenshot({path:'cat-partial.png'})}catch{}}finally{fs.writeFileSync('cat-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(ctx)await ctx.close().catch(()=>{});if(b)await b.close().catch(()=>{});console.log('CLOSED')}})().catch(e=>{console.error(e.message);process.exitCode=1});
