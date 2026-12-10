'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=600,H=300,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
const mix=(a,b,t)=>a.map((x,i)=>Math.round(x+(b[i]-x)*t));
const mid=(a,b)=>a.map((x,i)=>(x+b[i])/2),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function ds(p,a,b){let d=b.map((x,i)=>x-a[i]),l=d[0]**2+d[1]**2,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/l)):0;return dist(p,a.map((x,i)=>x+d[i]*t))}
function adaptive(a,b,c,d,eps=0.7,max=16){let out=[a];function f(a,b,c,d,n){if(n>=10||(Math.max(ds(b,a,d),ds(c,a,d))<=eps&&dist(a,d)<=max)){out.push(d);return}let ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),abc=mid(ab,bc),bcd=mid(bc,cd),m=mid(abc,bcd);f(a,ab,abc,m,n+1);f(m,bcd,cd,d,n+1)}f(a,b,c,d,0);return out}
(async()=>{let b,c,r={status:'FAIL',groups:0,corrections:0,memory:[mem()]};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:850,height:620}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+200000;const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const P=async(col,ps)=>{gate();await a.shape('polygon',ps.map(pt),col);r.groups++};
const R=async(col,x,y,X,Y)=>{gate();await a.shape('rect',[[x,y],[X,Y]].map(pt),col);r.groups++};
const L=async(col,ps,opt=0)=>{gate();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(col);await a.stroke(ps.map(pt));r.groups++};
const B=async(col,curves,opt=0)=>L(col,curves.flatMap((v,i)=>adaptive(...v).slice(i?1:0)),opt);
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
await a.tool('fill');await a.color([35,48,64]);await q.p.mouse.click(...a.point(await a.box(),pt([10,10])));
// Separate close-up of a sloping roof: dark timber under one continuous irregular snow mass.
await R([57,78,99],8,8,194,292);
await P([58,44,43],[[12,187],[98,90],[190,167],[190,275],[12,275]]);
await P([92,63,52],[[12,187],[98,110],[190,184],[190,200],[98,127],[12,206]]);
await P([119,146,173],[[12,161],[79,88],[94,75],[105,76],[119,87],[143,111],[171,134],[190,153],[190,180],[173,172],[156,158],[135,143],[112,122],[99,116],[88,122],[67,146],[46,170],[28,180],[12,182]]);
await P([165,185,203],[[12,161],[77,89],[92,73],[103,73],[115,82],[144,110],[175,135],[190,153],[190,162],[175,151],[155,135],[137,119],[111,99],[98,94],[85,103],[62,131],[40,156],[25,165],[12,170]]);
await B([194,210,220],[[[17,162],[45,146],[73,99],[91,82]],[[91,82],[99,74],[105,80],[118,89]]],0);
await B([141,166,190],[[[24,174],[45,163],[62,142],[79,121]]],0);
await B([91,119,150],[[[105,114],[132,131],[158,163],[186,174]]],0);
await L([116,144,167],[[38,175],[35,186],[33,190]],2);await L([116,144,167],[[148,154],[150,167],[149,173]],2);
await P([115,141,165],[[12,253],[40,239],[72,245],[101,256],[135,243],[167,234],[190,244],[190,288],[12,288]]);
await B([169,189,204],[[[13,253],[41,233],[72,249],[102,256]],[[102,256],[135,246],[170,227],[189,244]]],0);
await snap('roof-stage.png');
// Timber: broad log surfaces, dark joints, directional broken grain; no perfect repeated bands.
await R([53,40,39],202,8,398,292);
for(let i=0;i<6;i++){let y=21+i*44;await P(i%2?[102,73,56]:[115,79,58],[[207,y+4],[248,y],[310,y+3],[392,y-1],[392,y+33],[335,y+37],[270,y+34],[207,y+38]]);}
for(let i=0;i<6;i++){let y=21+i*44;await L([140,101,73],[[213,y+9],[248,y+7],[279,y+9],[307,y+9]],0);await L([140,101,73],[[324,y+10],[350,y+7],[386,y+6]],0);}
for(let i=0;i<6;i++){let y=21+i*44;await L([77,53,45],[[211,y+30],[248,y+28],[289,y+30],[342,y+29],[389,y+27]],0)}
for(const ps of [[[219,35],[241,32],[265,34]],[[285,77],[301,74],[328,76]],[[224,121],[244,118],[255,121]],[[335,166],[351,163],[384,165]],[[234,211],[260,207],[281,208]],[[291,253],[310,250],[340,251]]])await L([162,117,82],ps,2);
await B([62,44,39],[[[277,98],[293,86],[309,91],[321,99]],[[321,99],[302,103],[288,104],[277,98]]],2);
await L([62,44,39],[[296,98],[304,96],[308,98]],2);
await snap('wood-stage.png');
// Window: warm source, darker frame, jamb highlights and reflected light on wood below.
await R([61,52,53],406,8,592,292);
await P([83,63,56],[[416,65],[580,65],[588,231],[413,235]]);
for(let y of [83,118,153,188,223])await L([55,42,42],[[410,y],[589,y-2]],2);
await R([40,33,36],448,58,555,184);
await R([111,73,48],454,63,550,180);
await R([177,109,60],461,69,542,173);
await R([240,174,88],468,75,535,166);
await R([251,213,137],473,78,528,130);
await L([255,234,170],[[477,81],[496,80],[523,82]],0);
await R([91,61,44],499,72,505,168);await R([91,61,44],465,118,538,124);
await L([208,142,72],[[450,185],[555,185]],0);
await L([142,93,61],[[459,193],[501,195],[543,193]],0);
await L([118,80,61],[[464,204],[502,205],[536,203]],0);
await P([107,130,155],[[408,250],[438,242],[468,249],[503,238],[548,246],[590,236],[590,288],[408,288]]);
await B([157,170,182],[[[418,263],[451,241],[495,264],[529,253]],[[529,253],[558,243],[579,246],[589,249]]],0);
await snap('before.png');r.baseMs=Date.now()-t;r.memory.push(mem());console.log('READY '+JSON.stringify(r));
let wait=Date.now();while(!fs.existsSync('review.json')&&Date.now()-wait<100000){A(mem()>=500,'RAM review');await q.p.waitForTimeout(300)}r.waitMs=Date.now()-wait;deadline=Date.now()+65000;
if(fs.existsSync('review.json')){const v=JSON.parse(fs.readFileSync('review.json','utf8'));r.review=v.note;for(const o of v.operations){if(o.type==='polygon')await P(o.color,o.points);else if(o.type==='rect')await R(o.color,...o.coords);else if(o.type==='curve')await B(o.color,o.curves,o.opt??0);else await L(o.color,o.points,o.opt??0);r.corrections++}}
await snap('after.png');fs.writeFileSync('intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'material-studies-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
