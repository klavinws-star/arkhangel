'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=600,H=340,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
(async()=>{let b,c,r={status:'FAIL',groups:0,corrections:0,memory:[mem()],spray:[],needleStrokes:0};try{A(mem()>=1250);b=await launch();const q=await fresh(b,{viewport:{width:850,height:620}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+240000;const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const P=async(col,ps)=>{gate();await a.shape('polygon',ps.map(pt),col);r.groups++};
const E=async(col,x,y,X,Y)=>{gate();await a.shape('ellipse',[[x,y],[X,Y]].map(pt),col);r.groups++};
const L=async(col,ps,opt=0)=>{gate();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(col);await a.stroke(ps.map(pt));r.groups++};
const Q=async(col,ps)=>{gate();await a.paintStroke(ps.map(pt),col,'pen');r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
const data=async()=>Uint8Array.from(await a.c.evaluate(e=>Array.from(e.getContext('2d').getImageData(0,0,e.width,e.height).data)));
await a.tool('fill');await a.color([35,48,59]);await q.p.mouse.click(...a.point(await a.box(),pt([10,10])));
await P([45,62,72],[[310,5],[594,5],[594,335],[310,335]]);
// Metal robot bust, opaque construction and articulated neck.
await E([25,36,45],34,275,274,311);
await P([48,60,67],[[44,284],[55,260],[90,244],[122,241],[188,241],[223,250],[250,265],[263,288]]);
await P([98,113,116],[[55,268],[86,252],[121,249],[188,249],[218,258],[242,273],[229,281],[74,281]]);
await P([36,45,51],[[119,224],[190,224],[193,252],[121,252]]);
await P([122,137,139],[[127,227],[139,227],[139,249],[127,249]]);
await P([68,81,87],[[165,226],[180,226],[180,252],[165,252]]);
await L([45,59,65],[[124,237],[186,237]],2);
await L([45,59,65],[[124,245],[186,245]],2);
// Ear joints behind shell.
await E([42,54,60],33,118,87,193);await E([126,140,141],39,124,79,185);await E([65,80,87],46,134,73,177);
await E([35,47,56],228,113,282,185);await E([80,99,108],235,121,274,180);await E([50,67,77],245,133,268,169);
const shell=[108,130,141],sky=[170,188,190],dark=[56,77,91],reflect=[151,136,113];
await E(shell,57,38,260,235);
await P(sky,[[77,101],[94,77],[120,59],[150,50],[180,53],[207,65],[226,82],[222,91],[196,82],[175,78],[150,79],[127,85],[108,97],[92,115],[79,121]]);
await P(dark,[[229,91],[244,110],[253,135],[254,160],[247,184],[234,204],[213,221],[187,229],[159,229],[174,213],[193,198],[213,182],[224,165],[231,144],[234,121]]);
await P(reflect,[[74,183],[94,196],[123,211],[157,217],[182,214],[206,203],[215,208],[197,221],[172,230],[144,229],[117,223],[96,213],[82,199]]);
const initial=await data(),mask=new Uint8Array(W*H),allowed=[shell,sky,dark,reflect];for(let y=42;y<231;y++)for(let x=58;x<260;x++){let i=y*W+x,j=i*4;if(allowed.some(v=>v.every((z,k)=>initial[j+k]===z)))mask[i]=1}
function safeLine(ps,rad){let line=[];for(let n=1;n<ps.length;n++){let p=ps[n-1],z=ps[n],count=Math.max(1,Math.ceil(Math.hypot(z[0]-p[0],z[1]-p[1])));for(let j=0;j<count;j++)line.push(p.map((v,i)=>v+(z[i]-v)*j/count))}line.push(ps.at(-1));return {line,ok:line.every(([x,y])=>{x=Math.round(x);y=Math.round(y);for(let j=-rad;j<=rad;j++)for(let i=-rad;i<=rad;i++)if(i*i+j*j<=rad*rad&&!mask[(y+j)*W+x+i])return false;return true})}}
async function spray(col,ps,opt=1,delay=45){gate();const rad=opt===2?14:opt===1?10:7;const v=safeLine(ps,rad);if(!v.ok){r.spray.push({status:'rejected',centres:v.line.length,radius:rad});return}const before=await data();await q.p.locator('.tool[title="Airbrush"]').click();const o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),3);await o.nth(opt).click();await a.color(col);let box=await a.box();await q.p.mouse.move(...a.point(box,pt(v.line[0])));await q.p.mouse.down();try{for(let i=0;i<v.line.length;i+=3){await q.p.mouse.move(...a.point(box,pt(v.line[i])));await q.p.waitForTimeout(delay)}await q.p.mouse.move(...a.point(box,pt(v.line.at(-1))))}finally{await q.p.mouse.up()}await a.guard();r.groups++;let after=await data(),changed=0,outside=0;for(let i=0;i<W*H;i++){let j=i*4;if([0,1,2,3].some(k=>before[j+k]!==after[j+k])){changed++;if(!mask[i])outside++}}r.spray.push({status:'applied',centres:v.line.length,radius:rad,changed,outside});A.equal(outside,0)}
await spray([145,165,171],[[91,113],[106,95],[129,82],[154,76],[179,79],[201,88]],1,43);
await spray([87,108,121],[[219,101],[231,122],[237,144],[231,166],[219,187]],1,46);
await spray([123,137,140],[[93,192],[117,205],[145,213],[174,213],[197,203]],1,43);
// Keep a crisp, narrow source reflection unlike the broad diffuse transitions.
await L([199,215,214],[[86,102],[98,87],[115,74],[136,65],[156,61],[171,62]],0);
await L([232,239,231],[[99,87],[112,77],[127,70],[140,67]],2);
await L([184,174,151],[[106,209],[124,216],[144,220],[159,220]],2);
await L([80,96,103],[[74,144],[70,159],[75,177]],2);
await snap('metal-stage.png');
// Dark opaque visor and two differently scaled eyes in a rounded shell, no transparent holes.
await P([37,49,56],[[83,119],[108,101],[152,98],[197,104],[226,121],[232,140],[228,164],[213,182],[181,189],[137,188],[105,179],[88,162],[80,143]]);
await P([23,36,43],[[91,122],[111,111],[153,106],[193,112],[219,127],[224,143],[217,162],[201,175],[178,180],[139,180],[111,171],[96,156],[90,142]]);
await L([73,97,103],[[96,121],[112,111],[151,107],[190,112],[213,122]],2);
await E([79,151,154],110,125,155,163);await E([162,224,210],115,130,151,158);await E([215,248,229],122,134,140,146);
await E([70,132,142],175,130,211,162);await E([144,212,204],179,133,207,158);await E([211,240,222],184,136,198,146);
await L([54,77,83],[[135,172],[153,175],[171,174]],2);
await L([177,188,183],[[106,192],[132,200],[161,202],[183,199]],2);
await E([58,72,80],218,194,225,201);await E([178,188,179],219,194,223,198);
await snap('robot-stage.png');
// Pine branch: underlying stem and separated branch clusters instead of a triangular filled silhouette.
await L([60,55,49],[[333,278],[376,245],[422,208],[462,169],[500,129],[538,82],[568,36]],0);
const boughs=[
[[373,247],[349,222],[330,197]],[[378,243],[411,254],[449,257]],
[[412,218],[385,182],[362,161]],[[417,213],[452,224],[490,219]],
[[454,177],[430,142],[412,119]],[[461,170],[495,183],[532,167]],
[[491,138],[472,105],[463,78]],[[503,122],[532,137],[559,119]],
[[527,96],[518,65],[521,47]],[[541,78],[562,80],[580,65]],[[556,54],[553,34],[559,17]]
];
for(const ps of boughs)await L([40,65,58],ps,0);
// Local branch fan groups; modest deterministic offsets vary the length and direction, not raster synthesis.
const needles=[[[349,223],[-18,-9],[-7,-23],[13,-16]],[[339,208],[-18,-10],[-5,-20],[10,-10]],[[398,250],[-5,17],[16,8],[13,-11]],[[423,255],[3,15],[17,3],[10,-12]],[[389,189],[-17,-6],[-8,-24],[13,-13]],[[374,174],[-19,-7],[-5,-21],[12,-9]],[[448,223],[1,17],[19,5],[14,-12]],[[472,222],[5,15],[18,1],[9,-13]],[[435,151],[-18,-9],[-6,-20],[11,-13]],[[419,129],[-15,-7],[-4,-19],[12,-10]],[[490,181],[3,16],[17,5],[12,-13]],[[514,175],[4,13],[15,-4],[7,-14]],[[475,111],[-14,-8],[-1,-21],[13,-9]],[[467,91],[-12,-7],[1,-19],[12,-6]],[[528,135],[4,14],[18,0],[6,-13]],[[545,128],[4,12],[13,-4],[6,-12]],[[520,67],[-12,-7],[1,-17],[11,-5]],[[561,79],[4,13],[14,-2],[6,-11]],[[557,36],[-9,-8],[6,-15],[12,-4]]];
for(let i=0;i<needles.length;i++){let [p,...v]=needles[i];let col=i%3===0?[58,91,77]:i%3===1?[42,77,67]:[76,106,89];let ps=[p,...v.flatMap(([dx,dy])=>[[p[0]+dx,p[1]+dy],p])];await L(col,ps,2);r.needleStrokes++}
// Snow clumps sit on the upper side of selected clusters, avoid painting every branch equally.
for(const ps of [[[333,196],[340,194],[347,203],[353,211]],[[364,171],[372,169],[381,179],[387,184]],[[397,242],[406,244],[415,248],[425,248]],[[425,132],[432,137],[440,148]],[[458,217],[468,215],[477,216]],[[466,85],[472,93],[477,105]],[[503,169],[511,166],[519,165]],[[524,60],[524,53],[526,49]],[[548,120],[557,116]],[[561,70],[572,66]]])await L([123,151,163],ps,0);
for(const ps of [[[333,193],[340,193],[347,201]],[[365,168],[372,168],[378,175]],[[404,242],[415,246]],[[427,130],[435,138]],[[462,214],[472,213]],[[469,83],[475,94]],[[505,166],[515,163]],[[549,118],[558,114]]])await L([172,190,195],ps,2);
await snap('before-materials.png');r.baseMs=Date.now()-t;r.memory.push(mem());console.log('READY '+JSON.stringify(r));
let wait=Date.now();while(!fs.existsSync('materials-review.json')&&Date.now()-wait<120000){A(mem()>=500);await q.p.waitForTimeout(300)}r.waitMs=Date.now()-wait;deadline=Date.now()+65000;
if(fs.existsSync('materials-review.json')){let v=JSON.parse(fs.readFileSync('materials-review.json'));r.review=v.note;for(const o of v.operations){if(o.type==='polygon')await P(o.color,o.points);else if(o.type==='pen')await Q(o.color,o.points);else await L(o.color,o.points,o.opt??0);r.corrections++}}
await snap('after-materials.png');fs.writeFileSync('materials-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'robot-and-spruce-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'materials-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('materials-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
