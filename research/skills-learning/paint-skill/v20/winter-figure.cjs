'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=440,H=420,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
function cubic(a,b,c,d,n=16){return Array.from({length:n+1},(_,i)=>{let t=i/n,s=1-t;return a.map((v,k)=>s**3*v+3*s*s*t*b[k]+3*s*t*t*c[k]+t**3*d[k])})}
(async()=>{let b,c,r={status:'FAIL',groups:0,corrections:0,memory:[mem()]};try{A(mem()>=1250);b=await launch();const q=await fresh(b,{viewport:{width:750,height:690}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+220000;
const gate=()=>{A(mem()>=500);A(Date.now()<deadline)};
let lastBrush=null,lastColor=null;
const L=async(col,ps,opt=0)=>{gate();if(lastBrush===null)await a.tool('brush');if(lastBrush!==opt){await q.p.locator('.chooser-option:visible').nth(opt).click();lastBrush=opt}if(lastColor!==col.join(',')){await a.color(col);lastColor=col.join(',')}await a.stroke(ps.map(pt));r.groups++};
const P=async(col,ps)=>{gate();lastBrush=null;lastColor=null;await a.shape('polygon',ps.map(pt),col);r.groups++};
const E=async(col,x,y,X,Y)=>{gate();lastBrush=null;lastColor=null;await a.shape('ellipse',[[x,y],[X,Y]].map(pt),col);r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
await a.tool('fill');await a.color([225,231,229]);await q.p.mouse.click(...a.point(await a.box(),pt([10,10])));
// Understated winter landscape, space in direction of motion.
await P([202,215,215],[[3,317],[49,308],[99,316],[158,307],[230,313],[310,302],[437,308],[437,417],[3,417]]);
await P([189,204,208],[[3,370],[99,357],[170,369],[243,366],[316,357],[437,364],[437,417],[3,417]]);
await E([155,176,183],136,365,324,396);
// Trailing leg and boot: hip -> knee -> heel. Leading leg overlaps at thigh.
await P([49,59,63],[[205,256],[235,258],[226,292],[207,325],[188,360],[169,356],[185,322],[198,285]]);
await P([93,73,62],[[169,349],[190,356],[185,371],[179,383],[160,385],[146,381],[147,375],[158,372]]);
await L([61,55,53],[[148,382],[160,386],[179,385]],1);
await P([63,75,78],[[231,255],[260,254],[262,287],[268,317],[280,350],[261,357],[246,328],[236,298]]);
await P([106,81,66],[[261,347],[279,343],[285,366],[300,374],[311,380],[308,386],[280,387],[271,381]]);
await L([56,52,48],[[275,386],[289,389],[308,387]],1);
await L([159,119,87],[[271,351],[276,363],[286,372]],1);
await L([147,112,85],[[170,355],[166,368],[155,377]],1);
await L([92,104,104],[[250,287],[255,303],[260,312]],1);
await L([77,88,91],[[202,296],[198,309],[191,319]],1);
// Long coat constructed over torso with actual shoulder and moving hip.
const coat=[88,112,99],coatShade=[60,81,75],coatLight=[119,139,117];
await P(coatShade,[[216,116],[243,111],[260,119],[273,142],[275,167],[267,194],[268,223],[285,268],[266,278],[232,281],[201,274],[188,262],[200,222],[201,180],[195,150],[201,130]]);
await P(coat,[[219,118],[243,114],[258,123],[267,145],[264,167],[255,189],[256,216],[269,260],[265,272],[235,275],[208,268],[197,260],[208,225],[209,179],[205,151],[207,132]]);
await P(coatLight,[[220,122],[234,117],[246,121],[241,145],[232,176],[228,205],[222,234],[213,260],[205,258],[213,223],[215,178],[211,151],[214,132]]);
// Front lapel, far sleeve in pocket, near elbow bending toward front.
await P([74,94,83],[[244,117],[258,122],[265,145],[259,165],[250,184],[241,177],[248,156],[241,141]]);
await P([67,88,77],[[260,140],[273,147],[275,167],[267,189],[256,192],[254,184],[264,172]]);
await P([66,87,77],[[204,132],[216,126],[226,134],[228,150],[216,169],[218,176],[234,169],[244,177],[239,190],[220,195],[206,190],[198,182],[195,171],[199,147]]);
await P([107,128,109],[[206,134],[217,130],[223,139],[218,154],[209,171],[212,181],[223,181],[235,174],[239,181],[232,187],[217,190],[206,184],[201,174],[203,148]]);
// Garment folds with varied width, termination and length.
for(const ps of [[[210,150],[207,163],[205,172]],[[211,177],[215,180],[222,178]],[[219,186],[227,182],[234,180]],[[248,192],[244,212],[244,236]],[[222,206],[218,226],[211,249]],[[257,235],[261,248],[264,260]]])await L([79,103,88],ps,1);
for(const ps of [[[212,135],[216,139],[215,147]],[[204,165],[203,172],[206,177]],[[218,185],[224,185],[228,182]],[[222,201],[220,215],[218,220]],[[215,235],[211,250],[208,256]],[[248,225],[250,236],[251,243]]])await L([135,151,126],ps,2);
await L([46,66,61],[[240,196],[242,217],[241,241],[239,263]],2);
await L([55,77,69],[[253,203],[265,201],[267,218]],2);
await L([57,78,67],[[211,270],[233,274],[258,272]],2);
// Profile head, scarf and knit beanie.
await P([69,55,51],[[220,65],[234,53],[254,56],[265,67],[267,91],[258,112],[236,119],[219,108],[212,93]]);
await P([199,154,120],[[233,66],[253,66],[262,76],[265,87],[270,93],[265,97],[264,104],[258,109],[253,116],[238,114],[231,102],[229,90]]);
await P([223,181,141],[[241,70],[252,72],[260,79],[262,88],[259,93],[262,98],[258,105],[251,109],[243,106],[237,96],[235,82]]);
await L([107,78,65],[[259,85],[262,84],[263,85]],2);await L([124,86,73],[[260,101],[264,101]],2);
await P([48,67,65],[[215,82],[214,69],[219,55],[229,48],[242,45],[255,50],[263,61],[266,74],[253,77],[234,77],[221,83]]);
await P([74,94,86],[[219,66],[225,55],[235,51],[247,52],[255,58],[260,67],[248,69],[234,69],[223,74]]);
await L([108,123,107],[[225,57],[234,54],[244,54],[251,57]],2);
await L([36,54,54],[[218,77],[230,74],[246,72],[263,72]],1);
for(const ps of [[[227,63],[225,71]],[[234,58],[233,70]],[[242,57],[243,69]],[[250,59],[253,68]]])await L([95,114,99],ps,2);
const rust=[148,76,58],rustLight=[183,111,77],rustDark=[105,54,49];
await P(rustDark,[[219,106],[237,109],[253,104],[263,112],[267,123],[253,131],[232,129],[215,122]]);
await P(rust,[[219,107],[233,113],[250,110],[260,111],[264,120],[252,125],[232,124],[219,119]]);
await P(rust,[[242,125],[254,125],[258,148],[253,169],[252,192],[243,198],[233,193],[237,167],[238,144]]);
await L(rustLight,[[225,112],[237,117],[253,115]],1);
await L(rustLight,[[247,132],[248,151],[243,174],[242,188]],1);
await L(rustDark,[[253,136],[253,153],[250,168]],2);
for(const x of [236,240,244,248])await L(rustDark,[[x,192],[x-1,199]],2);
// A compact hand from existing upstream seed 1903; actual scaled/rotated outline through native polygon tool.
let plans=JSON.parse(fs.readFileSync(require('node:path').resolve(__dirname,'../v19/upstream-trajectories.json'),'utf8')),p=plans[2].paths[0];A.equal(p.length,84);
let merged=[...p.slice(0,22),...cubic(p[21],[-.5,-18.5],[13.2,-19.2],p[72],16).slice(1),...p.slice(73)];
let angle=Math.PI*55/180,co=Math.cos(angle),si=Math.sin(angle);
let map=([x,y])=>{let xx=(x-3.1)*1.45,yy=y*1.35;return [240+xx*co-yy*si,181+xx*si+yy*co]};
let raw=merged.map(map),ps=[];for(let xy of raw){if(!ps.length||Math.hypot(xy[0]-ps.at(-1)[0],xy[1]-ps.at(-1)[1])>2.2)ps.push(xy)}
if(Math.hypot(ps[0][0]-ps.at(-1)[0],ps[0][1]-ps.at(-1)[1])<2)ps.pop();
A(ps.length>=8&&ps.length<=64);
await P([119,59,49],ps);r.model={seed:1903,sourcePoints:84,retainedBeforeResample:34,transformedPoints:ps.length,scale:[1.45,1.35],rotationDegrees:55};
await L([179,104,75],[[.4,-5.1],[1.6,-7.2],[2.6,-9.6]].map(map),2);
await L([161,88,64],[[3.6,-11.8],[5.2,-12.6],[7.2,-12.1]].map(map),2);
await L([91,47,44],[[.2,-1.2],[6.3,.5]].map(map),1);
await snap('before.png');fs.writeFileSync('before-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.baseMs=Date.now()-t;console.log('READY '+JSON.stringify(r));let wait=Date.now();while(!fs.existsSync('review.json')&&Date.now()-wait<120000){A(mem()>=500);await q.p.waitForTimeout(300)}r.waitMs=Date.now()-wait;deadline=Date.now()+100000;
if(fs.existsSync('review.json')){let v=JSON.parse(fs.readFileSync('review.json'));r.review=v.note;for(const o of v.operations){if(o.type==='polygon')await P(o.color,o.points);else await L(o.color,o.points,o.opt??2);r.corrections++}}
await snap('after.png');fs.writeFileSync('intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'winter-figure-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
