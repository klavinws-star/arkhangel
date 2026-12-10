'use strict';
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),fs=require('fs'),os=require('os'),A=require('assert/strict');
const C={bg:[35,59,61],halo:[53,78,74],stem:[98,131,99],leaf:[70,111,85],leaflit:[138,159,108],dark:[135,62,70],petal:[208,111,108],rose:[238,157,139],light:[250,205,172],gold:[222,170,88],core:[108,66,54],cream:[255,230,179]};
const mem=()=>Math.round(os.freemem()/1048576);
function curve(segs){let arr=segs.flatMap((s,i)=>bezier(...s,9).slice(i?1:0)),out=[];for(const p of arr){if(!out.length||Math.hypot((p[0]-out.at(-1)[0])*480,(p[1]-out.at(-1)[1])*360)>5)out.push(p)}if(Math.hypot((out[0][0]-out.at(-1)[0])*480,(out[0][1]-out.at(-1)[1])*360)<5)out.pop();return out}
(async()=>{let b,c,r={status:'FAIL',groups:0,checks:[],memory:[mem()]};try{A(mem()>=1250);b=await launch();const q=await fresh(b,{viewport:{width:950,height:700}});c=q.c;const a=new Paint(q.p);await resize(a,480,360);const start=Date.now();
const guard=()=>{A(mem()>=500,'low RAM');A(Date.now()-start<180000,'time bound')};
const P=async(k,ps)=>{guard();await a.shape('polygon',ps,C[k]||k);r.groups++};
const E=async(k,x,y,X,Y)=>{guard();await a.shape('ellipse',[[x,y],[X,Y]],C[k]||k);r.groups++};
const L=async(k,ps,kind='brush')=>{guard();await a.paintStroke(ps,C[k]||k,kind);r.groups++};
const spray=async(k,ps,size=1,dwell=70)=>{guard();await a.guard();await q.p.locator('.tool[title="Airbrush"]').click();const opts=q.p.locator('.chooser-option:visible');A.equal(await opts.count(),3);await opts.nth(size).click();await a.color(C[k]||k);const box=await a.box();await q.p.mouse.move(...a.point(box,ps[0]));await q.p.mouse.down();try{for(const p of ps){await q.p.mouse.move(...a.point(box,p));await q.p.waitForTimeout(dwell)}}finally{await q.p.mouse.up()}r.groups++;await a.guard()};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
const cap=async n=>fs.writeFileSync(n,Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),[.04,.04]));
// Botanical poster: asymmetric poppy with a turned cup, diagonal stem and overlapping petals.
await L('stem',bezier([.53,.54],[.50,.68],[.57,.82],[.50,.96],40));
await P('leaf',curve([[[.52,.80],[.43,.73],[.25,.75],[.19,.67]],[[.19,.67],[.29,.87],[.43,.91],[.52,.80]]]));
await P('leaflit',curve([[[.19,.67],[.31,.76],[.41,.80],[.52,.80]],[[.52,.80],[.38,.83],[.27,.77],[.19,.67]]]));
await P('leaf',curve([[[.54,.87],[.64,.72],[.80,.73],[.86,.66]],[[.86,.66],[.82,.85],[.67,.88],[.54,.87]]]));
await L('leaflit',bezier([.55,.86],[.66,.82],[.78,.74],[.85,.68],23),'pen');
// Back petals first, light from upper left.
await P('dark',curve([[[.51,.49],[.36,.52],[.24,.43],[.20,.31]],[[.20,.31],[.17,.20],[.29,.13],[.38,.20]],[[.38,.20],[.43,.23],[.46,.32],[.51,.49]]]));
await P('petal',curve([[[.51,.49],[.32,.42],[.30,.26],[.34,.16]],[[.34,.16],[.40,.08],[.52,.11],[.57,.20]],[[.57,.20],[.61,.29],[.57,.39],[.51,.49]]]));
await P('rose',curve([[[.52,.47],[.48,.29],[.55,.14],[.66,.15]],[[.66,.15],[.77,.16],[.80,.28],[.72,.38]],[[.72,.38],[.65,.43],[.58,.46],[.52,.47]]]));
await P('dark',curve([[[.53,.51],[.65,.30],[.79,.27],[.84,.34]],[[.84,.34],[.89,.43],[.75,.56],[.63,.57]],[[.63,.57],[.58,.56],[.54,.54],[.53,.51]]]));
await P('petal',curve([[[.52,.50],[.64,.37],[.76,.32],[.82,.36]],[[.82,.36],[.81,.48],[.70,.57],[.58,.56]],[[.58,.56],[.55,.55],[.54,.52],[.52,.50]]]));
await E('core',.435,.38,.625,.53);
await E('gold',.462,.398,.596,.492);
// Foreground folded petal overlaps centre.
await P('rose',curve([[[.52,.48],[.41,.38],[.24,.37],[.23,.47]],[[.23,.47],[.25,.61],[.39,.65],[.51,.59]],[[.51,.59],[.58,.55],[.56,.52],[.52,.48]]]));
await P('petal',curve([[[.52,.48],[.62,.45],[.75,.48],[.72,.56]],[[.72,.56],[.67,.66],[.54,.66],[.48,.60]],[[.48,.60],[.46,.56],[.48,.51],[.52,.48]]]));
await snap('flower-before.png');r.memory.push(mem());console.log('READY');
// Textures are native airbrush marks. Review is supplied after visual inspection.
const until=Date.now()+65000;while(!fs.existsSync('flower-review.json')&&Date.now()<until){if(mem()<500)throw Error('low RAM review');await q.p.waitForTimeout(250)}
if(fs.existsSync('flower-review.json')){const plan=JSON.parse(fs.readFileSync('flower-review.json','utf8'));r.review=plan.note;for(const o of plan.operations){if(o.type==='spray')await spray(o.color,o.points,o.size,o.dwell);else if(o.type==='stroke')await L(o.color,o.points,o.kind);else if(o.type==='ellipse')await E(o.color,...o.points.flat());else if(o.type==='polygon')await P(o.color,o.points);else throw Error('operation')}}
else r.review='review timeout; no correction';
await snap('flower-after.png');await cap('flower-intrinsic-before.png');r.saved=await savePNG(a,'flower-export.png');await cap('flower-intrinsic-after.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-start;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'flower-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('flower-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})()