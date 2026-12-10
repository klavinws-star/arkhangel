'use strict';
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),fs=require('fs'),os=require('os'),A=require('assert/strict');
const C={sky:[157,178,180],cloud:[220,218,191],cloud2:[181,193,184],far:[130,156,160],mid:[91,128,138],water:[100,142,148],deep:[72,112,123],ripple:[157,181,173],shore:[49,79,72],grass:[77,110,85],wood:[168,111,75],shadow:[111,78,59],roof:[56,76,79],rooflit:[121,138,130],window:[249,211,137],tree:[35,65,58],tree2:[58,89,71],tree3:[92,120,87],path:[159,149,112]};
const mem=()=>Math.round(os.freemem()/1048576);
function cur(s){let out=[];for(const p of s.flatMap((v,i)=>bezier(...v,12).slice(i?1:0)))if(!out.length||Math.hypot((p[0]-out.at(-1)[0])*640,(p[1]-out.at(-1)[1])*420)>5)out.push(p);return out}
(async()=>{let b,c,r={status:'FAIL',groups:0,checks:[],memory:[mem()]};try{A(mem()>=1250);b=await launch();const q=await fresh(b,{viewport:{width:1000,height:760}});c=q.c;const a=new Paint(q.p);await resize(a,640,420);const start=Date.now();
const g=()=>{A(mem()>=500,'low RAM');A(Date.now()-start<180000,'time bound')};
const P=async(k,ps)=>{g();await a.shape('polygon',ps,C[k]||k);r.groups++};
const R=async(k,x,y,X,Y)=>{g();await a.shape('rect',[[x,y],[X,Y]],C[k]||k);r.groups++};
const L=async(k,ps,kind='pen')=>{g();await a.paintStroke(ps,C[k]||k,kind);r.groups++};
const spray=async(k,ps,size=2,dwell=70)=>{g();await a.guard();await q.p.locator('.tool[title="Airbrush"]').click();const o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),3);await o.nth(size).click();await a.color(C[k]||k);const box=await a.box();await q.p.mouse.move(...a.point(box,ps[0]));await q.p.mouse.down();try{for(const p of ps){await q.p.mouse.move(...a.point(box,p));await q.p.waitForTimeout(dwell)}}finally{await q.p.mouse.up()}r.groups++;await a.guard()};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
const cap=async n=>fs.writeFileSync(n,Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));
await a.tool('fill');await a.color(C.sky);await q.p.mouse.click(...a.point(await a.box(),[.04,.04]));
await P('cloud2',[[.04,.23],...cur([[[.04,.23],[.12,.24],[.14,.16],[.21,.17]],[[.21,.17],[.24,.10],[.33,.16],[.36,.19]],[[.36,.19],[.42,.19],[.49,.24],[.54,.25]]]).slice(1),[.47,.27],[.25,.26],[.08,.27]]);
await P('cloud',[[.06,.22],...cur([[[.06,.22],[.14,.23],[.17,.14],[.22,.16]],[[.22,.16],[.25,.10],[.32,.15],[.35,.18]],[[.35,.18],[.43,.19],[.46,.21],[.51,.23]]]).slice(1),[.42,.24],[.25,.22],[.12,.25]]);
await spray([196,204,187],Array.from({length:28},(_,i)=>[.08+i*.014,.248-.008*Math.sin(i*.45)]),2,35);
await P('far',[[.005,.51],[.08,.46],[.16,.41],[.22,.30],[.29,.24],[.32,.29],[.39,.31],[.46,.41],[.51,.42],[.61,.31],[.67,.27],[.72,.34],[.79,.35],[.88,.43],[.995,.48],[.995,.62],[.005,.62]]);
await P([182,194,184],[[.22,.30],[.29,.24],[.32,.29],[.39,.31],[.36,.33],[.32,.31],[.30,.35],[.275,.29],[.24,.34]]);
await P([165,181,176],[[.61,.31],[.67,.27],[.72,.34],[.70,.35],[.67,.32],[.65,.34],[.63,.32]]);
await P('mid',[[.005,.55],[.13,.49],[.19,.47],[.25,.43],[.32,.49],[.42,.54],[.52,.51],[.59,.43],[.67,.40],[.72,.46],[.82,.48],[.90,.47],[.995,.54],[.995,.62],[.005,.62]]);
await R('water',.005,.60,.995,.995);
await P('deep',[[.005,.60],[.17,.60],[.25,.63],[.39,.62],[.55,.65],[.67,.63],[.80,.65],[.995,.60],[.995,.68],[.82,.71],[.68,.67],[.52,.72],[.34,.68],[.18,.72],[.005,.66]]);
for(const [x,y,w] of [[.63,.735,.15],[.83,.80,.20],[.59,.85,.13],[.79,.92,.16]])await L('ripple',[[x-w/2,y],[x+w/2,y]],'brush');
await P('shore',[[.005,.65],...cur([[[.005,.65],[.14,.59],[.26,.62],[.35,.67]],[[.35,.67],[.45,.73],[.42,.81],[.56,.90]],[[.56,.90],[.59,.95],[.63,.98],[.65,.995]]]).slice(1),[.005,.995]]);
await P('grass',[[.005,.67],[.15,.62],[.24,.64],[.34,.69],[.40,.75],[.37,.78],[.28,.72],[.14,.71],[.005,.77]]);
await P('path',[[.22,.75],[.27,.75],[.31,.80],[.36,.84],[.40,.91],[.48,.995],[.38,.995],[.33,.91],[.29,.86],[.26,.81]]);
await P('wood',[[.18,.54],[.35,.54],[.35,.75],[.18,.75]]);
await P('shadow',[[.35,.54],[.43,.50],[.43,.71],[.35,.75]]);
await R('shadow',.386,.40,.405,.53);
await P('rooflit',[[.15,.55],[.265,.405],[.343,.375],[.46,.50],[.35,.55]]);
await P('roof',[[.15,.55],[.265,.405],[.375,.55]]);
await R('shadow',.199,.585,.247,.666);await R('window',.205,.594,.241,.659);
await R('shadow',.285,.585,.333,.666);await R('window',.291,.594,.327,.659);
await R('shadow',.258,.64,.278,.75);
for(const y of [.57,.68,.71,.735])await L([132,89,61],[[.183,y],[.348,y]]);
await L('shadow',[[.222,.594],[.222,.659]]);await L('shadow',[[.308,.594],[.308,.659]]);
await P('window',[[.37,.58],[.405,.56],[.405,.62],[.37,.642]]);
await spray([188,139,92],[[.19,.575],[.235,.575],[.28,.575],[.32,.575],[.33,.69]],1,70);
async function tree(x,y,h,w){const t=y-h;const ps=[[x,t],[x+w*.1,t+h*.17],[x+w*.38,t+h*.28],[x+w*.19,t+h*.30],[x+w*.62,t+h*.44],[x+w*.4,t+h*.43],[x+w*.87,t+h*.61],[x+w*.54,t+h*.58],[x+w,t+h*.79],[x+w*.36,t+h*.72],[x+w*.13,y],[x-w*.1,y],[x-w*.12,t+h*.77],[x-w*.92,t+h*.87],[x-w*.55,t+h*.67],[x-w*.77,t+h*.70],[x-w*.33,t+h*.49],[x-w*.52,t+h*.53],[x-w*.18,t+h*.28]];await P('tree',ps);await spray('tree2',Array.from({length:13},(_,i)=>[x-w*.16+Math.sin(i*1.7)*w*.19,t+h*(.25+i*.045)]),1,75);await spray('tree3',Array.from({length:8},(_,i)=>[x-w*.27+Math.sin(i*1.3)*w*.2,t+h*(.34+i*.063)]),0,65)}
await tree(.085,.91,.72,.07);await tree(.465,.91,.38,.054);
await spray([105,128,91],Array.from({length:21},(_,i)=>[.07+i*.015,.78+.025*Math.sin(i*.65)]),1,45);
await snap('house-before.png');r.memory.push(mem());console.log('READY');
const until=Date.now()+65000;while(!fs.existsSync('house-review.json')&&Date.now()<until){if(mem()<500)throw Error('low RAM review');await q.p.waitForTimeout(300)}
if(fs.existsSync('house-review.json')){const plan=JSON.parse(fs.readFileSync('house-review.json','utf8'));r.review=plan.note;for(const o of plan.operations){if(o.type==='spray')await spray(o.color,o.points,o.size,o.dwell);else if(o.type==='stroke')await L(o.color,o.points,o.kind);else if(o.type==='polygon')await P(o.color,o.points);else throw Error('operation')}}
else r.review='review timeout; no correction';
await snap('house-after.png');await cap('house-intrinsic-before.png');r.saved=await savePNG(a,'house-export.png');await cap('house-intrinsic-after.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-start;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'house-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('house-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})()