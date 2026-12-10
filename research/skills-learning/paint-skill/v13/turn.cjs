'use strict';
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),fs=require('fs'),os=require('os'),A=require('assert/strict');
const W=480,H=520,mem=()=>Math.round(os.freemem()/1048576);
const C={bg:[44,51,58],bg2:[53,63,69],guide:[125,145,145],coat:[47,66,72],coatlight:[73,91,93],scarf:[125,69,55],scarflight:[169,99,68],hair:[47,37,35],hairmid:[76,52,43],hairlight:[116,77,51],shadow:[143,89,72],mid:[189,130,99],light:[220,164,119],half:[205,148,109],bounce:[157,105,82],dark:[70,43,38],lip:[151,81,69],lowerlip:[181,112,89],white:[213,187,154],iris:[76,87,72],black:[38,39,35],spark:[244,219,176]};
const pt=p=>[p[0]/W,p[1]/H], norm=ps=>ps.map(pt);
function curve(s){let out=[];for(const p of s.flatMap((v,i)=>bezier(...v.map(pt),8).slice(i?1:0)))if(!out.length||Math.hypot((p[0]-out.at(-1)[0])*W,(p[1]-out.at(-1)[1])*H)>=4)out.push(p);if(out.length>2&&Math.hypot((out[0][0]-out.at(-1)[0])*W,(out[0][1]-out.at(-1)[1])*H)<4)out.pop();return out.length<=60?out:Array.from({length:60},(_,i)=>out[Math.floor(i*out.length/60)])}
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()]};try{A(mem()>=1250,'RAM gate');b=await launch();const q=await fresh(b,{viewport:{width:950,height:760}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();
const g=()=>{A(mem()>=500,'RAM gate');A(Date.now()-t<210000,'deadline')};
const col=k=>C[k]||k;
const P=async(k,ps)=>{g();await a.shape('polygon',norm(ps),col(k));r.groups++};
const V=async(k,s)=>{g();await a.shape('polygon',curve(s),col(k));r.groups++};
const E=async(k,x,y,X,Y)=>{g();await a.shape('ellipse',norm([[x,y],[X,Y]]),col(k));r.groups++};
const L=async(k,ps,kind='pen')=>{g();await a.paintStroke(norm(ps),col(k),kind);r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await q.p.waitForTimeout(100);await a.c.screenshot({path:n})};
const cap=async n=>fs.writeFileSync(n,Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),[.04,.04]));
// Construction: turn toward viewer's left, face axis left of cranial centre.
await E('guide',126,52,358,287);
await P('guide',[[145,146],[135,225],[140,280],[171,325],[202,354],[263,332],[312,281],[331,217]]);
await L('bg',[[208,68],[187,131],[177,185],[167,234],[180,284],[202,354]]);
await L('bg',[[142,181],[183,189],[246,185],[313,169]]);
await L('bg',[[141,248],[169,251],[232,247],[304,228]]);
await L('bg',[[152,290],[184,294],[237,283],[280,266]]);
await snap('turn-construction.png');
await a.shape('rect',norm([[3,3],[477,517]]),C.bg);
// warm light entering from upper left; shoulder silhouette and neck.
await V('coat',[[[20,516],[29,430],[88,414],[162,398]],[[162,398],[226,370],[288,370],[337,395]],[[337,395],[416,412],[450,441],[458,516]]]);
await P('coatlight',[[22,516],[48,448],[142,410],[183,438],[157,516]]);
await V('shadow',[[[193,305],[202,351],[192,377],[164,404]],[[164,404],[207,443],[271,450],[331,404]],[[331,404],[303,367],[294,319],[300,293]],[[300,293],[264,313],[227,321],[193,305]]]);
await V('mid',[[[198,335],[201,366],[185,390],[171,401]],[[171,401],[204,420],[228,426],[251,418]],[[251,418],[234,389],[239,368],[252,349]],[[252,349],[229,345],[208,342],[198,335]]]);
await V('hair',[[[127,182],[104,99],[142,49],[230,40]],[[230,40],[300,26],[361,67],[373,132]],[[373,132],[387,193],[355,244],[331,270]],[[331,270],[310,292],[286,289],[269,275]],[[269,275],[222,246],[161,237],[127,182]]]);
// Main head shadow silhouette including nose contour, asymmetric jaw.
await V('shadow',[[[154,118],[194,79],[267,82],[307,121]],[[307,121],[340,152],[339,214],[320,245]],[[320,245],[298,277],[277,305],[251,326]],[[251,326],[228,345],[198,353],[176,336]],[[176,336],[151,320],[143,293],[144,277]],[[144,277],[144,267],[137,257],[129,252]],[[129,252],[116,250],[115,239],[124,226]],[[124,226],[133,211],[135,194],[133,175]],[[133,175],[132,150],[141,133],[154,118]]]);
// Light family remains connected from forehead to near cheek to lower face.
await V('mid',[[[147,130],[170,100],[219,93],[251,106]],[[251,106],[270,122],[268,153],[251,175]],[[251,175],[237,193],[241,211],[255,224]],[[255,224],[269,239],[260,258],[242,278]],[[242,278],[222,301],[222,327],[196,339]],[[196,339],[167,329],[147,305],[145,277]],[[145,277],[144,268],[136,257],[129,252]],[[129,252],[116,250],[115,239],[124,226]],[[124,226],[133,211],[135,194],[133,175]],[[133,175],[132,150],[141,138],[147,130]]]);
await V('half',[[[153,127],[179,107],[217,102],[242,114]],[[242,114],[253,131],[249,155],[233,174]],[[233,174],[222,190],[222,210],[236,224]],[[236,224],[249,240],[234,257],[216,273]],[[216,273],[198,288],[195,306],[181,319]],[[181,319],[159,309],[150,290],[150,273]],[[150,273],[149,263],[137,254],[129,249]],[[129,249],[121,246],[121,238],[128,226]],[[128,226],[137,210],[140,192],[139,175]],[[139,175],[139,152],[145,139],[153,127]]]);
await V('light',[[[154,134],[175,116],[207,108],[225,115]],[[225,115],[230,130],[221,152],[204,166]],[[204,166],[193,180],[189,194],[194,211]],[[194,211],[204,224],[214,233],[208,245]],[[208,245],[192,262],[178,268],[161,269]],[[161,269],[151,262],[139,250],[130,248]],[[130,248],[123,246],[124,239],[130,228]],[[130,228],[140,212],[143,192],[143,173]],[[143,173],[143,153],[148,142],[154,134]]]);
await V('bounce',[[[315,214],[326,228],[310,251],[297,267]],[[297,267],[278,290],[263,309],[240,324]],[[240,324],[261,300],[267,278],[281,257]],[[281,257],[294,239],[303,222],[315,214]]]);
await E('mid',306,184,345,245);await P('shadow',[[319,196],[334,202],[331,221],[319,234],[314,220]]);
// Hair grouped as swept mass, leaving forehead asymmetrically exposed.
await V('hair',[[[128,171],[107,130],[119,87],[153,65]],[[153,65],[198,38],[254,44],[285,65]],[[285,65],[326,66],[353,98],[356,145]],[[356,145],[362,174],[346,198],[330,207]],[[330,207],[322,192],[316,181],[311,158]],[[311,158],[297,130],[264,113],[232,100]],[[232,100],[210,109],[178,117],[157,135]],[[157,135],[142,145],[140,158],[128,171]]]);
await V('hairmid',[[[135,126],[140,90],[178,62],[224,61]],[[224,61],[255,58],[273,67],[284,78]],[[284,78],[240,80],[196,100],[166,116]],[[166,116],[151,122],[143,128],[135,126]]]);
await V('hairmid',[[[285,85],[325,93],[344,117],[341,157]],[[341,157],[330,138],[318,117],[298,105]],[[298,105],[289,99],[285,94],[285,85]]]);
// eyes follow slanted brow axis; far eye smaller, both gaze left.
await P('mid',[[140,182],[151,171],[175,174],[184,189],[169,202],[145,198]]);
await P('shadow',[[205,182],[231,167],[259,176],[273,190],[246,207],[219,202]]);
await P('dark',[[143,187],[153,180],[168,183],[178,190],[164,195],[149,193]]);
await P('white',[[146,188],[154,183],[166,185],[173,190],[161,192],[150,191]]);
await E('iris',149,183,158,193);await E('black',150,184,154,192);
await P('dark',[[210,188],[228,178],[249,181],[263,190],[242,198],[223,196]]);
await P('white',[[215,188],[229,182],[247,185],[257,190],[241,194],[225,193]]);
await E('iris',222,181,235,195);await E('black',223,182,229,194);
await L('hairmid',[[142,174],[153,169],[169,170],[180,175]],'brush');
await L('hairmid',[[207,170],[226,162],[248,163],[263,170]],'brush');
// Nose and mouth: connected with existing shadow family, not outlined.
await P('half',[[182,181],[192,197],[187,218],[180,239],[163,247],[149,245],[157,236],[171,218]]);
await P('shadow',[[183,210],[192,222],[193,241],[182,254],[165,255],[149,249],[163,247],[177,239]]);
await L('dark',[[157,249],[164,246],[172,248]]);
await V('lip',[[[151,282],[164,276],[178,272],[190,276]],[[190,276],[204,273],[213,278],[226,281]],[[226,281],[208,288],[177,289],[151,282]]]);
await V('lowerlip',[[[153,283],[178,288],[205,286],[226,281]],[[226,281],[207,298],[178,299],[153,283]]]);
await L('dark',[[159,283],[179,285],[201,285],[221,282]]);
await P('shadow',[[174,305],[189,303],[207,301],[219,299],[211,307],[189,313]]);
await V('scarf',[[[152,397],[182,414],[222,431],[252,429]],[[252,429],[284,423],[309,404],[325,389]],[[325,389],[346,400],[338,425],[322,443]],[[322,443],[296,468],[240,482],[201,459]],[[201,459],[178,442],[154,423],[152,397]]]);
await P('scarflight',[[163,409],[204,437],[249,447],[285,440],[252,462],[206,455]]);
await snap('turn-before.png');r.memory.push(mem());console.log('READY');
const until=Date.now()+65000;while(!fs.existsSync('turn-review.json')&&Date.now()<until){if(mem()<500)throw Error('RAM review');await q.p.waitForTimeout(200)}
if(fs.existsSync('turn-review.json')){const p=JSON.parse(fs.readFileSync('turn-review.json','utf8'));r.review=p.note;r.corrections=p.operations.length;for(const o of p.operations){if(o.type==='stroke')await L(o.color,o.points,o.kind);else if(o.type==='polygon')await P(o.color,o.points);else if(o.type==='ellipse')await E(o.color,...o.points.flat());else throw Error('operation')}}
else r.review='no correction';
await snap('turn-after.png');await cap('turn-intrinsic-before.png');r.saved=await savePNG(a,'turn-export.png');await cap('turn-intrinsic-after.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'turn-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('turn-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})()