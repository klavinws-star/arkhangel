'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict');
const {chromium}=require(process.env.ARKHANGEL_PLAYWRIGHT||require.resolve('playwright-core/package.json',{paths:[__dirname,require('path').resolve(__dirname,'../../../release-qa')]}).replace(/[\\/]package\.json$/,''));
const {ReliablePaint:Paint}=require('../v24/reliable-paint.cjs'),{fresh,resize,savePNG}=require('../v02/session.cjs');
const W=720,H=480,pt=([x,y])=>[x/W,y/H],C={paper:[226,211,179],sun:[184,79,59],fog:[187,183,159],mount:[141,158,150],deep:[49,78,79],water:[108,145,143],lightwater:[169,184,164],ink:[38,53,53],white:[248,239,210],shade:[197,207,194],cream:[231,224,198],darkwing:[61,76,76],gray:[119,139,136],gold:[180,139,81],red:[155,55,43],branch:[67,79,69],reed:[104,116,82],pale:[209,205,170]};
let browser,groups=0; const log=(stage)=>fs.writeFileSync('status.json',JSON.stringify({stage,groups,time:new Date().toISOString()})); const mem=()=>os.freemem()/1048576;
(async()=>{try{A(mem()>=1250);log('launch');browser=await chromium.launch({executablePath:process.env.ARKHANGEL_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});const q=await fresh(browser,{viewport:{width:1040,height:720}});const a=new Paint(q.p);await resize(a,W,H);
const P=async(c,ps)=>{A(mem()>500);await a.shape('polygon',ps.map(pt),C[c]);groups++};
const E=async(c,x,y,u,v)=>{await a.shape('ellipse',[[x,y],[u,v]].map(pt),C[c]);groups++};
const B=async(c,paths,opt=1)=>{await a.guard();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(C[c]);let r=await a.box();for(const path of paths){const v=path.map(t=>a.point(r,pt(t)));await q.p.mouse.move(...v[0]);await q.p.mouse.down();try{for(const t of v.slice(1))await q.p.mouse.move(...t)}finally{await q.p.mouse.up()}groups++}await a.guard()};
const curve=(ps)=>{let out=[ps[0]];for(let i=0;i<ps.length-1;i++){let a=ps[Math.max(0,i-1)],b=ps[i],c=ps[i+1],d=ps[Math.min(ps.length-1,i+2)];for(let j=1;j<=3;j++){let t=j/3;out.push([0,1].map(k=>Math.max(4,Math.min(k?476:716,.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t)))))}}return out};
const S=async(c,ps,opt=1)=>B(c,ps.map(curve),opt);
const snap=async(name)=>{await q.p.mouse.move(8,8);fs.writeFileSync(name+'.png',Buffer.from((await a.c.evaluate(c=>c.toDataURL('image/png'))).split(',')[1],'base64'));log(name)};
await a.tool('fill');await a.color(C.paper);await q.p.mouse.click(...a.point(await a.box(),pt([10,10])));groups++;
await E('sun',482,47,642,207);
await P('fog',[[4,264],[59,242],[100,231],[146,197],[181,211],[225,191],[257,216],[292,224],[338,256],[390,250],[425,273],[480,269],[540,250],[590,261],[650,236],[716,251],[716,335],[4,335]]);
await P('mount',[[4,285],[72,272],[119,251],[171,273],[219,255],[261,276],[320,270],[367,292],[432,280],[486,298],[548,281],[600,295],[655,264],[716,276],[716,353],[4,353]]);
await P('water',[[4,313],[716,313],[716,476],[4,476]]);
await P('lightwater',[[4,323],[126,320],[252,330],[377,324],[500,332],[716,324],[716,359],[589,351],[437,357],[293,346],[151,357],[4,348]]);
await S('pale',[[[20,338],[68,337],[106,340]],[[218,345],[264,342],[307,345]],[[453,337],[485,336],[526,338]],[[360,374],[402,370],[442,372],[477,370]],[[118,395],[156,392],[195,394]],[[512,405],[555,401],[599,402]]],1);
await P('deep',[[4,435],[46,426],[85,439],[133,424],[188,439],[230,432],[273,447],[330,439],[388,459],[438,453],[480,476],[4,476]]);
await snap('01-landscape');
// Flight direction to the right: elongated neck, trailing legs, wing shapes.
await S('ink',[[[344,270],[304,285],[258,304],[218,320],[174,330]],[[346,279],[310,296],[267,318],[217,338],[183,344]]],1);
await S('ink',[[[177,330],[164,327],[151,330]],[[183,344],[171,342],[158,346]]],2);
// Far wing, downward and behind body, dark flight feathers.
await P('darkwing',curve([[382,261],[363,291],[326,331],[285,361],[234,378],[244,358],[222,365],[231,348],[210,352],[234,327],[273,294],[316,267],[354,250]]));
await P('shade',curve([[380,254],[346,278],[304,308],[274,326],[245,334],[266,309],[303,283],[339,257],[365,249]]));
await P('cream',curve([[371,251],[339,271],[306,288],[277,301],[302,277],[339,251],[360,244]]));
// Near wing sweeps toward top left: separated primary feathers.
await P('darkwing',[[392,260],[350,255],[306,230],[264,195],[222,148],[190,100],[178,62],[194,72],[216,101],[211,71],[221,55],[243,91],[256,120],[248,69],[264,55],[287,99],[308,128],[302,85],[321,94],[341,139],[360,180],[391,213],[409,244]]);
await P('white',curve([[397,253],[358,245],[322,223],[285,190],[247,143],[217,91],[237,116],[257,137],[278,162],[266,104],[290,145],[310,173],[315,132],[338,174],[355,197],[381,213],[410,240]]));
await P('shade',curve([[400,253],[364,244],[326,220],[300,190],[271,158],[288,177],[321,195],[345,203],[380,219],[406,239]]));
await P('cream',curve([[390,240],[357,225],[329,198],[302,172],[323,190],[346,201],[374,209],[405,231]]));
await S('gray',[[[239,125],[263,158],[285,183]],[[282,147],[303,181],[329,204]],[[316,153],[337,185],[363,207]],[[344,191],[363,208],[383,220]]],2);
// Body taper and clean neck S-curve.
await P('white',curve([[318,260],[341,241],[368,229],[398,231],[426,242],[447,239],[470,222],[490,207],[515,196],[538,194],[550,200],[547,211],[532,215],[517,216],[496,225],[474,245],[449,265],[421,279],[386,287],[348,281],[319,275],[300,277]]));
await P('shade',curve([[316,270],[347,269],[377,273],[407,271],[436,258],[463,238],[488,219],[514,209],[535,208],[546,205],[540,214],[516,218],[492,232],[466,255],[440,273],[410,284],[376,286],[345,280]]));
await P('white',curve([[393,248],[417,250],[440,248],[465,230],[485,215],[509,201],[532,198],[540,201],[533,205],[510,209],[486,226],[466,245],[445,260],[417,270],[395,268]]));
// Head, crown, face and pointed bill.
await P('ink',curve([[523,197],[534,188],[548,189],[561,196],[566,205],[556,212],[540,214],[529,209]]));
await P('white',curve([[525,197],[535,190],[547,191],[553,197],[550,204],[539,208],[528,205]]));
await P('red',curve([[536,190],[543,187],[551,190],[555,195],[547,196],[539,194]]));
await P('gold',[[558,198],[591,204],[561,208],[554,205]]);
await E('ink',546,197,550,201);
await S('cream',[[[343,254],[360,247],[380,249]],[[374,260],[397,264],[416,259]]],2);
await snap('02-flight');
// Foreground marsh plants: asymmetrical frame and a few deliberate pale seed heads.
await P('deep',[[552,476],[583,457],[625,450],[664,439],[716,425],[716,476]]);
await S('branch',[[[690,474],[678,421],[660,361],[650,300]],[[678,476],[646,428],[621,378],[608,337]],[[702,476],[700,413],[710,362]],[[634,476],[606,434],[581,408]],[[52,475],[68,442],[82,399]]],0);
await S('reed',[[[684,445],[661,401],[625,382]],[[671,430],[689,394],[707,384]],[[648,446],[625,417],[591,405]],[[614,457],[592,442],[565,435]],[[62,452],[43,430],[24,427]],[[76,425],[100,404],[119,398]]],1);
await P('branch',curve([[643,310],[642,291],[647,273],[652,282],[656,301],[653,317]]));
await P('branch',curve([[604,349],[600,332],[602,312],[608,316],[613,333],[611,352]]));
await P('branch',curve([[707,371],[705,351],[710,332],[715,345],[714,367]]));
await S('gold',[[[648,281],[650,297],[650,308]],[[606,319],[608,331],[608,342]],[[709,342],[710,355]]],2);
await S('pale',[[[30,416],[55,414],[76,417]],[[294,394],[323,391],[349,392]],[[455,423],[490,420],[524,422]]],2);
await snap('03-finish');
const result=await savePNG(a,'crane-at-dawn.png');fs.writeFileSync('complete.json',JSON.stringify({groups,mode:'headless JSPaint UI gestures',nativeMSPaint:false,imageGen:false,canvasWriteAPI:false,result,colorRecoveries:a.colorRecoveries.length},null,2));log('done');await q.c.close();await browser.close();
}catch(e){fs.writeFileSync('error.txt',String(e.stack||e));log('error');if(browser)await browser.close().catch(()=>{});process.exitCode=1}})();