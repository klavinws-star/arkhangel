'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.ARKHANGEL_PLAYWRIGHT||require.resolve('playwright-core/package.json',{paths:[__dirname,require('path').resolve(__dirname,'../../../release-qa')]}).replace(/[\\/]package\.json$/,''));
const {ReliablePaint:Paint}=require('../v24/reliable-paint.cjs'),{fresh,resize,savePNG}=require('../v02/session.cjs');
const W=720,H=480,mode=process.argv[2]||'sketches';let browser,groups=0;
const log=stage=>fs.writeFileSync('status-'+mode+'.json',JSON.stringify({stage,groups,time:new Date().toISOString()}));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const gate=async(n)=>{for(let i=0;i<120;i++){if(fs.existsSync(n+'-review.json')){let r=JSON.parse(fs.readFileSync(n+'-review.json','utf8'));A(r.reviewed&&r.sha256===sha(n+'.png'));return}await new Promise(r=>setTimeout(r,1000))}throw Error('review gate timeout '+n)};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const curves=(ps,steps=3)=>{let o=[ps[0]];for(let i=0;i<ps.length-1;i++){let a=ps[Math.max(0,i-1)],b=ps[i],c=ps[i+1],d=ps[Math.min(ps.length-1,i+2)];for(let j=1;j<=steps;j++){let t=j/steps;o.push([0,1].map(k=>.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t)))}}return o};
const body=[[274,255],[296,233],[335,220],[376,226],[409,235],[445,231],[482,219],[518,213],[539,216],[548,225],[539,234],[519,234],[482,236],[447,248],[417,268],[379,285],[337,286],[306,278],[280,267]];
const near=[[345,247],[321,218],[292,174],[270,121],[244,63],[248,49],[258,56],[280,98],[301,128],[283,63],[288,47],[299,55],[322,109],[336,130],[327,72],[335,61],[345,72],[362,123],[371,148],[375,103],[384,96],[395,111],[400,158],[415,196],[410,224],[382,249]];
const far=[[365,248],[341,273],[305,310],[266,342],[225,369],[202,376],[197,370],[224,348],[203,355],[187,355],[187,348],[224,323],[202,335],[185,336],[185,328],[220,301],[252,275],[292,251],[336,234]];
const neck=[[408,237],[446,231],[485,218],[521,211],[541,214],[552,224],[542,235],[519,234],[481,237],[446,250],[417,267],[405,258]];
const poses=[{id:'A',sx:548,sy:109,sun:48,h:300,scale:.91,dx:16,dy:14,near:1,far:1,reverse:false},{id:'B',sx:145,sy:104,sun:43,h:279,scale:.91,dx:22,dy:10,near:.72,far:1.04,reverse:true},{id:'C',sx:535,sy:206,sun:36,h:323,scale:1.03,dx:-10,dy:-12,near:1.07,far:.62,reverse:false}];
function T(o,p,wing){let [x,y]=p;if(wing==='near')y=245+(y-245)*o.near;if(wing==='far')y=250+(y-250)*o.far;x=360+(x-360)*o.scale+o.dx;y=245+(y-245)*o.scale+o.dy;if(o.reverse)x=720-x;return [x,y]}
async function setup(w,h){let q=await fresh(browser,{viewport:{width:1040,height:720}}),a=new Paint(q.p);await resize(a,w,h);let pt=([x,y])=>[clamp(x/W,.006,.994),clamp(y/H,.006,.994)];const P=async(c,ps)=>{A(os.freemem()/1048576>500);await a.shape('polygon',ps.map(pt),c);groups++};const E=async(c,x,y,u,v)=>{await a.shape('ellipse',[[x,y],[u,v]].map(pt),c);groups++};const fill=async c=>{await a.tool('fill');await a.color(c);await q.p.mouse.click(...a.point(await a.box(),pt([10,10])));groups++};
const B=async(c,paths,opt=1)=>{await a.guard();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(c);let r=await a.box();for(const path of paths){const v=path.map(t=>a.point(r,pt(t)));await q.p.mouse.move(...v[0]);await q.p.mouse.down();try{for(const t of v.slice(1))await q.p.mouse.move(...t)}finally{await q.p.mouse.up()}groups++}await a.guard()};
const snap=async(name)=>{await q.p.mouse.move(8,8);fs.writeFileSync(name+'.png',Buffer.from((await a.c.evaluate(c=>c.toDataURL('image/png'))).split(',')[1],'base64'));log(name)};
return {q,a,P,E,B,fill,snap};}
const gray=v=>[v,v,v];
async function block(s,o){const {P,E,B,fill,snap}=s;await fill(gray(215));await E(gray(238),o.sx-o.sun,o.sy-o.sun,o.sx+o.sun,o.sy+o.sun);await P(gray(171),[[4,o.h-17],[110,o.h-65],[190,o.h-93],[270,o.h-48],[350,o.h-33],[440,o.h-44],[520,o.h-25],[625,o.h-66],[716,o.h-23],[716,476],[4,476]]);await P(gray(132),[[4,o.h],[716,o.h],[716,476],[4,476]]);await P(gray(72),[[4,442],[110,426],[190,449],[270,460],[325,476],[4,476]]);let tr=(p,k)=>p.map(v=>T(o,v,k));await B(gray(60),[[[276,263],[231,275],[174,290],[135,296]],[[281,270],[232,285],[180,302],[142,306]]].map(p=>tr(p)),1);await P(gray(85),tr(far,'far'));await P(gray(85),tr(near,'near'));await P(gray(235),tr(body));await P(gray(65),tr(neck));await P(gray(65),tr([[539,216],[577,226],[539,234]]));}
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
const c={skyTop:[120,139,145],skyLow:[236,199,151],mist:[181,171,153],mount:[132,150,151],water:[87,125,133],dark:[39,56,60],shadow:[116,139,149],mid:[182,193,186],light:[231,224,199],cream:[252,236,205],wing:[57,69,76],wingMid:[93,107,117],warm:[218,177,127],reed:[48,65,58]};
(async()=>{try{A(os.freemem()/1048576>1250);browser=await chromium.launch({executablePath:process.env.ARKHANGEL_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});if(mode==='sketches'){for(let o of poses){let s=await setup(360,240);await block(s,o);await s.snap('sketch-'+o.id);await s.q.c.close()}fs.writeFileSync('sketches.json',JSON.stringify(poses,null,2));log('done');await browser.close();return}
let ch=JSON.parse(fs.readFileSync('choice.json','utf8'));let o=poses.find(v=>v.id===ch.id);A(o&&ch.reviewed&&ch.sha256===sha('sketch-'+o.id+'.png'));let s=await setup(W,H),{P,E,B,fill,snap,a,q}=s;let tr=(p,k)=>p.map(v=>T(o,v,k));let shape=(col,ps,k)=>P(col,tr(ps,k));let softshape=(col,ps,k)=>shape(col,curves(ps,2),k);let strokes=(col,paths,opt=1,k)=>B(col,paths.map(p=>tr(curves(p,3),k)),opt);let seed=123456;const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
// Tone plate is a real separate Paint canvas, not an image imported into the color pass.
await block(s,o);await snap('01-tone');await gate('01-tone');await s.q.c.close();s=await setup(W,H);({P,E,B,fill,snap,a,q}=s);
await fill(c.skyTop);
// Low contrast layered washes, real filled shapes. Irregular horizontal boundaries, no imported raster.
for(let i=0;i<12;i++){let y=25+i*21,col=mix(c.skyTop,c.skyLow,(i+1)/12),p=[];for(let x=4;x<=716;x+=89)p.push([x,y+5*Math.sin(x*.012+i*.43)+2*Math.sin(x*.035)]);p.push([716,y+2],[716,476],[4,476]);await P(col,p)}
await E([229,186,135],o.sx-o.sun-7,o.sy-o.sun-7,o.sx+o.sun+7,o.sy+o.sun+7);await E([250,214,155],o.sx-o.sun,o.sy-o.sun,o.sx+o.sun,o.sy+o.sun);
const ridge=[[4,280],[65,261],[111,248],[163,205],[195,221],[231,208],[279,248],[326,256],[385,280],[444,267],[496,275],[550,252],[607,224],[651,235],[716,264]];
let shift=o.h-300;
await P(c.mist,[...curves(ridge.map(([x,y])=>[x,y+shift]),2),[716,476],[4,476]]);
await P(c.mount,[...curves([[4,297],[61,280],[110,268],[165,284],[221,264],[265,282],[328,284],[391,298],[460,288],[520,300],[579,279],[648,272],[716,291]].map(([x,y])=>[x,y+shift]),2),[716,476],[4,476]]);
await P(c.water,[[4,o.h],[716,o.h],[716,476],[4,476]]);
for(let i=0;i<5;i++){let y=o.h+15+i*(465-o.h)/5;let p=[];for(let x=4;x<716;x+=79)p.push([x,y+3*Math.sin(x*.02+i)]);p.push([716,y],[716,476],[4,476]);await P(mix([132,155,153],[65,103,116],i/4),p)}
// Water mark distribution follows distance and sun reflection, rather than a uniform stripe pattern.
for(let j=0;j<4;j++){let paths=[];for(let i=0;i<13;i++){let y=o.h+5+rnd()*(465-o.h),d=(y-o.h)/(480-o.h),x=10+rnd()*650,len=5+d*(12+rnd()*40);paths.push([[x,y],[Math.min(713,x+len*.5),y-1+rnd()*2],[Math.min(715,x+len),y+rnd()*2]])}await B([[110,140,144],[151,169,161],[79,119,128],[181,183,158]][j],paths,j===2?2:1)}
for(let j=0;j<3;j++){let paths=[];for(let i=0;i<12;i++){let y=o.h+4+rnd()*(465-o.h),d=(y-o.h)/(480-o.h),x=o.sx+(rnd()-.5)*(45+130*d),len=6+rnd()*d*45;paths.push([[clamp(x,5,700),y],[clamp(x+len,6,716),y+(rnd()-.5)*2]])}await B([[176,173,145],[211,192,147],[235,204,157]][j],paths,j===0?1:2)}
// Atmospheric ridge strokes are close in value, concentrated along the slopes.
await B([164,164,151],[[[88,263+shift],[115,253+shift],[150,225+shift]],[[170,224+shift],[195,241+shift],[232,231+shift]],[[567,252+shift],[606,232+shift],[629,243+shift]]],1);
await P([59,82,80],[[4,440],[48,429],[96,438],[145,431],[201,450],[256,458],[295,476],[4,476]]);
await snap('02-color-environment');await gate('02-color-environment');
// Legs behind the body: two tapering connected lengths, toes grouped.
await strokes(c.dark,[[[287,265],[246,277],[205,291],[160,299],[134,304]],[[292,271],[251,288],[209,306],[167,314],[142,318]]],1);
await strokes([130,128,112],[[[274,269],[244,278],[209,290]],[[256,287],[225,299],[196,306]]],2);
await strokes(c.dark,[[[135,304],[124,302],[116,307]],[[142,318],[133,317],[125,321]]],2);
// Far and near wings have white primaries, black secondaries and a connected shoulder.
await shape(c.wing,far,'far');await softshape(c.mid,[[368,243],[337,253],[302,276],[273,300],[244,329],[216,352],[205,365],[223,358],[250,339],[280,320],[313,292],[345,274],[373,256]],'far');
await shape(c.light,[[353,241],[322,246],[285,264],[251,284],[219,309],[191,329],[208,327],[237,310],[213,339],[232,334],[260,314],[238,349],[256,337],[287,308],[321,285],[350,269],[374,251]],'far');
await shape(c.wing,near,'near');
await shape(c.light,[[345,242],[321,216],[293,173],[270,121],[244,63],[248,49],[258,56],[280,98],[301,128],[283,63],[288,47],[299,55],[322,109],[336,130],[327,72],[335,61],[345,72],[362,123],[371,148],[375,103],[384,96],[395,111],[400,158],[407,186],[385,174],[370,163],[351,165],[334,176],[331,198],[348,221],[369,237]],'near');
await softshape(c.mid,[[369,239],[343,218],[324,190],[309,158],[322,175],[343,187],[360,183],[376,179],[393,190],[409,213],[397,232]],'near');
await softshape(c.cream,[[354,230],[328,199],[306,165],[291,132],[315,164],[337,185],[352,190],[374,181],[390,194],[398,212],[386,231]],'near');
// Body modeled in four overlapping broad tones with tapered shoulder and belly.
await softshape(c.shadow,body);await softshape(c.mid,[[278,258],[299,239],[335,225],[370,230],[398,237],[424,246],[417,262],[387,276],[351,280],[311,270]]);
await softshape(c.light,[[283,251],[308,235],[341,222],[373,228],[402,238],[410,250],[389,261],[354,265],[321,261],[294,258]]);
await softshape(c.cream,[[308,239],[335,229],[362,231],[382,237],[395,245],[375,250],[345,249],[324,245]]);
await softshape(c.dark,neck);
await softshape([72,89,93],[[411,239],[444,233],[481,221],[518,215],[538,218],[544,225],[518,225],[480,230],[447,243],[420,259]]);
await softshape(c.light,[[526,215],[535,211],[545,213],[552,220],[550,228],[541,230],[535,225],[527,223]]);
await shape([155,126,91],[[548,219],[584,225],[549,231],[543,228]]);
await softshape([154,65,48],[[530,213],[535,208],[544,210],[550,214],[541,216]]);
await strokes([25,36,37],[[[543,220],[545,220]]],2);
await snap('03-form');await gate('03-form');
// Directional feather strokes following the fan. Long tapered edges and short coverts.
await strokes([124,145,151],[[[251,61],[269,103],[294,149],[331,198]],[[291,63],[305,108],[326,148],[349,181]],[[337,77],[346,116],[367,155],[382,183]],[[383,110],[390,144],[395,171]],[[276,118],[297,154],[321,183]],[[321,175],[340,205],[363,224]]],2,'near');
await strokes(c.cream,[[[251,61],[266,94],[284,126]],[[290,60],[302,98],[318,130]],[[335,74],[345,108],[358,137]],[[383,109],[388,133],[394,150]],[[310,174],[330,201],[350,222]]],1,'near');
await strokes(c.wingMid,[[[403,211],[390,200],[374,192]],[[407,219],[393,208],[380,202]],[[403,228],[389,216],[374,208]],[[394,235],[379,223],[365,217]],[[385,240],[371,229],[356,224]]],2,'near');
await strokes([197,208,198],[[[202,326],[231,310],[263,288]],[[220,333],[252,311],[279,288]],[[245,339],[269,319],[298,292]],[[272,316],[296,295],[322,278]]],2,'far');
await strokes([118,139,145],[[[215,359],[247,341],[275,318]],[[241,347],[270,327],[297,302]],[[285,322],[311,299],[338,276]]],2,'far');
await strokes(c.mid,[[[292,252],[312,248],[332,251]],[[307,260],[328,263],[347,267]],[[333,271],[351,274],[369,270]],[[359,260],[379,257],[398,249]]],2);
await strokes(c.cream,[[[307,240],[326,233],[342,234]],[[345,237],[359,238],[375,243]],[[390,240],[408,242],[422,239]]],2);
await strokes([181,158,121],[[[551,222],[568,225],[579,225]]],2);
await strokes([173,180,167],[[[533,216],[540,215]],[[420,237],[440,234],[457,229]]],2);
// A few foreground reed clusters, tapering leaves and light only on the lit edge.
let reeds=[[[42,475],[52,438],[67,401],[76,382]],[[72,475],[80,430],[91,408]],[[20,475],[26,449],[18,424]],[[676,475],[662,426],[646,375]],[[697,475],[698,430],[712,395]],[[650,475],[622,439],[598,423]]];
await B(c.reed,reeds.map(p=>curves(p,4)),0);
await B([109,121,84],[[[48,447],[78,428],[108,422]],[[78,440],[59,417],[37,412]],[[667,443],[635,416],[613,411]],[[690,440],[706,419],[714,416]]].map(p=>curves(p,4)),1);
await B([184,160,103],[[[65,408],[72,389],[76,383]],[[648,381],[653,403],[661,425]],[[88,412],[91,404]],[[700,432],[711,398]]],2);
await snap('04-finish');const result=await savePNG(a,'crane-at-dawn-v2.png');fs.writeFileSync('complete.json',JSON.stringify({groups,choice:ch.id,mode:'headless JSPaint UI gestures',nativeMSPaint:false,imageGen:false,canvasWriteAPI:false,result,colorRecoveries:a.colorRecoveries.length,artQualified:false},null,2));log('done');await q.c.close();await browser.close();
}catch(e){fs.writeFileSync('error-'+mode+'.txt',String(e.stack||e));log('error');if(browser)await browser.close().catch(()=>{});process.exitCode=1}})();