'use strict';
const A=require('node:assert/strict'),fs=require('fs'),os=require('os'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=440,H=560,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
function smooth(ps,closed=false,n=2){for(let j=0;j<n;j++){let q=closed?[]:[ps[0]];for(let i=0;i<ps.length-(closed?0:1);i++){let a=ps[i],b=ps[(i+1)%ps.length];q.push(a.map((x,k)=>.75*x+.25*b[k]),a.map((x,k)=>.25*x+.75*b[k]))}if(!closed)q.push(ps.at(-1));ps=q}return ps}
function polygon(ps){let q=[];for(const p of smooth(ps,true,1))if(!q.length||Math.hypot(p[0]-q.at(-1)[0],p[1]-q.at(-1)[1])>=12)q.push(p);if(Math.hypot(q[0][0]-q.at(-1)[0],q[0][1]-q.at(-1)[1])<12)q.pop();return q.length>55?q.filter((_,i)=>i%2===0):q}
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()]};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:850,height:800}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();
const C={bg:[60,79,91],guide:[163,186,183],snow:[170,190,195],shadow:[116,145,159],contact:[83,111,125],ink:[35,48,54],pants:[62,70,72],pantlit:[89,99,96],pantshade:[46,59,65],boot:[51,46,43],sole:[37,40,44],leather:[102,78,60],coatdark:[29,65,68],coat:[48,101,103],coatlit:[74,132,129],coathalf:[59,116,115],seam:[35,83,86],fur:[197,171,127],furdark:[129,111,91],scarf:[163,79,45],scarflit:[211,130,66],hatdark:[111,42,45],hat:[166,60,54],hatlit:[203,86,67],skin:[201,145,107],skinlit:[235,181,137],skinshadow:[154,100,78],hair:[73,51,43],eye:[48,49,44]};
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()-t<200000,'deadline')};
const L=async(k,ps,opt=2,curve=true)=>{gate();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(C[k]||k);await a.stroke((curve&&ps.length>2?smooth(ps,false,1):ps).map(pt));r.groups++};
const P=async(k,ps,curved=true)=>{gate();await a.shape('polygon',(curved?polygon(ps):ps).map(pt),C[k]||k);r.groups++};
const E=async(k,x,y,X,Y)=>{gate();await a.shape('ellipse',[[x,y],[X,Y]].map(pt),C[k]||k);r.groups++};
const snap=async n=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:n})};
await a.tool('fill');await a.color(C.bg);await q.p.mouse.click(...a.point(await a.box(),pt([20,20])));
// Construct head, torso, pelvis and opposing limbs; stance is a walking step.
await E('guide',194,49,258,123);
await L('ink',[[227,56],[235,96],[231,119]],2);
await L('guide',[[229,122],[210,181],[221,268],[233,310]],2);
await L('guide',[[169,155],[253,166]],2,false);
await L('guide',[[180,282],[249,294]],2,false);
await L('guide',[[177,159],[151,223],[171,266]],0);
await L('guide',[[252,165],[278,224],[310,247]],0);
await L('guide',[[206,294],[180,377],[130,461],[109,478]],0);
await L('guide',[[240,294],[269,380],[288,471],[318,485]],0);
await snap('retry-construction.png');
await a.shape('rect',[[.005,.005],[.995,.995]],C.bg);
// Snow and distant trail, then cast shadow.
await P('snow',[[4,432],[97,415],[184,431],[290,413],[436,429],[436,556],[4,556]],false);
await E('shadow',83,478,351,518);await E('contact',95,489,170,503);await E('contact',263,492,340,509);
// Far leg, bent knee and boot, heel lifted.
await P('pantshade',[[193,278],[232,288],[218,344],[190,397],[151,458],[125,463],[112,448],[142,389],[163,340]]);
await P('pants',[[191,306],[211,313],[189,381],[156,428],[139,450],[125,444],[152,387]]);
await P('sole',[[113,436],[147,446],[151,467],[134,490],[92,489],[84,480],[99,463]],false);
await P('leather',[[113,436],[140,444],[144,463],[125,481],[92,480],[106,462]]);
await L('boot',[[104,460],[121,466],[135,462]],0);
// Forward leg, broader lit plane, bent fabric.
await P('pants',[[219,278],[258,282],[272,342],[283,384],[301,463],[286,479],[255,472],[245,415],[228,374],[212,333]]);
await P('pantlit',[[228,305],[247,310],[260,350],[269,384],[281,435],[274,456],[262,452],[247,395],[235,365]]);
await P('pantshade',[[249,382],[278,394],[271,410],[259,404]],false);
await L('pantshade',[[248,367],[257,376],[272,379]],0);
await L('pantlit',[[267,428],[272,439],[282,445]],0);
await P('sole',[[258,447],[292,446],[302,476],[329,487],[338,500],[323,507],[260,504],[250,493]],false);
await P('leather',[[258,447],[289,447],[294,475],[313,483],[329,493],[313,497],[259,494],[254,479]]);
await L('boot',[[259,457],[286,457],[289,480],[304,486]],0);
await L('fur',[[263,466],[283,469]],2,false);await L('fur',[[264,474],[288,477]],2,false);
// Far arm and mitten.
await P('coatdark',[[240,145],[268,154],[277,185],[285,211],[309,229],[316,251],[294,264],[265,245],[249,214],[233,180]]);
await P('coathalf',[[252,158],[267,164],[276,207],[291,225],[305,234],[298,245],[276,232],[260,205]]);
await P('hatdark',[[300,231],[317,234],[330,247],[333,259],[326,268],[309,265],[297,255]]);
await L('hatlit',[[312,239],[321,246],[324,256]],0);
// Hood and coat body.
await P('coatdark',[[185,125],[205,111],[240,116],[259,141],[246,167],[205,178],[167,162],[166,141]]);
await P('coat',[[176,148],[205,140],[241,145],[259,173],[252,223],[262,275],[269,302],[237,318],[191,314],[157,297],[161,246],[155,195]]);
await P('coatlit',[[177,155],[200,151],[216,177],[208,223],[211,265],[202,301],[175,294],[168,254],[169,209]]);
await P('coatdark',[[237,164],[253,182],[244,222],[253,271],[261,297],[238,307],[230,273],[232,225]]);
await L('seam',[[219,172],[222,210],[225,256],[227,303]],0);
await L('fur',[[220,176],[222,204],[225,233],[226,262],[228,293]],2);
await L('seam',[[177,245],[199,240],[209,250]],0);
await L('seam',[[177,245],[177,274],[198,279],[207,254]],2);
await L('coathalf',[[174,287],[195,295],[218,295]],0);
// Near arm bent backwards, visible elbow compression and glove.
await P('coatdark',[[174,150],[193,163],[191,188],[172,217],[157,235],[172,258],[160,278],[140,271],[124,246],[126,222],[144,181]]);
await P('coat',[[173,153],[186,165],[181,189],[159,219],[145,236],[157,256],[148,265],[135,248],[134,229],[151,190]]);
await P('coatlit',[[163,167],[173,161],[178,172],[162,202],[147,218],[141,235],[136,229],[146,196]]);
await L('seam',[[132,237],[142,232],[151,234]],0);await L('coathalf',[[138,244],[145,249],[153,250]],2);
await P('hatdark',[[148,253],[164,254],[179,267],[178,282],[164,290],[151,279],[146,268]]);
await P('hat',[[153,257],[162,258],[173,269],[169,280],[160,282],[151,270]]);
await L('hatlit',[[155,261],[161,265],[165,274]],0);
// Head and scarf, head turned toward viewer.
await P('skinshadow',[[206,107],[239,108],[246,143],[222,155],[205,137]]);
await P('hair',[[192,66],[210,49],[241,51],[260,75],[260,108],[251,134],[226,144],[203,132],[193,105]]);
await P('skin',[[200,78],[217,65],[243,70],[257,88],[259,102],[270,110],[260,117],[254,131],[234,142],[214,132],[202,113]]);
await P('skinlit',[[212,80],[231,75],[248,86],[249,102],[259,111],[249,122],[238,132],[224,129],[215,113]]);
await E('skinshadow',200,98,214,119);
await L('hair',[[223,92],[229,90],[235,92]],2);await L('eye',[[226,99],[233,99]],2,false);
await L('skinshadow',[[255,111],[260,115],[254,119]],2,false);
await L('hair',[[242,126],[249,127],[255,124]],2);
await P('hatdark',[[190,83],[187,65],[192,44],[209,30],[234,26],[255,37],[267,56],[268,83],[242,78],[213,86]]);
await P('hat',[[195,69],[197,49],[214,35],[234,33],[252,43],[261,63],[245,66],[216,75]]);
await P('hatlit',[[201,61],[207,44],[222,38],[239,42],[230,46],[218,52],[211,66]]);
await P('hatdark',[[190,76],[207,68],[235,64],[265,71],[267,85],[245,81],[216,89],[192,91]]);
await L('hatlit',[[195,79],[216,74],[241,71],[260,77]],0);
await P('scarf',[[198,130],[220,141],[243,132],[253,145],[243,163],[221,170],[197,158],[191,143]]);
await P('scarflit',[[199,137],[218,148],[241,141],[246,146],[231,157],[212,155]]);
await P('scarf',[[234,158],[246,157],[254,195],[245,224],[231,218],[237,189]]);
await L('scarflit',[[242,166],[246,184],[242,207]],0);
await snap('retry-before.png');console.log('READY');r.memory.push(mem());
const until=Date.now()+45000;while(!fs.existsSync('retry-review.json')&&Date.now()<until){if(mem()<500)throw Error('RAM review');await q.p.waitForTimeout(200)}
if(fs.existsSync('retry-review.json')){const v=JSON.parse(fs.readFileSync('retry-review.json','utf8'));r.review=v.note;for(const o of v.operations){if(o.type==='polygon')await P(o.color,o.points,o.curved??true);else await L(o.color,o.points,o.opt??2,o.curve??true)}r.corrections=v.operations.length}
await snap('retry-after.png');fs.writeFileSync('intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved=await savePNG(a,'winter-export.png');r.status='PASS';r.memory.push(mem());r.ms=Date.now()-t;
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'retry-partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('retry-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();