'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),{createPlanner}=require('./planner.cjs'),{GuardedPaint}=require('./guarded-paint.cjs');
const W=190,H=140,w=180,h=120,X=5,Y=10,mem=()=>Math.round(os.freemem()/1048576),pt=([x,y])=>[(x+X)/W,(y+Y)/H];
const ref=fs.readFileSync('../v22/reference-rgb.bin');
(async()=>{let b,c,r={status:'FAIL',memory:[mem()],saved:[],manual:[],planned:[],diagnostic:null};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:520,height:450}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+120000;
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const u=new GuardedPaint(a,{width:w,height:h,x:X,y:Y,canvasWidth:W,canvasHeight:H,gate});
const P=async(k,col,ps,kind='polygon')=>{gate();await a.shape(kind,ps.map(pt),col)};
const L=async(k,col,ps,opt)=>u.stroke({color:col,points:ps,brush:opt});
const save=async name=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:name+'-view.png'});fs.writeFileSync(name+'-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved.push(await savePNG(a,name+'.png'))};
await a.tool('fill');await a.color([35,35,34]);await q.p.mouse.click(...a.point(await a.box(),[.01,.02]));
let k=0;
await P(k,[166,89,44],[[0,0],[179,119]],'rect');
await P(k,[46,30,22],[[0,0],[56,0],[0,34]]);
await P(k,[100,46,25],[[20,29],[0,72],[0,85],[114,0],[90,0]]);
await P(k,[190,117,68],[[135,0],[179,0],[179,19],[91,119],[72,119]]);
await P(k,[64,30,18],[[22,26],[146,119]],'ellipse');
await P(k,[150,42,19],[[23,18],[143,116]],'ellipse');
await P(k,[185,62,29],[[26,20],[141,112]],'ellipse');
await P(k,[119,33,17],[[51,37],[124,90]],'ellipse');
await P(k,[85,29,17],[[54,31],[120,45],[117,72],[102,83],[71,82],[57,66]]);
await P(k,[169,83,42],[[53,30],[120,45],[117,60],[104,71],[70,72],[57,62]]);
await P(k,[229,202,166],[[52,5],[122,64]],'ellipse');
await P(k,[195,146,101],[[57,10],[117,60]],'ellipse');
await P(k,[169,81,32],[[61,29],[112,58]],'ellipse');
await P(k,[204,131,64],[[64,35],[109,57]],'ellipse');
await P(k,[93,31,16],[[67,66],[77,65],[79,75],[69,89],[59,93],[58,84]]);
await P(k,[166,69,32],[[67,71],[74,70],[74,75],[66,86],[62,87],[62,83]]);
await P(k,[89,75,60],[[116,21],[127,21],[117,71],[108,76]]);
await P(k,[87,63,45],[[98,73],[122,98]],'ellipse');
await P(k,[174,149,109],[[101,74],[120,95]],'ellipse');
await L(k,[224,180,115],[[35,98],[49,108],[72,113],[96,112]],1);

let base=await u.observe(),baseHash=await a.digest();
const labels=new Uint8Array(w*h),groups=[
 [[166,89,44],[46,30,22],[100,46,25],[190,117,68]],
 [[150,42,19],[185,62,29],[119,33,17],[64,30,18],[224,180,115]],
 [[85,29,17],[169,83,42],[93,31,16],[166,69,32]],
 [[229,202,166],[195,146,101]],
 [[169,81,32],[204,131,64]],
 [[89,75,60],[87,63,45],[174,149,109]]
];
for(let i=0;i<labels.length;i++){let col=Array.from(base.slice(i*3,i*3+3)).join();let j=groups.findIndex(g=>g.some(v=>v.join()===col));labels[i]=j+1}
const planner=createPlanner({width:w,height:h,reference:ref,labels,weights:{1:.7,2:1,3:1.2,4:1.25,5:1.15,6:1.4}});
r.maskCounts=Array.from({length:7},(_,k)=>labels.reduce((n,x)=>n+(x===k),0));fs.writeFileSync('region-labels.json',JSON.stringify({width:w,height:h,names:['protected','wood','saucer','cup/handle','rim','coffee','spoon'],labels:Array.from(labels)}));
r.initialMAE=planner.mae(base);await save('baseline');console.log('READY_BASE '+JSON.stringify({initial:r.initialMAE,maskCounts:r.maskCounts}));
async function wait(name){let t=Date.now();while(!fs.existsSync(name)&&Date.now()-t<150000){A(mem()>=500);await q.p.waitForTimeout(300)}A(fs.existsSync(name),'review missing');return JSON.parse(fs.readFileSync(name))}
let v=await wait('review.json');A.equal(v.manual.length,12);r.review=v.note;deadline=Date.now()+140000;
let history=[];for(let s of v.manual){let old=await u.observe(),hash=await a.digest();await u.stroke(s);let now=await u.observe(),changed=(await a.digest())!==hash;if(changed)history.push({old,hash});r.manual.push({stroke:s,changed,mae:planner.mae(now)})}
r.manualMAE=planner.mae(await u.observe());await save('manual');
for(let h of history.reverse()){await u.undo(h.old);A.equal(await a.digest(),h.hash)}
A((await u.observe()).equals(base));A.equal(await a.digest(),baseHash);r.exactBaselineRestored=true;
// intentionally crossing multiple materials, isolated from equal-budget trial
let bad={color:[255,0,255],points:[[15,55],[150,55]],brush:0,label:1};r.diagnostic=await u.checked(bad,planner);A(r.diagnostic.outside>0&&r.diagnostic.undone);A.equal(await a.digest(),baseHash);
async function batch(brushes,focus,n){deadline=Date.now()+100000;for(let j=0;j<n;j++){let cur=await u.observe();let s=planner.choose(cur,{brushes,focus,count:1})[0];A(s,'no candidate');let item=await u.checked(s,planner);r.planned.push(item);fs.writeFileSync('progress.json',JSON.stringify(r,null,2));console.log('STROKE '+r.planned.length+' '+JSON.stringify({accepted:item.accepted,outside:item.outside,before:item.before,after:item.after,brush:s.brush,label:s.label}))}}
await batch([0,1,2],null,6);await save('developed');console.log('READY_DEVELOPED '+JSON.stringify({manual:r.manualMAE,planned:planner.mae(await u.observe())}));
let f=await wait('finish-review.json');r.finishReview=f.note;await batch(f.brushes,f.focus,6);await save('final');r.finalMAE=planner.mae(await u.observe());r.status='PASS';r.ms=Date.now()-t;r.memory.push(mem());
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify({status:r.status,error:r.error,initial:r.initialMAE,manual:r.manualMAE,final:r.finalMAE,planned:r.planned.length,accepted:r.planned.filter(x=>x.accepted).length,diagnostic:r.diagnostic&&{outside:r.diagnostic.outside,undone:r.diagnostic.undone},saved:r.saved,memory:r.memory}));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
