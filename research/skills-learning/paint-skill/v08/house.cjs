'use strict';
// Original lakeside control study: poster-like tonal composition, native JSPaint UI.
const {Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os');
const mem=()=>Math.round(os.freemem()/1048576);
const C={sky:[207,204,182],cloud:[231,218,191],cloudShade:[193,193,178],far:[156,166,163],mid:[109,139,145],near:[75,115,126],water:[116,151,154],reflection:[91,128,135],ripple:[181,190,177],shore:[49,79,79],grass:[90,117,101],path:[174,160,124],wall:[184,124,80],side:[111,83,67],roof:[56,76,80],rooflit:[128,139,131],window:[252,215,145],tree:[36,64,63],treeLight:[64,92,81],wood:[100,76,60]};
(async()=>{let b,ctx,r={status:'FAIL',checks:[],groups:0,memory:[mem()]};try{A(mem()>=1250,'low RAM before browser');b=await launch();const q=await fresh(b,{viewport:{width:950,height:700}});ctx=q.c;const a=new Paint(q.p);await resize(a,520,340);let t=Date.now();
const g=()=>{A(mem()>=500,'low RAM between marks');A(Date.now()-t<125000,'drawing deadline between marks')};
const P=async(k,ps)=>{g();await a.shape('polygon',ps,C[k]);r.groups++};
const E=async(k,x,y,X,Y)=>{g();await a.shape('ellipse',[[x,y],[X,Y]],C[k]);r.groups++};
const R=async(k,x,y,X,Y)=>{g();await a.shape('rect',[[x,y],[X,Y]],C[k]);r.groups++};
const L=async(k,ps)=>{g();await a.paintStroke(ps,C[k]);r.groups++};
const ck=async(k,p)=>{A.deepEqual((await a.pixel(p)).slice(0,3),C[k],k);r.checks.push(k)};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
const capture=async n=>fs.writeFileSync(n,Buffer.from((await a.c.evaluate(c=>c.toDataURL('image/png'))).split(',')[1],'base64'));
await a.tool('fill');await a.color(C.sky);await q.p.mouse.click(...a.point(await a.box(),[.05,.05]));
// Long asymmetric clouds; their values stay close to the sky.
await P('cloud',[[.06,.20],[.14,.18],[.20,.135],[.28,.15],[.35,.20],[.48,.21],[.40,.24],[.24,.235],[.14,.25],[.06,.23]]);
await P('cloud',[[.57,.14],[.65,.115],[.69,.075],[.76,.10],[.84,.15],[.96,.17],[.91,.20],[.74,.19],[.62,.175]]);
await P('cloudShade',[[.06,.23],[.14,.25],[.24,.235],[.40,.24],[.48,.21],[.40,.255],[.24,.26],[.14,.265]]);
// Broken mountain ridge with flatter sections and smaller peaks, not identical triangles.
await P('far',[[.006,.49],[.09,.42],[.17,.39],[.25,.25],[.30,.22],[.36,.29],[.40,.28],[.48,.37],[.52,.40],[.61,.34],[.65,.35],[.71,.30],[.79,.37],[.88,.41],[.994,.47],[.994,.62],[.006,.62]]);
await P('mid',[[.006,.55],[.11,.48],[.19,.47],[.27,.39],[.37,.46],[.46,.51],[.56,.48],[.65,.39],[.70,.41],[.77,.47],[.86,.46],[.994,.54],[.994,.63],[.006,.63]]);
await P('near',[[.006,.61],[.12,.54],[.23,.57],[.31,.53],[.43,.57],[.53,.56],[.62,.52],[.73,.54],[.80,.58],[.90,.55],[.994,.59],[.994,.63],[.006,.63]]);
await R('water',.006,.62,.994,.994);
// Reflected dark masses directly underneath land, broken by horizontal water lines.
await P('reflection',[[.006,.621],[.23,.62],[.31,.65],[.42,.64],[.53,.65],[.63,.65],[.72,.64],[.81,.66],[.90,.65],[.994,.63],[.994,.70],[.81,.73],[.66,.69],[.54,.72],[.43,.69],[.31,.73],[.006,.69]]);
await P('ripple',[[.54,.754],[.68,.754],[.66,.76],[.55,.76]]);
await P('ripple',[[.75,.84],[.94,.84],[.91,.848],[.77,.848]]);
await P('ripple',[[.49,.92],[.65,.92],[.63,.928],[.50,.928]]);
await P('shore',[[.006,.67],[.13,.625],[.25,.64],[.36,.69],[.42,.74],[.45,.83],[.53,.92],[.60,.994],[.006,.994]]);
await P('grass',[[.006,.70],[.13,.65],[.24,.665],[.34,.71],[.38,.75],[.30,.76],[.22,.72],[.10,.74],[.006,.78]]);
await P('path',[[.25,.75],[.30,.75],[.32,.82],[.40,.90],[.45,.994],[.36,.994],[.33,.91],[.27,.82]]);
await ck('water',[.87,.90]);await ck('sky',[.05,.05]);await snap('house-stage1.png');r.memory.push(mem());
await P('side',[[.20,.75],[.40,.75],[.46,.80],[.27,.82]]);
await P('wall',[[.195,.56],[.355,.56],[.355,.76],[.195,.76]]);
await P('side',[[.355,.56],[.415,.52],[.415,.71],[.355,.76]]);
await R('wood',.371,.40,.39,.53);
await P('rooflit',[[.17,.565],[.268,.43],[.339,.39],[.44,.515],[.355,.57]]);
await P('roof',[[.17,.565],[.268,.43],[.37,.565]]);
await R('wood',.214,.60,.253,.674);await R('window',.219,.607,.248,.667);
await R('wood',.296,.60,.335,.674);await R('window',.301,.607,.33,.667);
await R('wood',.263,.655,.285,.76);
await P('window',[[.37,.603],[.40,.583],[.40,.64],[.37,.66]]);
await L('wood',[[.233,.607],[.233,.667]]);await L('wood',[[.315,.607],[.315,.667]]);
// Two distinct tree silhouettes, not cloned rows of triangles.
await P('tree',[[.080,.22],[.093,.34],[.127,.38],[.106,.39],[.143,.47],[.115,.46],[.163,.58],[.12,.56],[.177,.70],[.116,.66],[.10,.90],[.079,.90],[.073,.69],[.023,.73],[.047,.62],[.008,.64],[.047,.53],[.018,.55],[.059,.44],[.04,.45],[.075,.34]]);
await P('treeLight',[[.080,.25],[.073,.39],[.04,.45],[.059,.44],[.018,.55],[.047,.53],[.008,.64],[.047,.62],[.023,.73],[.073,.69],[.079,.90]]);
await P('tree',[[.464,.56],[.48,.64],[.507,.68],[.487,.685],[.528,.755],[.49,.745],[.515,.824],[.477,.80],[.47,.91],[.46,.91],[.455,.80],[.423,.84],[.44,.75],[.421,.766],[.447,.68]]);
await ck('window',[.38,.622]);await ck('wall',[.28,.58]);await ck('tree',[.09,.58]);
await snap('house-canvas.png');await capture('house-intrinsic-before.png');r.saved=await savePNG(a,'house-export.png');await capture('house-intrinsic-after.png');r.status='PASS';r.ms=Date.now()-t;r.memory.push(mem());
}catch(e){r.error=e.message;process.exitCode=1;if(ctx)try{await ctx.pages()[0].locator('canvas.main-canvas').screenshot({path:'house-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('house-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(ctx)await ctx.close().catch(()=>{});if(b)await b.close().catch(()=>{});console.log('CLOSED')}})().catch(e=>{console.error(e.message);process.exitCode=1});
