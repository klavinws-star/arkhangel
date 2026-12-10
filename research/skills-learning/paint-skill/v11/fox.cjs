'use strict';
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),fs=require('fs'),os=require('os'),A=require('assert/strict');
const C={bg:[44,65,66],halo:[57,79,77],dark:[92,54,46],rust:[157,79,48],orange:[192,105,58],warm:[215,133,72],light:[231,157,86],cream:[224,202,163],creamShadow:[181,158,132],creamLight:[242,220,183],ear:[104,65,59],black:[46,48,47],eye:[194,151,72],glint:[248,228,190],neck:[126,67,48]};
const mem=()=>Math.round(os.freemem()/1048576), W=480,H=400;
function curve(s){let out=[];for(const p of s.flatMap((v,i)=>bezier(...v,8).slice(i?1:0)))if(!out.length||Math.hypot((p[0]-out.at(-1)[0])*W,(p[1]-out.at(-1)[1])*H)>=5)out.push(p);if(out.length>2&&Math.hypot((out[0][0]-out.at(-1)[0])*W,(out[0][1]-out.at(-1)[1])*H)<5)out.pop();return out.length<=60?out:Array.from({length:60},(_,i)=>out[Math.floor(i*out.length/60)])}
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()]};try{A(mem()>=1250,'RAM gate');b=await launch();const q=await fresh(b,{viewport:{width:950,height:720}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();
const g=()=>{A(mem()>=500,'RAM gate');A(Date.now()-t<160000,'deadline')};
const col=k=>C[k]||k;
const P=async(k,ps)=>{g();await a.shape('polygon',ps,col(k));r.groups++};
const V=async(k,s)=>P(k,curve(s));
const E=async(k,x,y,X,Y)=>{g();await a.shape('ellipse',[[x,y],[X,Y]],col(k));r.groups++};
const L=async(k,ps,kind='pen')=>{g();await a.paintStroke(ps,col(k),kind);r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
const cap=async n=>fs.writeFileSync(n,Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),[.04,.04]));
await E('halo',.10,.08,.90,.96);
// Three-quarter fox, muzzle points to lower right. Broad neck first, then head and ears.
await P('dark',[[.31,.49],[.57,.48],[.64,.63],[.68,.73],[.72,.82],[.68,.80],[.74,.94],[.70,.92],[.72,.995],[.21,.995],[.24,.90],[.20,.91],[.27,.77],[.23,.79],[.30,.64]]);
await P('neck',[[.32,.53],[.55,.55],[.60,.70],[.64,.79],[.59,.77],[.67,.91],[.62,.90],[.63,.995],[.28,.995],[.31,.85],[.26,.87],[.31,.72]]);
await P('dark',[[.28,.44],[.21,.13],[.23,.10],[.40,.23],[.46,.39]]);
await P('rust',[[.29,.40],[.24,.15],[.39,.27],[.42,.39]]);
await P('ear',[[.30,.34],[.263,.19],[.365,.29],[.38,.36]]);
await P('dark',[[.52,.38],[.55,.11],[.58,.08],[.72,.29],[.69,.45]]);
await P('orange',[[.57,.34],[.58,.14],[.68,.30],[.66,.39]]);
await P('ear',[[.60,.32],[.592,.19],[.651,.30],[.642,.35]]);
await V('rust',[[[.29,.39],[.33,.27],[.45,.27],[.52,.29]],[[.52,.29],[.62,.28],[.70,.36],[.72,.46]],[[.72,.46],[.75,.52],[.81,.58],[.87,.61]],[[.87,.61],[.83,.68],[.74,.72],[.66,.71]],[[.66,.71],[.52,.78],[.37,.68],[.30,.60]],[[.30,.60],[.26,.56],[.25,.48],[.29,.39]]]);
await V('orange',[[[.31,.40],[.37,.30],[.45,.29],[.53,.31]],[[.53,.31],[.59,.32],[.65,.36],[.67,.43]],[[.67,.43],[.69,.51],[.64,.55],[.57,.58]],[[.57,.58],[.49,.62],[.40,.61],[.32,.55]],[[.32,.55],[.28,.50],[.29,.44],[.31,.40]]]);
await V('warm',[[[.33,.40],[.38,.33],[.44,.32],[.49,.34]],[[.49,.34],[.53,.38],[.54,.45],[.50,.49]],[[.50,.49],[.44,.51],[.37,.49],[.33,.46]],[[.33,.46],[.32,.44],[.32,.42],[.33,.40]]]);
await P('creamShadow',[[.35,.53],[.41,.57],[.47,.56],[.52,.53],[.57,.57],[.65,.57],[.70,.53],[.76,.58],[.85,.61],[.83,.66],[.75,.71],[.65,.73],[.56,.72],[.52,.77],[.46,.75],[.50,.84],[.45,.83],[.48,.91],[.40,.87],[.36,.96],[.34,.83],[.30,.85],[.36,.71],[.32,.65]]);
await P('cream',[[.35,.54],[.41,.58],[.47,.57],[.52,.54],[.57,.58],[.64,.60],[.70,.56],[.76,.60],[.83,.62],[.77,.67],[.67,.70],[.58,.68],[.52,.72],[.47,.70],[.47,.78],[.42,.76],[.43,.84],[.37,.79],[.35,.86],[.35,.76],[.32,.76],[.37,.66],[.34,.61]]);
await P('creamLight',[[.36,.56],[.41,.60],[.48,.59],[.54,.58],[.59,.61],[.66,.63],[.72,.60],[.80,.62],[.72,.65],[.63,.66],[.55,.63],[.49,.67],[.43,.64],[.38,.63]]);
// eye in dark socket and nose at tip.
await P('dark',[[.46,.42],[.51,.39],[.58,.405],[.62,.45],[.57,.49],[.51,.48]]);
await P('black',[[.48,.43],[.53,.415],[.58,.43],[.60,.45],[.56,.472],[.51,.46]]);
await E('eye',.524,.424,.566,.464);await E('black',.54,.426,.552,.464);
await P('black',[[.815,.59],[.865,.595],[.881,.615],[.854,.644],[.824,.635],[.805,.616]]);
await L('dark',[[.852,.643],[.82,.666],[.76,.684],[.71,.683]]);
await snap('fox-before.png');r.memory.push(mem());console.log('READY');
const until=Date.now()+65000;while(!fs.existsSync('fox-review.json')&&Date.now()<until){if(mem()<500)throw Error('RAM review');await q.p.waitForTimeout(200)}
if(fs.existsSync('fox-review.json')){const p=JSON.parse(fs.readFileSync('fox-review.json','utf8'));r.review=p.note;for(const o of p.operations){if(o.type==='stroke')await L(o.color,o.points,o.kind);else if(o.type==='polygon')await P(o.color,o.points);else if(o.type==='ellipse')await E(o.color,...o.points.flat());else throw Error('operation')}}
else r.review='no correction';
await snap('fox-after.png');await cap('fox-intrinsic-before.png');r.saved=await savePNG(a,'fox-export.png');await cap('fox-intrinsic-after.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'fox-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('fox-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})()