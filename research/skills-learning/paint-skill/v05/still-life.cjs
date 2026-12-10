'use strict';
// A fresh original still life. All painting is native JSPaint UI. No import or pixel writes.
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
const C={wall:[225,218,200],table:[173,146,117],shadow:[124,109,91],mug:[72,125,133],mugDark:[39,75,87],mugLight:[125,170,170],rim:[205,220,207],coffee:[86,57,43],apple:[178,58,50],appleDark:[104,40,44],appleLight:[224,110,66],stem:[91,66,42],leaf:[92,124,75],cream:[241,224,184]};
function curve(s,n=8){return s.flatMap((p,i)=>bezier(...p,n).slice(i?1:0))}
const apple=curve([[[.30,.52],[.23,.46],[.14,.52],[.145,.64]],[[.145,.64],[.145,.76],[.22,.84],[.28,.815]],[[.28,.815],[.31,.80],[.33,.84],[.37,.815]],[[.37,.815],[.44,.78],[.49,.62],[.43,.55]],[[.43,.55],[.39,.49],[.35,.49],[.30,.52]]],10).slice(0,-1);
const mug=curve([[[.48,.37],[.49,.49],[.49,.65],[.51,.73]],[[.51,.73],[.55,.80],[.71,.80],[.75,.73]],[[.75,.73],[.77,.62],[.77,.48],[.78,.37]],[[.78,.37],[.70,.30],[.56,.30],[.48,.37]]],10).slice(0,-1);
const handle=curve([[[.77,.43],[.91,.37],[.94,.49],[.90,.57]],[[.90,.57],[.88,.63],[.82,.66],[.76,.66]],[[.76,.66],[.76,.64],[.76,.61],[.77,.59]],[[.77,.59],[.83,.58],[.87,.55],[.87,.50]],[[.87,.50],[.87,.46],[.82,.46],[.77,.49]],[[.77,.49],[.77,.47],[.77,.45],[.77,.43]]],9).slice(0,-1);
(async()=>{let b,ctx,r={status:'FAIL',checks:[],groups:0};try{b=await launch();const q=await fresh(b);ctx=q.c;const a=new Paint(q.p);await resize(a,640,420);const start=Date.now();
const color=k=>Array.isArray(k)?k:C[k];
const sample=async(k,p)=>{A.deepEqual((await a.pixel(p)).slice(0,3),color(k),String(k));r.checks.push(String(k))};
const poly=async(k,p)=>{await a.shape('polygon',p,color(k));r.groups++};
const ell=async(k,x,y,X,Y)=>{await a.shape('ellipse',[[x,y],[X,Y]],color(k));r.groups++};
const rect=async(k,x,y,X,Y)=>{await a.shape('rect',[[x,y],[X,Y]],color(k));r.groups++};
const line=async(k,p)=>{await a.paintStroke(p,color(k));r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n});};
await a.tool('fill');await a.color(C.wall);await q.p.mouse.click(...a.point(await a.box(),[.05,.05]));await sample('wall',[.05,.05]);
await rect('table',.006,.64,.994,.994);
for(let i=0;i<5;i++){let t=(i+1)/5;await ell(mix(C.table,C.shadow,t*.7),.12+i*.024,.748+i*.009,.92-i*.036,.92-i*.014)}
await ell('shadow',.46,.75,.80,.83);
await poly('mugDark',handle);await poly('mug',mug);await sample('mug',[.62,.55]);
await ell('mugDark',.48,.292,.78,.438);await ell('rim',.487,.303,.773,.426);await ell('coffee',.505,.320,.755,.411);await sample('coffee',[.63,.365]);
await poly('apple',apple);await sample('apple',[.30,.66]);
await snap('still-life-stage1.png');console.log('STAGE1_READY');
// Continue with an explicit bounded review decision from this research turn.
const end=Date.now()+100000;while(!fs.existsSync('review-decision.json')&&Date.now()<end)await q.p.waitForTimeout(500);
A(fs.existsSync('review-decision.json'),'visual review decision timeout');const decision=JSON.parse(fs.readFileSync('review-decision.json','utf8'));A(decision.continue===true&&typeof decision.note==='string');r.review=decision.note;
const map=(pts,cx,cy,sx,sy,dx=0,dy=0)=>pts.map(([x,y])=>[cx+(x-cx)*sx+dx,cy+(y-cy)*sy+dy]);
// Layering: two shadow bands on mug's right, then an offset lit face.
for(let i=0;i<5;i++){let t=(i+1)/5;let p=map(mug,.63,.54,1-.10*t,.92-.09*t,-.014*t,.013);await poly(mix(C.mug,C.mugLight,t*.70),p)}
await ell('mugDark',.48,.292,.78,.438);await ell('rim',.487,.303,.773,.426);await ell('coffee',.505,.320,.755,.411);
await ell([117,83,56],.522,.352,.737,.407);
await line([216,225,211],bezier([.51,.326],[.55,.304],[.65,.301],[.70,.318],20));
await line([44,78,87],bezier([.77,.45],[.88,.42],[.91,.49],[.85,.56],18));
for(let i=0;i<4;i++){let t=(i+1)/4;await poly(mix(C.apple,C.appleDark,.12*t),map(apple,.30,.66,1-.015*t,1-.012*t,.002*t,.002*t))}
for(let i=0;i<7;i++){let t=(i+1)/7;await poly(mix(C.apple,C.appleLight,t),map(apple,.30,.65,1-.62*t,1-.53*t,-.043*t,-.027*t))}
await ell([242,158,103],.196,.556,.242,.603);
await poly('stem',[[.291,.53],[.30,.46],[.32,.447],[.323,.46],[.309,.53]]);
await poly('leaf',curve([[[.31,.48],[.35,.41],[.40,.41],[.43,.43]],[[.43,.43],[.39,.47],[.34,.49],[.31,.48]]],14).slice(0,-1));await line([154,157,92],bezier([.316,.477],[.35,.451],[.39,.44],[.423,.433],15));
await line([139,55,47],bezier([.249,.522],[.27,.535],[.305,.55],[.333,.526],18));
await a.tool('pen');await a.color([144,48,43]);
for(let i=0;i<7;i++){let y=.652+i*.016;await a.stroke(bezier([.415-i*.003,y],[.416-i*.005,y+.009],[.41-i*.007,y+.019],[.40-i*.007,y+.024],8));r.groups++}
await line([234,217,185],bezier([.52,.46],[.52,.53],[.524,.60],[.535,.66],20));
await line([54,99,110],bezier([.54,.745],[.59,.77],[.69,.77],[.73,.744],19));
await snap('still-life-stage2.png');r.saved=await savePNG(a,'still-life-export.png');r.ms=Date.now()-start;r.status='PASS';
}catch(e){r.error=e.message;process.exitCode=1;if(ctx)try{await ctx.pages()[0].locator('canvas.main-canvas').screenshot({path:'still-life-partial.png'})}catch{}}finally{if(ctx)await ctx.close();if(b)await b.close();fs.writeFileSync('still-life-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r))}})().catch(e=>{console.error(e.message);process.exitCode=1});
