'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{ReliablePaint:Paint}=require('./reliable-paint.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),{createPlanner}=require('./planner-v24.cjs'),{GuardedPaint}=require('../v23/guarded-paint-v2.cjs');
const W=225,H=300,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
const crop=fs.readFileSync(require('node:path').resolve(__dirname,'reference-crop-rgb.bin'));A.equal(crop.length,225*225*3);
const palette=[[53,60,67],[80,87,91],[115,116,112],[145,143,130],[170,164,147],[194,188,172],[218,214,199],[234,230,215],[64,100,161],[88,128,187],[125,159,201],[165,186,213],[142,91,36],[192,133,57],[225,174,85],[245,211,137],[37,44,55],[14,20,35]];
const bg=[13,21,40],dark=[40,46,53],gray=[127,130,131],iv=[199,194,177],cream=[222,217,201],blue=[78,108,159],gold=[181,126,56],goldL=[235,180,83];
const ref=Buffer.alloc(W*H*3);for(let y=19;y<244;y++)crop.copy(ref,y*W*3,(y-19)*W*3,(y-18)*W*3);
(async()=>{let b,c,r={status:'FAIL',groups:0,saved:[],strokes:[],memory:[mem()],maskRevisions:[]};try{A(mem()>=1250);b=await launch();const q=await fresh(b,{viewport:{width:580,height:570}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+180000;const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const u=new GuardedPaint(a,{width:W,height:H,canvasWidth:W,canvasHeight:H,gate});
const masks=[];const P=async(col,ps,label=0,kind='polygon')=>{gate();await a.shape(kind,ps.map(pt),col);r.groups++;if(label)masks.push({label,points:ps,kind})};
const E=async(col,x,y,X,Y,label=0)=>P(col,[[x,y],[X,Y]],label,'ellipse');
const L=async(col,ps,opt=1)=>{await u.stroke({color:col,points:ps,brush:opt});r.groups++};
const save=async name=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:name+'-view.png'});fs.writeFileSync(name+'-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved.push(await savePNG(a,name+'.png'))};
await a.tool('fill');await a.color(bg);await q.p.mouse.click(...a.point(await a.box(),pt([2,2])));r.groups++;
await P([19,32,63],[[100,12],[220,4],[223,244],[168,269],[105,259],[130,190],[126,85]]);
await E([6,11,23],60,276,150,294);
// Far leg, independent knee and boot.
await P(dark,[[77,151],[98,150],[99,218],[86,233],[97,266],[89,276],[75,267],[69,229],[66,201]]);
await P(iv,[[76,159],[96,163],[94,198],[90,218],[76,224],[68,211],[68,192]],1);
await P([166,166,154],[[75,222],[91,219],[96,236],[90,250],[95,265],[84,267],[77,257],[73,239]],2);
await P(dark,[[79,264],[94,265],[95,276],[85,282],[78,279]]);
await P([155,153,140],[[81,275],[91,275],[102,283],[98,288],[77,286],[75,282]]);
// Near leg with separated joint gaps.
await P(dark,[[108,137],[135,135],[137,177],[129,221],[128,237],[127,272],[116,280],[103,275],[103,225],[98,209],[100,164]]);
await P([180,176,160],[[111,136],[130,138],[137,146],[134,163],[125,197],[100,197],[103,173],[106,150]],3);
await P(blue,[[128,145],[136,148],[133,172],[128,188],[124,196],[121,192],[126,166]],3);
await P(gray,[[101,196],[123,195],[128,207],[127,219],[119,226],[102,220],[98,211]],4);
await P([183,177,160],[[99,224],[121,223],[128,230],[127,249],[123,264],[108,267],[100,255]],5);
await P(blue,[[123,228],[128,231],[127,250],[123,264],[118,265],[120,246]],5);
await P(dark,[[105,267],[123,266],[126,279],[117,282],[105,279]]);
await P([180,175,160],[[105,276],[120,276],[133,281],[134,289],[126,291],[91,289],[90,285],[96,281]],6);
await P(blue,[[125,278],[133,281],[134,289],[126,291],[122,288]],6);
// pelvis and black waist
await P(dark,[[75,109],[118,108],[124,133],[118,151],[94,166],[75,157],[71,137]]);
await P(cream,[[82,116],[105,113],[122,120],[124,137],[115,152],[101,166],[87,166],[76,156],[73,144],[77,130]],7);
await P(gray,[[110,132],[121,126],[124,138],[117,151],[105,160],[101,150]],7);
// far arm and hand
await P(dark,[[71,78],[79,84],[72,116],[68,134],[74,143],[71,152],[62,148],[53,137],[53,121],[58,93]]);
await P(iv,[[65,79],[75,85],[72,98],[65,115],[56,115],[57,96]],8);
await E(gold,54,114,69,125,9);
await P(cream,[[57,123],[68,124],[67,133],[73,140],[68,146],[61,147],[55,140],[53,132]],10);
await P(gray,[[65,137],[74,137],[78,141],[76,148],[68,150],[65,146]],10);
// torso main shell, shoulder joints and neck
await P(dark,[[71,75],[87,60],[111,54],[135,59],[139,83],[133,107],[116,116],[80,117],[70,105]]);
await P(cream,[[73,77],[83,66],[105,59],[115,61],[120,82],[113,104],[106,112],[80,111],[73,101]],11);
await P(iv,[[114,62],[132,65],[137,76],[133,99],[123,109],[109,111],[115,96],[118,81]],12);
await P(blue,[[132,70],[137,77],[133,99],[122,109],[115,110],[126,97]],12);
await P(gray,[[84,56],[88,48],[104,49],[109,59],[105,64],[89,65]],13);
// helmet and opaque visor
await E(gold,79,25,112,57,14);
await P(cream,[[81,29],[88,25],[103,24],[109,28],[112,38],[108,51],[101,58],[92,57],[85,50],[81,40]],15);
await P(dark,[[84,35],[96,33],[107,33],[108,42],[103,45],[87,45]],16);
await P(iv,[[86,45],[103,43],[108,44],[106,50],[100,56],[92,55]],15);
// near arm bent toward hip, shoulder / elbow / forearm / hand
await E(dark,112,52,146,82);
await E(iv,112,57,132,78,17);await E(gold,128,53,145,67,18);
await P(iv,[[135,65],[145,69],[157,81],[163,91],[150,98],[141,88],[131,77]],19);
await E(dark,147,84,172,111);await E(gold,150,86,167,102,20);
await P(iv,[[151,98],[162,103],[161,113],[148,122],[127,135],[119,127],[129,117],[140,108]],21);
await P(blue,[[159,108],[162,113],[148,123],[127,136],[123,131],[139,121]],21);
await P([174,170,152],[[125,125],[130,134],[119,143],[109,143],[105,135],[111,130]],22);
await E([56,86,132],78,69,88,83,23);
await save('tonal');console.log('READY_TONAL '+JSON.stringify({groups:r.groups,memory:mem()}));
async function wait(name){let t=Date.now();while(!fs.existsSync(name)&&Date.now()-t<150000){A(mem()>=500);await q.p.waitForTimeout(300)}A(fs.existsSync(name),'review missing');return JSON.parse(fs.readFileSync(name))}
let review=await wait('review.json');r.review=review.note;deadline=Date.now()+100000;
for(let o of review.operations){if(o.kind==='polygon')await P(o.color,o.points,o.label??0);else if(o.kind==='ellipse')await P(o.color,o.points,o.label??0,'ellipse');else await L(o.color,o.points,o.brush??1)}
// Geometry-derived editable region labels, later visible shape wins. Hard edges and joints protected by unlabelled pixels.
function inside(x,y,m){if(m.kind==='ellipse'){let [[a,b],[c,d]]=m.points;return ((x-(a+c)/2)/((c-a)/2))**2+((y-(b+d)/2)/((d-b)/2))**2<=1}let q=false;for(let i=0,j=m.points.length-1;i<m.points.length;j=i++){let [a,b]=m.points[i],[c,d]=m.points[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)q=!q}return q}
const labels=new Uint8Array(W*H);for(let y=19;y<244;y++)for(let x=0;x<W;x++){let label=0;for(let m of masks)if(inside(x+.5,y+.5,m))label=m.label;labels[y*W+x]=label}
for(let z of review.protect??[]){let [x0,y0,x1,y1]=z;let n=0;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(labels[y*W+x])n++;labels[y*W+x]=0}r.maskRevisions.push({rect:z,protected:n})}
let base=await u.observe();for(let i=0;i<labels.length;i++){let c=base.slice(i*3,i*3+3);if(c[0]<65&&c[1]<70&&c[2]<80)labels[i]=0;if(!labels[i])base.copy(ref,i*3,i*3,i*3+3)}
fs.writeFileSync('regions.json',JSON.stringify({width:W,height:H,masks,revisions:r.maskRevisions,labels:Array.from(labels)}));
const weights={15:1.6,11:1.3,12:1.3,17:1.2,19:1.1,21:1.2,22:1.2,10:1.1,3:.9,5:.8,1:.8,7:1.1,20:1.4,14:1.2,16:0};
const planner=createPlanner({width:W,height:H,reference:ref,labels,weights,paletteStep:12,palette});
r.initialMAE=planner.mae(base);await save('structured');console.log('READY_STRUCTURED '+JSON.stringify({mae:r.initialMAE,groups:r.groups,memory:mem()}));
deadline=Date.now()+170000;
async function batch(n,brushes,focus){for(let j=0;j<n;j++){let cur=await u.observe(),s=planner.choose(cur,{brushes,focus,count:1})[0];if(!s){r.noCandidate=(r.noCandidate||0)+1;break}let z=await u.checked(s,planner);r.strokes.push(z);fs.writeFileSync('progress.json',JSON.stringify(r,null,2));if(!z.accepted)break}}
await batch(10,[0,1],[11,12,15,17,19,21,7,3,5]);await save('developed');console.log('READY_DEVELOPED '+JSON.stringify({attempts:r.strokes.length,accepted:r.strokes.filter(x=>x.accepted).length,mae:planner.mae(await u.observe())}));
let f=await wait('finish-review.json');r.finishReview=f.note;deadline=Date.now()+110000;await batch(6,[2],f.focus);
for(let o of f.operations??[])await L(o.color,o.points,o.brush??2);
await save('robot-final');r.finalMAE=planner.mae(await u.observe());r.colorRecoveries=a.colorRecoveries;r.status='PASS';r.ms=Date.now()-t;r.memory.push(mem());
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{const p=c.pages()[0];fs.writeFileSync('partial-intrinsic.png',Buffer.from((await p.locator('canvas.main-canvas').evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'))}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify({status:r.status,error:r.error,groups:r.groups,attempts:r.strokes.length,accepted:r.strokes.filter(x=>x.accepted).length,initial:r.initialMAE,final:r.finalMAE,ms:r.ms,memory:r.memory}));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
