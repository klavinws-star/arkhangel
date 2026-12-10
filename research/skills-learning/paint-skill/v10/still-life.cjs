'use strict';
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),fs=require('fs'),os=require('os'),A=require('assert/strict');
const mem=()=>Math.round(os.freemem()/1048576);
const C={bg:[44,51,54],table:[111,91,75],cloth:[157,125,101],fold:[122,92,76],foldlight:[189,153,119],cast:[79,68,61],contact:[58,52,48],pot:[63,97,102],shade:[43,70,78],bounce:[77,105,106],mid:[85,123,126],lit:[118,155,153],light:[153,178,168],rim:[178,194,176],inside:[36,60,65],fruit:[166,115,53],fruitdark:[115,75,43],fruitmid:[201,152,63],fruitlight:[230,186,92],fruitbright:[248,216,139],stem:[76,60,44]};
function curve(segs){let v=segs.flatMap((s,i)=>bezier(...s,11).slice(i?1:0)),out=[];for(const p of v){if(!out.length||Math.hypot((p[0]-out.at(-1)[0])*640,(p[1]-out.at(-1)[1])*440)>=5)out.push(p)}if(Math.hypot((out[0][0]-out.at(-1)[0])*640,(out[0][1]-out.at(-1)[1])*440)<5)out.pop();return out.length<=60?out:Array.from({length:60},(_,i)=>out[Math.floor(i*out.length/60)])}
(async()=>{let b,c,r={status:'FAIL',groups:0,checks:[],memory:[mem()]};try{A(mem()>=1250,'low RAM before browser');b=await launch();const q=await fresh(b,{viewport:{width:1000,height:800}});c=q.c;const a=new Paint(q.p);await resize(a,640,440);let t=Date.now();
const g=()=>{A(mem()>=500,'low RAM');A(Date.now()-t<190000,'time bound')};
const color=k=>C[k]||k;
const P=async(k,ps)=>{g();await a.shape('polygon',ps,color(k));r.groups++};
const V=async(k,segs)=>P(k,curve(segs));
const R=async(k,x,y,X,Y)=>{g();await a.shape('rect',[[x,y],[X,Y]],color(k));r.groups++};
const E=async(k,x,y,X,Y)=>{g();await a.shape('ellipse',[[x,y],[X,Y]],color(k));r.groups++};
const L=async(k,ps,kind='pen')=>{g();await a.paintStroke(ps,color(k),kind);r.groups++};
const spray=async(k,ps,size=1,dwell=22)=>{g();await a.guard();await q.p.locator('.tool[title="Airbrush"]').click();const o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),3);await o.nth(size).click();await a.color(color(k));const box=await a.box();await q.p.mouse.move(...a.point(box,ps[0]));await q.p.mouse.down();try{for(const p of ps){await q.p.mouse.move(...a.point(box,p));await q.p.waitForTimeout(dwell)}}finally{await q.p.mouse.up()}r.groups++;await a.guard()};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
const cap=async n=>fs.writeFileSync(n,Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),[.04,.04]));
await R('table',.005,.59,.995,.995);
// Linen drapes toward the lower left, dark furrows narrow at the table edge.
await P('cloth',[[.006,.67],[.29,.625],[.49,.66],[.68,.78],[.83,.995],[.006,.995]]);
await V('fold',[[[.006,.78],[.13,.77],[.23,.71],[.36,.71]],[[.36,.71],[.49,.74],[.51,.80],[.61,.88]],[[.61,.88],[.67,.95],[.71,.98],[.72,.995]],[[.72,.995],[.62,.995],[.56,.90],[.49,.84]],[[.49,.84],[.39,.75],[.23,.77],[.006,.83]]]);
await V('foldlight',[[[.006,.86],[.17,.82],[.29,.80],[.39,.81]],[[.39,.81],[.47,.84],[.52,.93],[.57,.995]],[[.57,.995],[.46,.96],[.41,.86],[.32,.85]],[[.32,.85],[.20,.84],[.11,.88],[.006,.91]]]);
await E('cast',.42,.77,.91,.89);await E('contact',.48,.78,.70,.85);
// Pot silhouette, asymmetrical tonal zones; light upper-left, no concentric rings.
await V('shade',[[[.49,.23],[.49,.32],[.49,.34],[.44,.40]],[[.44,.40],[.38,.46],[.40,.64],[.44,.72]],[[.44,.72],[.48,.83],[.67,.86],[.73,.73]],[[.73,.73],[.80,.60],[.78,.47],[.70,.39]],[[.70,.39],[.65,.34],[.65,.29],[.65,.23]],[[.65,.23],[.60,.20],[.54,.20],[.49,.23]]]);
await V('pot',[[[.49,.25],[.49,.34],[.47,.36],[.44,.41]],[[.44,.41],[.40,.47],[.41,.64],[.46,.72]],[[.46,.72],[.50,.80],[.60,.83],[.65,.80]],[[.65,.80],[.60,.73],[.67,.65],[.67,.54]],[[.67,.54],[.68,.46],[.62,.40],[.60,.35]],[[.60,.35],[.58,.29],[.59,.26],[.59,.25]],[[.59,.25],[.55,.23],[.51,.23],[.49,.25]]]);
await V('mid',[[[.50,.25],[.50,.34],[.47,.40],[.44,.45]],[[.44,.45],[.42,.53],[.43,.64],[.46,.70]],[[.46,.70],[.50,.76],[.54,.78],[.57,.78]],[[.57,.78],[.54,.68],[.58,.58],[.59,.49]],[[.59,.49],[.60,.42],[.55,.39],[.55,.32]],[[.55,.32],[.54,.28],[.55,.25],[.55,.24]],[[.55,.24],[.53,.24],[.51,.24],[.50,.25]]]);
await V('lit',[[[.506,.28],[.506,.37],[.46,.43],[.452,.49]],[[.452,.49],[.435,.56],[.447,.64],[.478,.70]],[[.478,.70],[.49,.71],[.50,.72],[.51,.72]],[[.51,.72],[.485,.64],[.50,.53],[.523,.47]],[[.523,.47],[.54,.42],[.53,.36],[.53,.30]],[[.53,.30],[.53,.28],[.52,.28],[.506,.28]]]);
await V('bounce',[[[.70,.44],[.75,.51],[.75,.64],[.71,.72]],[[.71,.72],[.68,.77],[.65,.80],[.61,.81]],[[.61,.81],[.66,.77],[.70,.70],[.71,.63]],[[.71,.63],[.72,.54],[.70,.49],[.70,.44]]]);
await E('rim',.481,.19,.657,.285);await E('inside',.493,.205,.645,.264);await E('pot',.504,.235,.632,.263);
await L('light',bezier([.494,.234],[.52,.205],[.59,.20],[.62,.22],24),'brush');
// Pear to foreground, occludes pot. Shape shadow and reflected warm light.
await E('cast',.17,.82,.53,.90);await E('contact',.23,.83,.40,.875);
await V('fruitdark',[[[.29,.49],[.25,.48],[.24,.55],[.23,.61]],[[.23,.61],[.20,.66],[.15,.70],[.17,.77]],[[.17,.77],[.18,.85],[.27,.88],[.34,.86]],[[.34,.86],[.42,.85],[.44,.79],[.42,.73]],[[.42,.73],[.40,.65],[.35,.61],[.35,.55]],[[.35,.55],[.34,.50],[.32,.49],[.29,.49]]]);
await V('fruit',[[[.29,.50],[.25,.50],[.25,.56],[.235,.62]],[[.235,.62],[.20,.67],[.17,.71],[.18,.77]],[[.18,.77],[.19,.84],[.27,.85],[.33,.84]],[[.33,.84],[.36,.80],[.36,.75],[.35,.71]],[[.35,.71],[.33,.65],[.33,.58],[.32,.54]],[[.32,.54],[.31,.51],[.30,.50],[.29,.50]]]);
await V('fruitmid',[[[.28,.53],[.255,.53],[.26,.60],[.235,.65]],[[.235,.65],[.20,.70],[.19,.75],[.21,.79]],[[.21,.79],[.24,.83],[.29,.83],[.31,.81]],[[.31,.81],[.32,.75],[.30,.70],[.30,.64]],[[.30,.64],[.31,.59],[.30,.55],[.28,.53]]]);
await V('fruitlight',[[[.255,.64],[.229,.66],[.205,.71],[.215,.75]],[[.215,.75],[.225,.78],[.252,.79],[.264,.76]],[[.264,.76],[.273,.72],[.265,.68],[.255,.64]]]);
await L('stem',bezier([.294,.514],[.295,.48],[.32,.45],[.327,.445],16),'brush');
await V([146,104,57],[[[.39,.71],[.415,.77],[.396,.82],[.355,.84]],[[.355,.84],[.377,.81],[.389,.77],[.39,.71]]]);
await snap('still-before.png');r.memory.push(mem());console.log('READY');
const until=Date.now()+65000;while(!fs.existsSync('still-review.json')&&Date.now()<until){if(mem()<500)throw Error('low RAM review');await q.p.waitForTimeout(250)}
if(fs.existsSync('still-review.json')){const plan=JSON.parse(fs.readFileSync('still-review.json','utf8'));r.review=plan.note;for(const o of plan.operations){if(o.type==='spray')await spray(o.color,o.points,o.size,o.dwell);else if(o.type==='stroke')await L(o.color,o.points,o.kind);else if(o.type==='ellipse')await E(o.color,...o.points.flat());else if(o.type==='polygon')await P(o.color,o.points);else throw Error('operation')}}
else r.review='review timeout; no correction';
await snap('still-after.png');await cap('still-intrinsic-before.png');r.saved=await savePNG(a,'still-export.png');await cap('still-intrinsic-after.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'still-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('still-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})()