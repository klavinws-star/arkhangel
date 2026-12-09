const {launch,fresh,resize,savePNG}=require('./session.cjs'),{Paint,bezier}=require('./adapter.cjs'),A=require('node:assert/strict'),fs=require('node:fs');
const C={sky:[34,55,83],haze:[81,104,126],rose:[176,132,127],gold:[245,207,145],far:[94,120,139],mount:[49,78,101],snow:[213,222,219],shadow:[142,167,178],lake:[42,89,108],water:[75,123,136],shore:[30,62,69],pine:[24,55,62],pineLight:[55,94,91],wood:[130,84,66],woodDark:[83,55,49],roof:[46,60,67],glow:[255,190,103],window:[252,224,153],white:[233,233,218]};
(async()=>{let b=await launch(),r={status:'FAIL',checks:[],shapes:0},ctx;try{const q=await fresh(b);ctx=q.c;const p=q.p,a=new Paint(p);await resize(a,880,520);let t=Date.now();
const poly=async(k,pts,seed)=>{await a.shape('polygon',pts,C[k]);r.shapes++;if(seed){A.deepEqual((await a.pixel(seed)).slice(0,3),C[k],k+' sample');r.checks.push(k)}};
const rect=async(k,x,y,X,Y,seed)=>{await a.shape('rect',[[x,y],[X,Y]],C[k]);r.shapes++;if(seed){A.deepEqual((await a.pixel(seed)).slice(0,3),C[k]);r.checks.push(k)}};
const ell=async(k,x,y,X,Y,seed)=>{await a.shape('ellipse',[[x,y],[X,Y]],C[k]);r.shapes++;if(seed){A.deepEqual((await a.pixel(seed)).slice(0,3),C[k]);r.checks.push(k)}};
const stroke=async(k,pts)=>a.paintStroke(pts,C[k]);
await a.tool('fill');await a.color(C.sky);await p.mouse.click(...a.point(await a.box(),[.05,.05]));a.actions++;
if(!(await a.pixel([.05,.05])).slice(0,3).every((v,i)=>v===C.sky[i])){await p.mouse.click(...a.point(await a.box(),[.05,.05]))}
A.deepEqual((await a.pixel([.05,.05])).slice(0,3),C.sky);r.checks.push('sky');
await rect('haze',.006,.26,.994,.58,[.1,.3]);await rect('rose',.006,.43,.994,.61,[.1,.46]);
await ell('gold',.73,.19,.82,.342,[.775,.265]);
await poly('far',[[.006,.57],[.11,.36],[.18,.41],[.31,.24],[.44,.43],[.55,.29],[.67,.43],[.78,.34],[.994,.55],[.994,.66],[.006,.66]],[.33,.42]);
await poly('mount',[[.006,.59],[.19,.25],[.25,.32],[.36,.16],[.52,.40],[.63,.24],[.80,.49],[.994,.57],[.994,.67],[.006,.67]],[.37,.37]);
await poly('snow',[[.25,.32],[.36,.16],[.45,.29],[.39,.27],[.36,.32],[.33,.27],[.29,.34]],[.36,.22]);
await poly('shadow',[[.36,.16],[.45,.29],[.39,.27],[.36,.32]],[.39,.257]);
await poly('snow',[[.55,.35],[.63,.24],[.72,.38],[.65,.34],[.63,.37],[.61,.32]],[.63,.28]);
await rect('lake',.006,.59,.994,.994,[.50,.80]);
await poly('water',[[.006,.62],[.25,.605],[.48,.626],[.78,.607],[.994,.63],[.994,.65],[.006,.65]],[.5,.638]);
for(const [x,y,w] of [[.78,.65,.085],[.76,.70,.06],[.81,.75,.10],[.73,.80,.045],[.80,.87,.075]])await poly('gold',[[x-w/2,y],[x+w/2,y],[x+w*.36,y+.007],[x-w*.44,y+.007]]);
for(const [x,y,w] of [[.40,.68,.10],[.60,.72,.07],[.52,.79,.18],[.58,.91,.12],[.88,.94,.10],[.42,.96,.07]])await poly('water',[[x-w/2,y],[x+w/2,y],[x+w*.4,y+.008],[x-w*.4,y+.008]]);
await poly('shore',[[.006,.68],[.17,.64],[.32,.68],[.42,.78],[.51,.91],[.65,.994],[.006,.994]],[.1,.9]);
await poly('pineLight',[[.006,.70],[.17,.65],[.32,.69],[.40,.78],[.19,.77],[.006,.84]],[.12,.73]);
await poly('shadow',[[.13,.77],[.24,.74],[.33,.76],[.41,.84],[.45,.91],[.32,.86],[.25,.79],[.13,.81]],[.30,.78]);
await poly('wood',[[.13,.61],[.28,.61],[.28,.76],[.13,.76]],[.2,.69]);
await poly('woodDark',[[.28,.61],[.34,.57],[.34,.72],[.28,.76]],[.31,.68]);
await poly('roof',[[.10,.62],[.20,.49],[.31,.62]],[.20,.57]);
await poly('roof',[[.20,.49],[.26,.46],[.37,.58],[.31,.62]],[.28,.53]);
await poly('snow',[[.10,.62],[.20,.49],[.26,.46],[.37,.58],[.34,.58],[.26,.49],[.20,.52],[.13,.62]],[.20,.51]);
await rect('glow',.151,.65,.18,.701,[.166,.675]);await rect('glow',.224,.65,.253,.701,[.24,.675]);
await rect('woodDark',.19,.69,.214,.76,[.20,.73]);
await poly('window',[[.297,.641],[.321,.626],[.321,.667],[.297,.683]],[.31,.655]);
for(const x of [.165,.238]){await stroke('woodDark',[[x,.65],[x,.70]]);await stroke('woodDark',[[x-.014,.675],[x+.014,.675]])}
async function tree(x,y,h){let w=Math.min(h*.24,x-.008,.992-x);await rect('woodDark',x-w*.10,y-h*.13,x+w*.10,y);for(const [dy,ww] of [[.22,1],[.40,.84],[.59,.66]]){let cy=y-h*dy;await poly('pine',[[x,cy-h*.40],[x-w*ww,cy+h*.13],[x+w*ww,cy+h*.13]]);await poly('pineLight',[[x,cy-h*.40],[x-w*ww,cy+h*.13],[x,cy+h*.06]])}}
await tree(.055,.88,.57);await tree(.39,.90,.38);await tree(.095,.97,.30);
for(const [x,y] of [[.12,.10],[.24,.15],[.56,.09],[.65,.18],[.91,.13],[.86,.31]]){await stroke('white',[[x-.003,y],[x+.003,y]]);await stroke('white',[[x,y-.005],[x,y+.005]])}
await a.guard();r.status='PASS';r.ms=Date.now()-t;r.actions=a.actions;r.moves=a.moves;await a.c.screenshot({path:'alpine-canvas.png'});await p.screenshot({path:'alpine-ui.png'});
r.saved=await savePNG(a,'alpine-export.png');}catch(e){r.error=e.message;r.status='FAIL';process.exitCode=1}finally{if(ctx)await ctx.close();await b.close();fs.writeFileSync('alpine-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r))}})().catch(e=>{console.error(e.message);process.exitCode=1});
