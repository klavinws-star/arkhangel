'use strict';
const {Paint}=require('../v02/adapter.cjs'),{fresh,resize,savePNG}=require('../v02/session.cjs'),{chromium}=require('../../../release-qa/node_modules/playwright-core'),fs=require('fs'),os=require('os'),A=require('assert/strict');
const W=900,H=620,pt=([x,y])=>[Math.max(.005,Math.min(.995,x/W)),Math.max(.005,Math.min(.995,y/H))],mem=()=>Math.round(os.freemem()/1048576);
const C={sky:[34,52,80],sky2:[47,71,99],mist:[77,105,126],moon:[255,224,170],far:[77,103,127],mid:[54,82,106],snow:[213,230,232],snow2:[175,204,217],shadow:[130,167,188],dark:[25,48,59],pine:[33,72,77],pine2:[58,104,101],pine3:[103,144,133],gold:[249,196,110],wood:[135,83,60],woodlight:[189,122,77],wooddark:[85,57,51],roof:[62,84,100],window:[255,218,141],amber:[225,157,86],red:[168,60,58],redlit:[224,91,73],reddark:[106,43,52],skin:[217,158,112],skinlight:[246,195,145],hair:[69,49,45],coat:[47,86,105],coatlight:[79,126,139],boots:[44,51,62],robot:[78,147,178],robotlight:[152,208,218],robotdark:[39,82,119],screen:[28,55,78],white:[243,242,217],green:[80,139,92],greendark:[41,83,65]};
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()]};try{A(mem()>=1250,'RAM gate');b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:false,args:['--window-position=1920,359','--window-size=1780,1000']});const q=await fresh(b,{viewport:{width:1350,height:820}});c=q.c;const cd=await c.newCDPSession(q.p);const wi=await cd.send('Browser.getWindowForTarget');await cd.send('Browser.setWindowBounds',{windowId:wi.windowId,bounds:{windowState:'normal'}});await cd.send('Browser.setWindowBounds',{windowId:wi.windowId,bounds:{left:1920,top:359,width:1780,height:1000}});await q.p.bringToFront();const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();
const g=()=>{A(mem()>=500,'RAM gate');A(Date.now()-t<240000,'deadline')};
const col=k=>C[k]||k;
const P=async(k,ps)=>{g();await a.shape('polygon',ps.map(pt),col(k));r.groups++};
const E=async(k,x,y,X,Y)=>{g();await a.shape('ellipse',[[x,y],[X,Y]].map(pt),col(k));r.groups++};
const R=async(k,x,y,X,Y)=>{g();await a.shape('rect',[[x,y],[X,Y]].map(pt),col(k));r.groups++};
const L=async(k,ps,kind='brush')=>{g();await a.paintStroke(ps.map(pt),col(k),kind);r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
const stage=async n=>{console.log('STAGE '+n+' '+r.groups);await snap(n+'.png')};
await a.tool('fill');await a.color(C.sky);await q.p.mouse.click(...a.point(await a.box(),[.04,.04]));
// Night, moon and mountain silhouettes.
await E('moon',677,53,753,129);
await P('far',[[5,284],[93,228],[164,164],[202,209],[249,155],[301,225],[360,183],[416,239],[470,197],[535,241],[585,181],[634,226],[692,197],[760,255],[895,216],[895,375],[5,375]]);
await P('snow2',[[134,191],[164,164],[202,209],[182,198],[171,207],[161,186],[149,199]]);
await P('snow2',[[217,191],[249,155],[301,225],[273,198],[255,204],[245,181],[230,197]]);
await P('mid',[[5,331],[79,278],[148,299],[236,253],[293,289],[354,263],[434,312],[510,278],[575,299],[663,254],[739,293],[822,273],[895,303],[895,413],[5,413]]);
await P('snow2',[[5,366],[130,345],[230,364],[341,343],[461,366],[575,345],[694,369],[810,343],[895,353],[895,615],[5,615]]);
await P('snow',[[5,432],[115,400],[237,415],[339,389],[459,418],[573,394],[687,421],[787,387],[895,407],[895,615],[5,615]]);
await P('shadow',[[5,511],[141,478],[259,493],[348,481],[462,509],[520,553],[405,563],[279,550],[146,572],[5,554]]);
await P('snow2',[[525,473],[680,435],[755,430],[895,448],[895,475],[742,458],[644,473],[569,497]]);
await stage('01-landscape');
// Cottage on right, warm windows and roof snow.
await P('wooddark',[[601,395],[815,395],[848,434],[628,452]]);
await P('woodlight',[[615,279],[762,279],[762,415],[615,415]]);
await P('wood',[[762,279],[824,254],[824,391],[762,415]]);
await R('wooddark',780,203,802,275);
await P('roof',[[592,282],[684,190],[753,172],[843,255],[762,295]]);
await P('roof',[ [592,282],[684,190],[780,282] ]);
await P('snow',[[588,278],[684,184],[755,166],[849,251],[832,262],[753,185],[690,201],[609,286]]);
await P('snow2',[[684,184],[780,278],[763,291],[682,202],[609,286],[588,278]]);
await R('wooddark',635,310,672,353);await R('window',640,315,667,348);
await R('wooddark',706,310,743,353);await R('window',711,315,738,348);
await R('wooddark',679,361,702,415);
await P('window',[[777,309],[806,298],[806,337],[777,348]]);
await L('wooddark',[[653,315],[653,348]],'pen');await L('wooddark',[[724,315],[724,348]],'pen');
await L('wooddark',[[640,332],[667,332]],'pen');await L('wooddark',[[711,332],[738,332]],'pen');
for(const y of [298,366,382,398])await L('wood',[[620,y],[756,y]],'pen');
await P('gold',[[641,414],[673,414],[704,458],[615,458]]);
await P('snow',[[618,414],[674,417],[666,425],[611,425]]);
await stage('02-cottage');
// Large asymmetrical decorated fir and smaller naturally irregular distant evergreens.
function tree(x,y,h,w){const a=y-h;return [[x,a],[x+w*.15,a+h*.18],[x+w*.44,a+h*.30],[x+w*.23,a+h*.29],[x+w*.72,a+h*.49],[x+w*.43,a+h*.45],[x+w*.87,a+h*.64],[x+w*.56,a+h*.60],[x+w,a+h*.85],[x+w*.30,a+h*.76],[x+w*.12,y],[x-w*.12,y],[x-w*.21,a+h*.78],[x-w*.90,a+h*.89],[x-w*.63,a+h*.66],[x-w*.84,a+h*.70],[x-w*.40,a+h*.48],[x-w*.60,a+h*.52],[x-w*.18,a+h*.27]]}
await P('pine',tree(111,476,310,102));await P('pine2',[[111,177],[94,245],[67,275],[86,270],[51,335],[72,324],[22,411],[65,395],[48,441],[102,424],[107,472],[114,472]]);
await P('pine',tree(856,397,190,37));await P('pine2',tree(557,362,113,28));
await P('pine3',[[110,204],[98,249],[75,266],[96,263],[90,283],[118,271],[132,281],[120,254]]);
await P('snow2',[[77,319],[52,348],[82,338],[110,345],[142,336],[151,346],[136,325],[110,334]]);
await P('snow',[[45,404],[26,426],[57,418],[84,428],[111,413],[144,425],[173,418],[182,432],[183,413],[152,407],[115,405],[85,411]]);
await P('gold',[[111,148],[118,163],[135,165],[122,176],[125,192],[111,183],[96,192],[99,176],[86,165],[103,163]]);
await L('gold',[[75,283],[91,297],[110,303],[132,302],[150,291]],'pen');
await L('gold',[[52,350],[76,365],[108,372],[142,367],[164,351]],'pen');
await L('gold',[[31,426],[60,439],[103,447],[147,440],[183,423]],'pen');
for(const [x,y,k] of [[85,278,'redlit'],[129,315,'gold'],[68,373,'redlit'],[145,383,'redlit'],[107,411,'gold'],[170,424,'gold']])await E(k,x-5,y-5,x+5,y+5);
await stage('03-tree');
// Foreground shadows and two friends, human in red cap.
await E('shadow',253,548,464,591);await E('shadow',434,548,612,591);
await P('boots',[[320,505],[350,505],[350,555],[369,564],[368,578],[319,578]]);
await P('boots',[[365,505],[393,505],[397,552],[412,563],[413,578],[365,578]]);
await P('coat',[[324,363],[388,363],[412,401],[401,512],[316,512],[306,404]]);
await P('coatlight',[[322,376],[345,370],[353,467],[345,503],[324,502],[316,404]]);
await P('reddark',[[312,398],[296,420],[273,470],[291,480],[324,429]]);
await P('red',[[384,387],[400,390],[427,423],[450,441],[441,459],[414,445],[391,426]]);
await P('skinlight',[[441,441],[453,438],[464,448],[459,459],[445,459],[440,453]]);
await E('hair',315,273,394,366);
await E('skin',320,284,390,368);await P('skinlight',[[327,304],[346,293],[367,302],[368,339],[355,356],[338,351],[326,334]]);
await P('hair',[[320,307],[322,287],[348,279],[380,286],[391,303],[381,311],[366,299],[347,300],[334,309]]);
await E('red',310,245,391,307);await P('redlit',[[318,281],[322,266],[341,252],[364,252],[378,265],[356,262],[337,273],[331,287]]);
await R('white',307,289,394,307);await E('white',378,239,401,262);
await E('dark',339,319,346,327);await E('dark',369,319,376,327);
await L('hair',[[345,345],[353,349],[363,347],[369,342]],'pen');
await P('red',[[316,366],[389,366],[391,382],[319,384]]);
await P('redlit',[[378,379],[393,379],[403,422],[386,427]]);
await L('gold',[[359,402],[359,492]],'pen');await E('gold',354,423,362,431);await E('gold',354,454,362,462);
// Robot with connected limbs and rounded visual silhouette.
await P('robotdark',[[472,509],[497,509],[497,554],[508,562],[508,578],[465,578],[465,559]]);
await P('robotdark',[[530,509],[555,509],[559,555],[571,562],[571,578],[527,578]]);
await P('robotdark',[[469,401],[550,401],[574,425],[565,513],[457,513],[451,425]]);
await P('robot',[[469,407],[549,407],[566,427],[559,505],[463,505],[458,428]]);
await P('robotlight',[[470,415],[487,415],[484,483],[468,490],[465,435]]);
await P('robotdark',[[457,420],[438,435],[447,458],[467,445]]);
await P('robotlight',[[447,440],[435,440],[432,450],[440,462],[452,456]]);
await P('robotdark',[[566,420],[585,431],[599,475],[584,482],[563,446]]);
await P('robotlight',[[583,469],[600,468],[606,484],[592,490],[582,482]]);
await P('robotdark',[[454,303],[474,280],[548,280],[571,302],[571,370],[550,392],[475,392],[454,371]]);
await P('robot',[[460,308],[477,286],[545,286],[565,305],[565,365],[547,385],[478,385],[460,366]]);
await P('robotlight',[[470,303],[481,291],[542,291],[550,300],[486,302],[475,315],[475,360],[467,355]]);
await P('screen',[[480,315],[545,315],[553,324],[553,357],[542,369],[483,369],[475,359],[475,324]]);
await E('robotlight',488,330,502,347);await E('robotlight',527,330,541,347);
await L('robotlight',[[503,352],[512,358],[520,358],[528,352]],'brush');
await L('robotdark',[[510,280],[510,262]],'brush');await E('gold',502,250,518,266);
await E('screen',493,433,531,470);await P('redlit',[[512,465],[499,451],[499,443],[505,439],[512,445],[519,439],[525,443],[525,451]]);
await stage('04-friends');
// Little creeper, quietly tucked beside the cabin.
await P('greendark',[[720,469],[758,469],[758,515],[769,515],[769,534],[741,534],[741,520],[730,520],[730,534],[708,534],[708,515],[720,515]]);
await R('green',704,437,774,482);await R('greendark',715,448,730,460);await R('greendark',748,448,763,460);
await P('greendark',[[733,460],[745,460],[745,468],[754,468],[754,477],[743,477],[743,472],[735,472],[735,477],[724,477],[724,468],[733,468]]);
await R('pine3',706,439,773,443);
// Deliberate star shapes and hand-lettered 2027 in upper left sky.
for(const [x,y] of [[46,56],[186,72],[319,45],[449,92],[573,44],[824,67],[860,143],[389,137]]){await L('white',[[x-3,y],[x+3,y]],'pen');await L('white',[[x,y-3],[x,y+3]],'pen')}
const digit={2:[[0,0],[22,0],[26,5],[26,15],[0,38],[0,43],[26,43]],0:[[4,0],[22,0],[26,5],[26,38],[22,43],[4,43],[0,38],[0,5],[4,0]],7:[[0,0],[26,0],[9,43]]};
for(const [i,n] of [2,0,2,7].entries())await L('moon',digit[n].map(([x,y])=>[62+i*36+x,78+y]),'brush');
await stage('05-complete');
await snap('live-final.png');const observed=await a.c.evaluate(e=>e.toDataURL('image/png'));fs.writeFileSync('live-intrinsic.png',Buffer.from(observed.split(',')[1],'base64'));r.saved=await savePNG(a,'new-year-2027.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;console.log('DONE '+JSON.stringify(r));fs.writeFileSync('live-results.json',JSON.stringify(r,null,2));
// Remain visible, idle, until the owner closes the dedicated window. No further drawing.
await new Promise(resolve=>b.on('disconnected',resolve));
}catch(e){r.error=e.message;console.log('FAIL '+JSON.stringify(r));fs.writeFileSync('live-results.json',JSON.stringify(r,null,2));if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'live-partial.png',timeout:2000})}catch{};if(b)await b.close().catch(()=>{});process.exitCode=1}})();