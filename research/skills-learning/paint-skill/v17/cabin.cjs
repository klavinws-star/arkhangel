'use strict';
const A=require('node:assert/strict'),fs=require('fs'),os=require('os'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=540,H=400,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function ds(p,a,b){let dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;let t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;return dist(p,[a[0]+t*dx,a[1]+t*dy])}
// Independent de Casteljau subdivision, inspired by AGG adaptive Bezier article.
// Limit error against finite segment, also cap chord length. Not AGG's full cusp algorithm.
function cubic(a,b,c,d,eps=1.6,max=24){let out=[a];function f(a,b,c,d,n){if(n>=10||(Math.max(ds(b,a,d),ds(c,a,d))<=eps&&dist(a,d)<=max)){out.push(d);return}let ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),abc=mid(ab,bc),bcd=mid(bc,cd),m=mid(abc,bcd);f(a,ab,abc,m,n+1);f(m,bcd,cd,d,n+1)}f(a,b,c,d,0);return out}
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()],curveCounts:[],spray:[],corrections:0};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:850,height:650}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+220000;
const C={sky:[67,89,116],haze:[81,103,127],far:[65,87,108],forest:[48,70,89],near:[34,55,69],snow:[137,162,183],snowlight:[166,185,201],snowshade:[104,132,161],soft:[151,174,191],roof:[159,180,198],rooflit:[188,203,214],roofshade:[120,149,175],eave:[42,48,55],wall:[86,62,54],side:[61,49,48],wood:[108,77,59],grain:[124,87,62],joint:[66,48,44],frame:[45,39,39],amber:[197,118,63],gold:[245,181,99],light:[255,220,149],warm:[174,171,166],warm2:[196,183,165],warm3:[219,192,156],tree:[28,48,58],branch:[49,72,83],frost:[115,145,166]};
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const P=async(k,ps)=>{gate();A(ps.length>=3&&ps.length<=60);await a.shape('polygon',ps.map(pt),C[k]||k);r.groups++};
const L=async(k,ps,opt=0)=>{gate();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(C[k]||k);await a.stroke(ps.map(pt));r.groups++};
const B=async(k,curves,opt=0)=>{let ps=curves.flatMap((v,i)=>cubic(...v).slice(i?1:0));r.curveCounts.push(ps.length);await L(k,ps,opt)};
const E=async(k,x,y,X,Y)=>{gate();await a.shape('ellipse',[[x,y],[X,Y]].map(pt),C[k]||k);r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
const data=async()=>Uint8Array.from(await a.c.evaluate(e=>Array.from(e.getContext('2d').getImageData(0,0,e.width,e.height).data)));
await a.tool('fill');await a.color(C.sky);await q.p.mouse.click(...a.point(await a.box(),pt([20,20])));
// Restrained distant woods. Vary height, silhouette and contrast, no sky stripes.
await P('haze',[[3,168],[35,123],[64,150],[108,103],[138,140],[177,115],[216,159],[255,109],[300,153],[349,105],[394,147],[439,112],[487,155],[536,119],[536,300],[3,300]]);
function tree(x,y,w,h,k){return P(k,[[x,y],[x+w*.15,y+h*.27],[x+w*.08,y+h*.24],[x+w*.38,y+h*.49],[x+w*.22,y+h*.45],[x+w*.48,y+h*.70],[x+w*.28,y+h*.65],[x+w*.58,y+h*.91],[x+w*.14,y+h*.85],[x+w*.08,y+h],[x-w*.07,y+h],[x-w*.12,y+h*.83],[x-w*.55,y+h*.91],[x-w*.29,y+h*.65],[x-w*.43,y+h*.71],[x-w*.19,y+h*.45],[x-w*.31,y+h*.49],[x-w*.06,y+h*.23]].map(([a,b])=>[Math.max(3,Math.min(536,a)),b]))}
for(const v of [[55,88,48,180],[121,67,62,205],[170,110,45,158],[432,61,57,201],[484,91,46,177],[521,72,46,200]])await tree(...v,'far');
await P('snow',[[3,252],[71,244],[130,257],[202,246],[270,259],[350,242],[421,251],[484,239],[536,248],[536,397],[3,397]]);
await P('snowshade',[[3,345],[59,326],[113,331],[166,318],[226,335],[290,350],[365,345],[424,326],[486,343],[536,337],[536,397],[3,397]]);
await P('snowlight',[[4,357],[69,343],[131,356],[185,351],[245,365],[314,371],[386,360],[451,347],[536,356],[536,397],[4,397]]);
await B('soft',[[[13,350],[72,324],[105,350],[167,344]],[[167,344],[221,333],[244,373],[303,363]]],0);
await B('soft',[[[349,352],[392,354],[448,322],[525,350]]],0);
// Cabin base, grounding and local light pool, behind building.
await P('snowshade',[[156,286],[249,277],[362,290],[459,272],[490,291],[445,316],[362,329],[248,318],[150,304]]);
await P('warm',[[218,282],[293,279],[337,305],[315,327],[258,344],[197,324],[180,309]]);
await P('warm2',[[231,286],[289,286],[315,304],[296,318],[251,330],[211,315],[203,304]]);
await P('warm3',[[241,291],[280,291],[298,303],[282,313],[248,318],[225,307]]);
// Boundary guarded spray, read-only mask of actual warm tones and adjacent snow.
let before=await data();let mask=new Uint8Array(W*H);const allow=['warm','warm2','warm3','snowshade','snow','snowlight','soft'].map(k=>C[k]);
for(let y=270;y<365;y++)for(let x=155;x<360;x++){let i=y*W+x,j=i*4;mask[i]=allow.some(v=>v.every((z,k)=>before[j+k]===z))?1:0}
const safe=([x,y])=>{x=Math.round(x);y=Math.round(y);for(let j=-14;j<=14;j++)for(let i=-14;i<=14;i++){if(i*i+j*j<=196&&!mask[(y+j)*W+x+i])return false}return true};
async function spray(col,ps){gate();let line=[];for(let i=1;i<ps.length;i++){let p=ps[i-1],z=ps[i],n=Math.ceil(dist(p,z));for(let j=0;j<n;j++)line.push(p.map((v,k)=>v+(z[k]-v)*j/n))}line.push(ps.at(-1));if(!line.every(safe)){r.spray.push({status:'rejected',centres:line.length});return}
await q.p.locator('.tool[title="Airbrush"]').click();await q.p.locator('.chooser-option:visible').nth(2).click();await a.color(col);let box=await a.box();await q.p.mouse.move(...a.point(box,pt(line[0])));await q.p.mouse.down();try{for(let i=0;i<line.length;i+=3){await q.p.mouse.move(...a.point(box,pt(line[i])));await q.p.waitForTimeout(22)}await q.p.mouse.move(...a.point(box,pt(line.at(-1))))}finally{await q.p.mouse.up()}r.groups++;r.spray.push({status:'applied',centres:line.length});await a.guard()}
await spray([185,177,166],cubic([199,313],[223,342],[291,340],[320,316]));await spray([206,188,162],cubic([219,307],[245,327],[277,327],[300,306]));
let after=await data(),changed=0,outside=0;for(let i=0;i<W*H;i++){let j=i*4;if([0,1,2,3].some(k=>before[j+k]!==after[j+k])){changed++;if(!mask[i])outside++}}r.sprayPixels={changed,outside};A.equal(outside,0);
await snap('tonal-stage.png');
// Front / side perspective, walls beneath gable and roof.
await P('wall',[[174,194],[264,114],[361,201],[361,302],[174,287]]);
await P('side',[[361,201],[448,169],[448,274],[361,302]]);
for(const y of [204,220,236,252,268,283])await L('joint',[[177,y],[358,y+14]],2);
for(const y of [210,226,242,258,274,290])await L('joint',[[364,y],[445,y-30]],2);
await L('wood',[[181,216],[218,219],[248,221]],2);await L('grain',[[185,251],[218,254],[241,256]],2);
await L('wood',[[299,272],[329,274],[354,276]],2);
await L('wood',[[367,237],[401,225],[444,209]],2);
// Thick roof, roof plane and snow upper lip. Snow edge follows eave, not a detached stripe.
await P('eave',[[157,195],[264,99],[354,72],[469,168],[367,211],[264,124],[169,211]]);
await P('roof',[[264,99],[354,72],[469,163],[367,201]]);
await P('roofshade',[[282,109],[355,89],[453,166],[367,201]]);
await P('rooflit',[[157,188],[263,91],[353,64],[368,70],[463,152],[470,164],[450,169],[353,84],[266,109],[170,201]]);
await B('rooflit',[[[163,190],[194,169],[235,116],[264,101]]],0);
await B('roof',[[[369,194],[399,188],[446,169],[461,165]]],0);
await L('eave',[[176,205],[264,124],[359,210]],0);
// Recessed windows: warm effect under frames, strongest at glass centre.
await P('wood',[[192,216],[253,220],[253,271],[190,266]]);
await P('frame',[[196,221],[248,225],[248,265],[196,261]]);
await P('amber',[[201,226],[243,229],[243,261],[201,257]]);
await P('gold',[[205,230],[239,232],[239,254],[205,252]]);
await L('light',[[208,233],[235,235]],0);await L('frame',[[222,228],[222,259]],2);await L('frame',[[201,242],[243,245]],2);
await L('grain',[[193,267],[252,272]],0);
await P('frame',[[278,226],[331,230],[331,299],[278,294]]);
await P('wood',[[284,232],[325,235],[325,294],[284,291]]);
await L('joint',[[297,234],[297,292]],2);await L('joint',[[312,235],[312,293]],2);await E('gold',315,264,320,269);
await P('wood',[[382,206],[430,188],[430,241],[382,259]]);
await P('frame',[[386,211],[426,196],[426,236],[386,251]]);
await P('amber',[[391,214],[421,203],[421,232],[391,244]]);
await P('gold',[[395,216],[417,208],[417,228],[395,237]]);
await L('frame',[[406,209],[406,239]],2);await L('frame',[[392,229],[421,218]],2);
await L('grain',[[381,260],[432,241]],0);
await L('eave',[[174,286],[361,302],[447,274]],0);
// Snow at foundations and steps. Distinct near trees frame the architecture.
await B('snowlight',[[[152,295],[180,288],[202,300],[251,298]]],0);
await B('soft',[[[332,306],[371,310],[421,287],[452,281]]],0);
await P('snowshade',[[275,293],[330,297],[345,308],[284,312]]);
await L('snowlight',[[283,301],[333,305]],0);
await tree(74,38,86,286,'near');await tree(490,88,76,237,'forest');
// uneven directional snow caps on a subset of branches, varied lengths
for(const [k,ps] of [['frost',[[73,88],[64,112],[53,122]]],['branch',[[78,113],[96,146],[113,155]]],['frost',[[70,144],[53,167],[36,173]]],['frost',[[83,163],[105,189],[124,193]]],['branch',[[66,194],[47,213],[21,226]]],['frost',[[78,218],[108,245],[130,248]]],['frost',[[488,136],[475,161],[460,170]]],['branch',[[492,167],[512,191],[530,199]]],['frost',[[482,210],[461,234],[445,237]]]])await L(k,ps,0);
await B('snowlight',[[[13,323],[34,306],[68,317],[97,310]],[[97,310],[113,307],[129,321],[143,322]]],0);
await snap('before.png');r.baseMs=Date.now()-t;r.memory.push(mem());console.log('READY '+JSON.stringify({groups:r.groups,baseMs:r.baseMs,memory:r.memory}));
const waitStart=Date.now(),until=waitStart+95000;while(!fs.existsSync('review.json')&&Date.now()<until){if(mem()<500)throw Error('RAM review');await q.p.waitForTimeout(200)}
r.waitMs=Date.now()-waitStart;deadline=Date.now()+65000;
if(fs.existsSync('review.json')){const v=JSON.parse(fs.readFileSync('review.json','utf8'));r.review=v.note;for(const o of v.operations){if(o.type==='polygon')await P(o.color,o.points);else if(o.type==='curve')await B(o.color,o.curves,o.opt??0);else await L(o.color,o.points,o.opt??0);r.corrections++}}
await snap('after.png');fs.writeFileSync('intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'winter-cabin-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();