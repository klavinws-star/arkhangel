'use strict';
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),fs=require('fs'),os=require('os'),A=require('assert/strict');
const W=520,H=600,mem=()=>Math.round(os.freemem()/1048576);
const C={bg:[44,62,65],guide:[119,148,147],cloth:[43,68,77],clothlight:[70,99,105],hair:[51,42,42],hairmid:[79,57,51],hairlight:[111,77,59],shadow:[165,109,91],skin:[201,145,116],mid:[218,166,135],light:[233,185,151],glow:[240,197,164],warm:[213,151,121],rose:[168,100,91],lip:[151,83,81],lowerlip:[193,116,108],dark:[70,47,45],white:[211,197,179],iris:[76,103,92],black:[39,45,43],spark:[245,229,205]};
function curve(s){let out=[];for(const p of s.flatMap((v,i)=>bezier(...v,12).slice(i?1:0)))if(!out.length||Math.hypot((p[0]-out.at(-1)[0])*W,(p[1]-out.at(-1)[1])*H)>=5)out.push(p);if(out.length>2&&Math.hypot((out[0][0]-out.at(-1)[0])*W,(out[0][1]-out.at(-1)[1])*H)<5)out.pop();return out.length<=60?out:Array.from({length:60},(_,i)=>out[Math.floor(i*out.length/60)])}
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()]};try{A(mem()>=1250,'RAM gate');b=await launch();const q=await fresh(b,{viewport:{width:1000,height:850}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();
const g=()=>{A(mem()>=500,'RAM gate');A(Date.now()-t<210000,'deadline')};
const col=k=>C[k]||k;
const P=async(k,ps)=>{g();await a.shape('polygon',ps,col(k));r.groups++};
const V=async(k,s)=>P(k,curve(s));
const E=async(k,x,y,X,Y)=>{g();await a.shape('ellipse',[[x,y],[X,Y]],col(k));r.groups++};
const L=async(k,ps,kind='pen')=>{g();await a.paintStroke(ps,col(k),kind);r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
const cap=async n=>fs.writeFileSync(n,Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),[.04,.04]));
// Construction: cranial mass, jaw, centerline and facial landmarks. Then overpaint.
await E('guide',.25,.10,.75,.53);
await P('guide',[[.29,.34],[.71,.34],[.69,.55],[.62,.65],[.50,.71],[.38,.65],[.31,.55]]);
await L('bg',[[.50,.11],[.50,.71]]);for(const y of [.29,.40,.52,.60])await L('bg',[[.30,y],[.70,y]]);
await snap('portrait-construction.png');
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),[.04,.04]));
// Clean overpaint of entire construction using the native filled rectangle.
await a.shape('rect',[[.001,.001],[.999,.999]],C.bg);
await V('cloth',[[[.04,.998],[.05,.86],[.17,.82],[.36,.77]],[[.36,.77],[.45,.75],[.56,.75],[.65,.78]],[[.65,.78],[.83,.82],[.95,.85],[.97,.998]]]);
await P('clothlight',[[.06,.998],[.10,.88],[.35,.80],[.43,.88],[.36,.998]]);
await V('hair',[[[.24,.47],[.16,.27],[.22,.08],[.43,.065]],[[.43,.065],[.62,.025],[.79,.11],[.79,.31]],[[.79,.31],[.82,.48],[.73,.65],[.78,.82]],[[.78,.82],[.66,.86],[.57,.79],[.54,.71]],[[.54,.71],[.40,.74],[.32,.82],[.21,.82]],[[.21,.82],[.28,.70],[.16,.58],[.24,.47]]]);
await V('shadow',[[[.39,.59],[.39,.68],[.39,.73],[.33,.79]],[[.33,.79],[.39,.87],[.51,.91],[.65,.80]],[[.65,.80],[.59,.73],[.59,.67],[.61,.59]],[[.61,.59],[.55,.61],[.45,.61],[.39,.59]]]);
await P('skin',[[.39,.69],[.45,.74],[.53,.76],[.59,.71],[.61,.79],[.52,.85],[.41,.80],[.38,.77]]);
await E('shadow',.246,.39,.33,.54);await E('skin',.675,.39,.752,.54);
await V('skin',[[[.30,.27],[.30,.16],[.40,.12],[.50,.13]],[[.50,.13],[.65,.12],[.72,.21],[.71,.36]],[[.71,.36],[.72,.48],[.68,.56],[.62,.62]],[[.62,.62],[.57,.69],[.53,.71],[.49,.71]],[[.49,.71],[.43,.70],[.35,.63],[.32,.56]],[[.32,.56],[.28,.48],[.28,.36],[.30,.27]]]);
await V('shadow',[[[.59,.16],[.71,.19],[.71,.28],[.71,.36]],[[.71,.36],[.72,.47],[.68,.56],[.62,.62]],[[.62,.62],[.57,.69],[.53,.70],[.49,.71]],[[.49,.71],[.57,.66],[.61,.58],[.61,.49]],[[.61,.49],[.57,.38],[.63,.32],[.59,.16]]]);
await V('mid',[[[.33,.28],[.34,.19],[.42,.16],[.52,.18]],[[.52,.18],[.59,.22],[.58,.29],[.55,.34]],[[.55,.34],[.50,.38],[.48,.46],[.50,.52]],[[.50,.52],[.49,.59],[.52,.65],[.49,.68]],[[.49,.68],[.41,.67],[.34,.59],[.32,.49]],[[.32,.49],[.30,.40],[.31,.33],[.33,.28]]]);
await V('light',[[[.35,.27],[.36,.22],[.42,.20],[.48,.21]],[[.48,.21],[.53,.22],[.54,.26],[.51,.30]],[[.51,.30],[.47,.33],[.41,.33],[.36,.31]],[[.36,.31],[.34,.30],[.34,.29],[.35,.27]]]);
await V('light',[[[.34,.45],[.38,.42],[.44,.43],[.47,.46]],[[.47,.46],[.45,.52],[.43,.54],[.39,.54]],[[.39,.54],[.35,.52],[.33,.49],[.34,.45]]]);
await V('warm',[[[.56,.46],[.59,.43],[.64,.44],[.67,.47]],[[.67,.47],[.65,.52],[.62,.54],[.59,.53]],[[.59,.53],[.56,.52],[.55,.49],[.56,.46]]]);
await V('hair',[[[.27,.39],[.25,.26],[.25,.14],[.40,.10]],[[.40,.10],[.55,.05],[.70,.10],[.74,.22]],[[.74,.22],[.76,.30],[.73,.37],[.70,.42]],[[.70,.42],[.69,.32],[.67,.26],[.61,.22]],[[.61,.22],[.53,.29],[.42,.26],[.35,.30]],[[.35,.30],[.31,.34],[.30,.40],[.29,.45]],[[.29,.45],[.27,.43],[.27,.41],[.27,.39]]]);
await V('hairmid',[[[.28,.31],[.28,.19],[.36,.13],[.47,.12]],[[.47,.12],[.55,.10],[.61,.13],[.65,.17]],[[.65,.17],[.56,.22],[.43,.20],[.36,.25]],[[.36,.25],[.32,.28],[.30,.30],[.28,.31]]]);
await V('hairmid',[[[.66,.18],[.73,.22],[.74,.29],[.71,.35]],[[.71,.35],[.70,.28],[.67,.23],[.62,.21]],[[.62,.21],[.63,.20],[.65,.19],[.66,.18]]]);
// Eye sockets and lids; eye width ~.075 of canvas, interocular gap ~.08.
await V('warm',[[[.342,.383],[.37,.354],[.42,.355],[.46,.38]],[[.46,.38],[.45,.421],[.37,.432],[.342,.383]]]);
await V('shadow',[[[.545,.383],[.58,.35],[.63,.355],[.66,.383]],[[.66,.383],[.65,.42],[.58,.425],[.545,.383]]]);
for(const [x,y] of [[.35,.39],[.55,.39]]){
await V('dark',[[[x,y],[x+.024,y-.026],[x+.056,y-.026],[x+.087,y]],[[x+.087,y],[x+.063,y+.018],[x+.029,y+.02],[x,y]]]);
await V('white',[[[x+.006,y+.002],[x+.028,y-.018],[x+.056,y-.016],[x+.080,y+.001]],[[x+.080,y+.001],[x+.055,y+.014],[x+.027,y+.015],[x+.006,y+.002]]]);
await E('iris',x+.033,y-.015,x+.060,y+.015);await E('black',x+.040,y-.010,x+.054,y+.012);
await L('dark',bezier([x,y],[x+.023,y-.027],[x+.059,y-.026],[x+.087,y],16));
}
await V('hairmid',[[[.34,.35],[.37,.327],[.42,.326],[.46,.345]],[[.46,.345],[.42,.340],[.38,.342],[.34,.35]]]);
await V('hairmid',[[[.54,.344],[.58,.326],[.63,.33],[.67,.353]],[[.67,.353],[.62,.342],[.58,.34],[.54,.344]]]);
// Nose plane, underside and small nostrils, not outlined triangle.
await V('warm',[[[.51,.37],[.52,.42],[.55,.48],[.55,.51]],[[.55,.51],[.53,.53],[.49,.53],[.47,.51]],[[.47,.51],[.49,.47],[.50,.42],[.51,.37]]]);
await V('light',[[[.503,.393],[.501,.43],[.485,.477],[.489,.489]],[[.489,.489],[.502,.498],[.517,.49],[.516,.478]],[[.516,.478],[.515,.45],[.508,.42],[.503,.393]]]);
await E('rose',.473,.506,.495,.518);await E('rose',.527,.504,.548,.517);
await V('shadow',[[[.484,.526],[.497,.52],[.525,.521],[.538,.528]],[[.538,.528],[.525,.538],[.501,.539],[.484,.526]]]);
await V('lip',[[[.432,.585],[.456,.574],[.476,.564],[.493,.574]],[[.493,.574],[.509,.564],[.533,.575],[.56,.582]],[[.56,.582],[.53,.593],[.47,.593],[.432,.585]]]);
await V('lowerlip',[[[.435,.587],[.47,.59],[.53,.59],[.558,.584]],[[.558,.584],[.54,.612],[.47,.616],[.435,.587]]]);
await L('rose',bezier([.44,.585],[.48,.597],[.53,.593],[.554,.586],18));
await V('light',[[[.449,.642],[.472,.627],[.521,.626],[.54,.639]],[[.54,.639],[.52,.66],[.47,.66],[.449,.642]]]);
await snap('portrait-before.png');r.memory.push(mem());console.log('READY');
const until=Date.now()+65000;while(!fs.existsSync('portrait-review.json')&&Date.now()<until){if(mem()<500)throw Error('RAM review');await q.p.waitForTimeout(200)}
if(fs.existsSync('portrait-review.json')){const p=JSON.parse(fs.readFileSync('portrait-review.json','utf8'));r.review=p.note;r.corrections=p.operations.length;for(const o of p.operations){if(o.type==='stroke')await L(o.color,o.points,o.kind);else if(o.type==='polygon')await P(o.color,o.points);else if(o.type==='ellipse')await E(o.color,...o.points.flat());else throw Error('operation')}}
else r.review='no correction';
await snap('portrait-after.png');await cap('portrait-intrinsic-before.png');r.saved=await savePNG(a,'portrait-export.png');await cap('portrait-intrinsic-after.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'portrait-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('portrait-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})()