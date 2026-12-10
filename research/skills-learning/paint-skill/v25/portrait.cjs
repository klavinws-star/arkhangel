'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{ReliablePaint:Paint}=require('../v24/reliable-paint.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),{GuardedPaint}=require('../v23/guarded-paint-v2.cjs'),{createPlanner,field}=require('./coherent-planner.cjs');
const W=200,H=240,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576),ref=fs.readFileSync(require('node:path').resolve(__dirname,'reference-rgb.bin'));A.equal(ref.length,W*H*3);
const palette=[[69,54,39],[92,73,49],[118,98,68],[143,120,83],[165,144,105],[190,169,123],[211,192,145],[221,200,163],[238,218,182],[248,228,197],[185,146,112],[205,164,132],[229,186,150],[248,209,171],[170,110,85],[117,76,62],[75,66,59],[29,34,32],[50,59,57],[86,96,92],[128,143,141],[179,191,185],[218,214,199],[128,48,30],[166,68,39],[196,84,48],[218,110,63],[234,143,88]];
const HCOL=[[69,54,39],[118,98,68],[165,144,105],[190,169,123]],SCOL=[[205,164,132],[238,218,182],[229,186,150],[248,209,171],[185,146,112]],CCOL=[[29,34,32],[50,59,57],[86,96,92],[128,143,141],[179,191,185]],FCOL=[[166,68,39],[196,84,48],[218,110,63],[234,143,88]];
(async()=>{let b,c,r={status:'FAIL',groups:0,attempts:[],saved:[],memory:[mem()]};try{A(mem()>=1250);b=await launch();const q=await fresh(b,{viewport:{width:520,height:550}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+150000;const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const u=new GuardedPaint(a,{width:W,height:H,canvasWidth:W,canvasHeight:H,gate});
const P=async(col,ps,k='polygon')=>{gate();await a.shape(k,ps.map(pt),col);r.groups++};
const E=async(col,x,y,X,Y)=>P(col,[[x,y],[X,Y]],'ellipse');
const L=async(col,ps,opt=1)=>{await u.stroke({color:col,points:ps,brush:opt});r.groups++};
const save=async name=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:name+'-view.png'});fs.writeFileSync(name+'-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved.push(await savePNG(a,name+'.png'))};
await a.tool('fill');await a.color([192,187,179]);await q.p.mouse.click(...a.point(await a.box(),pt([2,2])));r.groups++;
await P([202,197,186],[[2,2],[198,2],[198,144],[160,168],[42,164],[2,143]]);
await P(FCOL[1],[[2,181],[22,154],[47,143],[139,151],[172,175],[198,197],[198,237],[2,237]]);
await P(FCOL[2],[[2,190],[24,161],[51,152],[68,188],[43,237],[2,237]]);
await P(FCOL[0],[[149,166],[171,184],[194,199],[198,237],[154,237],[124,213]]);
// collar and neck, head follows photographic geometry
await E(CCOL[2],2,143,180,237);
await E(CCOL[0],13,151,167,228);
await P(CCOL[0],[[53,151],[124,158],[129,189],[144,214],[112,222],[53,206],[33,180]]);
await P(SCOL[0],[[56,127],[128,131],[130,169],[111,184],[80,179],[60,165]]);
await P(SCOL[1],[[65,129],[117,137],[119,161],[110,174],[82,173],[68,160]]);
await E(HCOL[0],29,11,176,127);
await P(HCOL[1],[[29,77],[36,48],[53,30],[68,16],[101,10],[130,14],[157,28],[173,50],[175,83],[165,111],[144,126],[131,99],[58,110],[43,100]]);
await P(HCOL[2],[[38,60],[55,38],[69,18],[101,13],[132,19],[152,33],[162,54],[141,65],[120,56],[96,50],[69,59],[54,79]]);
await P(SCOL[0],[[52,81],[63,73],[83,73],[105,76],[128,73],[144,84],[145,111],[136,137],[122,155],[103,164],[81,158],[65,147],[56,126],[51,105]]);
await P(SCOL[1],[[62,84],[79,76],[109,79],[128,83],[137,100],[132,127],[120,145],[100,156],[80,150],[68,137],[60,115]]);
await P(SCOL[3],[[69,85],[89,82],[109,88],[114,107],[106,121],[108,132],[99,145],[84,143],[72,130],[68,110]]);
await P(SCOL[2],[[126,84],[139,90],[142,110],[133,133],[123,143],[121,126],[126,111]]);
await P(SCOL[4],[[53,96],[62,102],[65,125],[71,138],[64,137],[55,121]]);
// forehead fringe, intentionally separated from face
await P(HCOL[1],[[40,58],[67,37],[93,36],[124,47],[150,53],[166,71],[156,88],[144,97],[137,82],[120,79],[104,80],[84,76],[69,65],[55,81],[43,91]]);
await P(HCOL[3],[[65,25],[91,17],[118,18],[142,30],[151,40],[129,39],[110,33],[94,31],[83,38],[75,39]]);
// facial landmarks, retain on future masks
await L([132,90,66],[[62,94],[70,90],[80,91],[87,94]],2);
await L([132,90,66],[[108,94],[117,91],[126,92],[133,96]],2);
await E([229,220,192],63,97,87,108);await E([229,220,192],108,97,132,108);
await E([85,66,45],73,98,81,107);await E([85,66,45],117,98,125,107);
await L([69,54,39],[[65,100],[73,97],[81,98],[86,101]],2);
await L([69,54,39],[[109,101],[117,98],[124,98],[131,101]],2);
await L([185,146,112],[[99,99],[95,113],[96,122],[104,124]],2);
await L([156,102,80],[[80,135],[91,138],[104,138],[115,134]],1);
await L([245,231,207],[[84,135],[94,136],[104,136],[111,135]],2);
await L([185,146,112],[[86,143],[96,146],[107,143]],2);
await L(CCOL[4],[[15,166],[17,187],[37,208],[70,222],[104,228],[140,224],[164,208]],0);
await L(CCOL[3],[[15,153],[35,150],[49,154]],1);
await save('tonal');console.log('READY_TONAL '+JSON.stringify({groups:r.groups,memory:mem()}));
async function wait(name){let t=Date.now();while(!fs.existsSync(name)&&Date.now()-t<150000){A(mem()>=500);await q.p.waitForTimeout(300)}A(fs.existsSync(name),'review missing');return JSON.parse(fs.readFileSync(name))}
let v=await wait('review.json');r.review=v.note;deadline=Date.now()+100000;
for(let o of v.ops){if(o.kind==='polygon')await P(o.color,o.points);else if(o.kind==='ellipse')await P(o.color,o.points,'ellipse');else await L(o.color,o.points,o.brush??1)}
let base=await u.observe(),labels=new Uint8Array(W*H),groups=[HCOL,SCOL,CCOL,FCOL];
for(let i=0;i<labels.length;i++){let col=Array.from(base.slice(i*3,i*3+3)).join();labels[i]=groups.findIndex(g=>g.some(v=>v.join()===col))+1}
for(let z of v.protect){let [x0,y0,x1,y1]=z;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)labels[y*W+x]=0}
r.labelCounts=Array.from({length:5},(_,k)=>labels.reduce((n,x)=>n+(x===k),0));fs.writeFileSync('regions.json',JSON.stringify({width:W,height:H,labels:Array.from(labels),protect:v.protect}));
const planner=createPlanner({width:W,height:H,reference:ref,labels,palette,weights:{1:1.2,2:1,3:.65,4:.7}});
r.baseMetrics=planner.metrics(base);await save('structured');console.log('READY_STRUCTURED '+JSON.stringify(r.baseMetrics));
let previous=null,skip=[];
async function batch(n,brushes,focus){deadline=Date.now()+120000;for(let j=0;j<n;j++){gate();let cur=await u.observe(),s=planner.choose(cur,{brushes,focus,previous,skip});if(!s)break;let start=planner.metrics(cur);let z=await u.checked(s,planner);z.metricsBefore=start;z.metricsAfter=planner.metrics(await u.observe());r.attempts.push(z);skip.push(s.id);if(z.accepted)previous=s;fs.writeFileSync('progress.json',JSON.stringify(r,null,2));console.log('STROKE '+r.attempts.length+' '+JSON.stringify({accepted:z.accepted,outside:z.outside,objective:z.after,excess:z.metricsAfter.excess,brush:s.brush,label:s.label}))}}
await batch(8,[0,1],[1,2,3,4]);await save('developed');console.log('READY_DEVELOPED '+JSON.stringify({attempts:r.attempts.length,metrics:planner.metrics(await u.observe())}));
let f=await wait('finish-review.json');r.finishReview=f.note;await batch(4,[1,2],f.focus);deadline=Date.now()+100000;for(let o of f.ops??[])await L(o.color,o.points,o.brush??2);
await save('portrait-final');r.finalMetrics=planner.metrics(await u.observe());r.status='PASS';r.ms=Date.now()-t;r.memory.push(mem());r.colorRecoveries=a.colorRecoveries;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{fs.writeFileSync('partial-intrinsic.png',Buffer.from((await c.pages()[0].locator('canvas.main-canvas').evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'))}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify({status:r.status,error:r.error,groups:r.groups,attempts:r.attempts.length,accepted:r.attempts.filter(x=>x.accepted).length,base:r.baseMetrics,final:r.finalMetrics,ms:r.ms,memory:r.memory}));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
