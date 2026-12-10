'use strict';
// ARKHANGEL studio scene compiler. Original marks, no source image or pixel sampling.
// Rendering is performed by pinned upstream oil-paint-agents, not a Paint UI action.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const root=__dirname,registry=JSON.parse(fs.readFileSync(path.join(root,'styles.json'),'utf8')),id=process.argv[2]||'night-impasto';
const S=registry.profiles.find(x=>x.id===id);A(S?.engine==='oil'&&S.palette&&S.brush);
const W=600,H=400,seed=43117,d=path.join(root,'scene-'+id);A(!fs.existsSync(d),'scene already exists');fs.mkdirSync(d);
let state=seed;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296},R=(a,b)=>a+(b-a)*random(),pick=a=>a[Math.floor(random()*a.length)],clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const col=(a,b,t)=>{const f=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));let x=f(a),y=f(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*clamp(t,0,1)).toString(16).padStart(2,'0')).join('')};
const P=S.palette,sky=P.sky,earth=P.earth,light=P.light,imp=id==='night-impasto';let phases=[],marks=[],tag='underpainting';
function stroke(points,color,size,opts={}){A(points.length&&points.every(q=>q.every(Number.isFinite)));marks.push({points,color,size,brush:S.brush,load:S.load,thin:S.thin,edge:S.edge,taper:S.taper,clean:true,...opts})}
const dab=(x,y,c,s,o={})=>stroke([[x,y,.85]],c,s,{brush:'round',...o});
const dry=()=>marks.push({dry:1});
function pass(name){phases.push({name,marks});marks=[];tag=name}
const curve=(x,y,len,ang,bend)=>[[-.5,0],[-.25,.4],[0,.7],[.25,.4],[.5,0]].map(([t,q],i)=>[x+len*t*Math.cos(ang)-bend*q*Math.sin(ang),y+len*t*Math.sin(ang)+bend*q*Math.cos(ang),[.55,.91,1,.92,.44][i]]);
const circle=(x,y,r,a,b,n=10)=>Array.from({length:n+1},(_,i)=>{let t=a+(b-a)*i/n;return [x+r*Math.cos(t),y+r*Math.sin(t),.9]});
// Broad connected color areas. Paths chosen from original subject geometry.
function fill(poly,c,sz,ang=0,opts={}){const co=Math.cos(ang),si=Math.sin(ang),rot=([x,y])=>[x*co+y*si,-x*si+y*co],un=([x,y])=>[x*co-y*si,x*si+y*co];const ps=poly.map(rot),lo=Math.min(...ps.map(q=>q[1])),hi=Math.max(...ps.map(q=>q[1]));for(let y=lo+sz*.18;y<hi;y+=sz*.49){let hits=[];for(let i=0;i<ps.length;i++){let [a,b]=ps[i],[u,v]=ps[(i+1)%ps.length];if((b<=y&&v>y)||(v<=y&&b>y))hits.push(a+(u-a)*(y-b)/(v-b))}hits.sort((a,b)=>a-b);for(let i=0;i+1<hits.length;i+=2){let a=hits[i],b=hits[i+1];let inset=Math.min((b-a)*.31,sz*.23);let m=(a+b)/2;let color=Array.isArray(c)?pick(c):c;stroke([un([a+inset,y]),un([m,y+R(-sz*.08,sz*.08)]),un([b-inset,y])],color,Math.min(sz,Math.max(3,(b-a)*1.25)),{taper:[.06,.08],...opts})}}}
const height=(x,knots)=>{for(let i=1;i<knots.length;i++)if(x<=knots[i][0])return knots[i-1][1]+(knots[i][1]-knots[i-1][1])*(x-knots[i-1][0])/(knots[i][0]-knots[i-1][0]);return knots.at(-1)[1]};
function landscapeMass(knots,bottom,color,size){fill([...knots,[W+12,bottom],[-12,bottom]],color,size,0,{thin:.36,edge:.42,load:1.04})}
const moon=[444,83],horizon=235;
for(let y=5;y<243;y+=23){let t=y/242,c=col(sky[0],sky[3],Math.pow(t,.85));for(let x=-26;x<W+45;x+=112){let y0=y+R(-7,7);stroke([[x,y0],[x+42,y0+R(-11,11)],[x+105,y0+R(-5,5)],[x+142,y0+R(-8,8)]],c,R(38,51),{brush:'flat',load:1.1,thin:.42,edge:.52,taper:[0,.04]})}}
for(let y=237;y<H+20;y+=24)for(let x=-15;x<W+40;x+=123){let c=col(sky[2],sky[0],(y-230)/180);stroke([[x,y+R(-4,4)],[x+62,y+R(-2,3)],[x+130,y+R(-4,4)]],c,R(34,48),{brush:'flat',load:1.1,thin:.35,edge:.4,taper:[0,.05]})}
pass('01-masses');
// Soft cloud masses winding around a central clearing; strokes follow a curved field.
const clouds=[{x:165,y:65,rx:160,ry:44,colors:[sky[1],sky[2],sky[3]],angle:-.22},{x:235,y:137,rx:180,ry:36,colors:[sky[1],sky[2],sky[3]],angle:.08},{x:532,y:161,rx:104,ry:27,colors:[sky[1],sky[2],sky[3]],angle:-.16}];
for(let o of clouds){for(let j=0;j<Math.round(92*S.fieldDensity);j++){let t=R(0,Math.PI*2),r=Math.sqrt(random()),x=o.x+Math.cos(t)*o.rx*r,y=o.y+Math.sin(t)*o.ry*r;if(x<4||x>596||y<7||y>213||Math.hypot(x-moon[0],y-moon[1])<35)continue;let a=o.angle+.45*Math.sin((x-o.x)/o.rx*2.7)+R(-.12,.12);let size=R(imp?5:12,imp?13:24),len=R(imp?13:25,imp?39:62);stroke(curve(x,y,len,a,R(-4,6)),pick(o.colors),size,{brush:imp?'filbert':'flat',load:imp?R(.74,1.3):.87,edge:imp?.2:.58,taper:[.15,.3],thin:imp?.18:.52})}}
if(!imp)for(let o of clouds)stroke([[o.x-o.rx*.65,o.y],[o.x,o.y+5],[o.x+o.rx*.65,o.y-4]],sky[2],35,{brush:'soft',load:0,opacity:.48});
for(let i=0;i<(imp?106:48);i++){let r=R(25,76),a=R(0,Math.PI*2),x=moon[0]+r*Math.cos(a),y=moon[1]+r*Math.sin(a)*.78;if(y<6||y>187||x>595)continue;stroke(curve(x,y,R(7,21),a+Math.PI/2,R(-1,4)),col(sky[3],light[1],(1-(r-25)/51)*.67),R(3.2,9),{brush:'filbert',load:R(.65,1.12),edge:.45,thin:.25})}
for(let r=25;r>2;r-=6)for(let a=0;a<Math.PI*2;a+=Math.PI/2)stroke(circle(moon[0],moon[1],r,a,a+Math.PI/2+.24,5),r>15?light[1]:light[2],8,{brush:'filbert',load:1.24,edge:.22,taper:[.07,.08]});
dab(...moon,light[3],10,{load:1.3});
for(let [x,y,z] of [[92,31,2.1],[181,51,3.8],[317,38,2.5],[545,52,2.8],[365,122,1.9],[61,117,1.8],[267,93,1.5],[534,124,1.3]]){dab(x,y,col(sky[3],light[1],.54),z*3,{load:.8,edge:.68});dab(x,y,light[2],z,{load:1.25})}
pass('02-sky');
// Distant hills: low contrast, large quiet areas.
const far=[[-12,225],[42,210],[96,215],[147,192],[196,210],[251,199],[297,212],[340,192],[390,204],[444,191],[491,204],[555,183],[612,197]];
landscapeMass(far,252,col(sky[1],sky[2],.54),21);
const near=[[-12,233],[45,219],[99,228],[155,217],[205,232],[256,215],[316,224],[371,214],[431,222],[490,211],[550,215],[612,207]];
landscapeMass(near,252,col(sky[0],earth[0],.62),17);
for(let x=14;x<590;x+=R(11,26)){let y=height(x,near)+7;stroke(curve(x,y,R(13,28),-.12,R(-2,2)),col(earth[0],sky[2],.3),R(4,8),{load:.6,thin:.45,edge:.5})}
// Remote settlement, small scale, irregular skyline. No visible hard outlines.
for(let x=20;x<223;x+=R(9,18)){let w=R(6,14),y=height(x,near)+12,h=R(7,14),c=col(earth[0],light[0],R(.13,.38));stroke([[x,y-h*.8],[x,y]],c,w,{brush:'flat',size:w,edge:.2,taper:[0,.06],load:1.05});stroke([[x-w*.48,y-h],[x+R(-1,1),y-h-3],[x+w*.48,y-h]],sky[0],3.2,{brush:'round',load:.9});if(random()<.67)dab(x+R(-2,2),y-h*.35,light[1],R(1.7,2.8),{load:1.25})}
stroke([[115,228],[115,201],[115,197]],sky[0],7,{brush:'flat'});stroke([[110,201],[115,191],[120,201]],sky[0],3.8,{brush:'round'});
// Water: broken horizontal reflections, luminous path narrows towards horizon.
for(let i=0;i<Math.round(138*S.fieldDensity);i++){let y=R(250,395),x=R(8,596),c=col(sky[0],sky[3],R(.15,.55)*(1-(y-245)/230));stroke(curve(x,y,R(11,48)*(1+(y-250)/180),R(-.045,.045),R(-.6,.6)),c,R(3,8),{brush:'flat',edge:.38,load:R(.58,.94),thin:.33})}
for(let i=0;i<Math.round(115*S.fieldDensity);i++){let y=R(248,391),w=6+(y-247)*.35,x=moon[0]+R(-w,w);let fade=(1-(y-248)/160),c=col(light[0],light[2],R(.1,.77)*fade);stroke(curve(x,y,R(3,14)+(y-248)*.1,R(-.04,.04),R(-.35,.35)),c,R(2.4,6),{brush:'filbert',load:R(.72,1.25),edge:.24,thin:.17})}
for(let x=30;x<225;x+=R(13,25))for(let i=0;i<4;i++){let y=251+i*R(4,9);stroke([[x-R(2,6),y],[x+R(2,6),y+R(-.6,.6)]],col(sky[2],light[0],R(.35,.68)),R(2,4.5),{brush:'round',load:.9,thin:.25})}
pass('03-distance-water');
// Near promontory with a broken, asymmetrical silhouette, warm top plane.
const bank=[[-12,341],[27,329],[58,331],[95,315],[125,317],[161,304],[201,318],[237,332],[266,359],[288,382],[319,412],[-12,412]];
fill(bank,[earth[0],col(earth[0],sky[0],.52),earth[1]],22,-.18,{load:1.08,edge:.3});
const top=[[-10,343],[40,335],[82,326],[119,319],[161,307],[205,323],[235,340],[251,354],[218,353],[181,342],[146,340],[102,350],[57,355],[-10,366]];
fill(top,[earth[1],earth[2],col(earth[2],light[0],.22)],16,-.26,{load:1.04,edge:.36});
for(let i=0;i<64;i++){let x=R(7,258),y=R(331,395);if(x>210+(y-333)*.85)continue;let c=pick([earth[0],earth[1],earth[2],col(earth[2],light[0],.3)]);stroke(curve(x,y,R(6,23),R(-.57,.14),R(-1,3)),c,R(3,8),{load:R(.7,1.2),edge:.26,thin:.2})}
dry();pass('04-foreground');
// Two companions in back view. Humans: shoulder/neck/head relationship, separated legs,
// grouped hair following the turn of the head, not individual contour noise.
const humanShadow=col(earth[0],sky[0],.75),coatD='#6e4a39',coatM=imp?'#ad7044':'#857263',coatL=imp?'#d4a36a':'#ae9778',hairD='#392f32',hairM='#76513e',hairL='#b38a62';
stroke([[124,363],[163,365],[205,373],[236,381]],humanShadow,15,{brush:'flat',edge:.65,load:.85});
stroke([[185,365],[220,367],[257,376]],humanShadow,13,{brush:'flat',edge:.6,load:.85});
// Person on the left: height ~120, head small, bent right arm, coat weight on left leg.
stroke([[150,320],[151,341],[146,365]],sky[0],13,{brush:'filbert',taper:[.05,.08]});
stroke([[169,322],[172,344],[177,362]],humanShadow,13,{brush:'filbert',taper:[.05,.08]});
stroke([[143,363],[152,365],[155,368]],hairD,8,{brush:'filbert',taper:[.04,.12]});
stroke([[176,363],[183,365],[185,367]],hairD,8,{brush:'filbert'});
const coat=[[148,264],[158,260],[170,264],[181,276],[178,296],[183,320],[170,331],[149,330],[137,318],[141,296],[137,279]];
fill(coat,[coatD,coatM],12,1.42,{brush:'filbert',edge:.16,load:1.15});
stroke([[148,268],[145,282],[149,300],[146,319]],coatM,12,{brush:'filbert',load:1.1});
stroke([[157,268],[161,282],[160,298],[157,322]],coatL,10,{brush:'filbert',load:1.05});
stroke([[169,268],[173,283],[175,294],[178,316]],coatD,11,{brush:'filbert'});
stroke([[141,276],[134,290],[135,305],[141,315]],coatM,10,{brush:'round'});
stroke([[178,277],[183,290],[193,302],[200,300]],coatM,10,{brush:'round'});
stroke([[180,277],[185,290],[194,300]],coatL,4.5,{brush:'round',load:1.2});
dab(200,300,col(coatL,light[2],.45),5.5,{load:1.0});
// Head tilted right, neck lit, hair extends below shoulders.
stroke([[158,257],[160,266]],coatL,10,{brush:'round',taper:[0,.04]});
stroke([[154,242],[159,239],[166,241],[171,247],[168,257],[160,260]],hairD,15,{brush:'filbert',taper:[.04,.04]});
stroke([[168,245],[171,251],[167,258]],col(coatM,light[2],.28),5.5,{brush:'round',edge:.25});
for(let i=0;i<9;i++){let x=150+i*2.2,y=241+Math.abs(i-4)*.5;stroke([[x,y],[x-3+R(-1,1),y+10],[x-1+R(-2,2),y+22],[x-4+R(-3,3),y+31],[x-5+R(-3,3),y+39]],i<4?hairD:pick([hairD,hairM]),R(4,7),{brush:'filbert',load:1.02,edge:.22})}
for(let i=0;i<5;i++){let x=153+i*3;stroke([[x,242],[x-2,251],[x+1,262],[x-3,273]],i===4?hairL:hairM,2.6,{brush:'round',load:.94,edge:.26})}
// Robot companion: tapered body shell, articulated joints, helmet and small reflected light.
const mechD='#263849',mechM=imp?'#527a8c':'#657884',mechL=imp?'#9ab5ad':'#9ca8a7',metalGold=col(light[1],mechL,.35);
stroke([[211,323],[208,341],[205,363]],mechD,14,{brush:'filbert',taper:[.05,.08]});
stroke([[231,323],[235,342],[237,363]],mechD,14,{brush:'filbert',taper:[.05,.08]});
stroke([[206,329],[205,340]],mechM,8,{brush:'flat'});stroke([[232,329],[235,340]],mechM,8,{brush:'flat'});
dab(205,344,mechL,7.5);dab(235,344,mechM,7.5);
stroke([[204,350],[203,361]],mechM,9,{brush:'filbert'});stroke([[237,350],[237,361]],mechL,9,{brush:'filbert'});
stroke([[202,364],[211,365]],mechD,10,{brush:'flat'});stroke([[236,364],[246,365]],mechD,10,{brush:'flat'});
const body=[[209,265],[227,265],[237,273],[239,290],[232,313],[227,326],[211,326],[201,315],[198,289],[199,276]];
fill(body,[mechD,mechM],10,1.45,{brush:'filbert',load:1.08,edge:.22});
stroke([[208,269],[206,283],[210,299],[214,313]],mechM,11,{brush:'filbert'});
stroke([[227,270],[233,280],[232,294],[226,309]],mechL,9,{brush:'filbert',edge:.28});
stroke([[214,315],[225,317]],mechD,5,{brush:'round'});
dab(219,288,mechD,14,{brush:'round'});dab(219,288,col(sky[3],mechL,.6),8,{load:1.14});
dab(200,273,mechD,12);dab(199,272,mechM,8);stroke([[198,279],[192,291],[199,300]],mechM,8,{brush:'round'});dab(200,300,mechL,5);
dab(237,274,mechD,12);dab(238,273,mechL,8);stroke([[239,280],[243,295],[240,309]],mechM,9,{brush:'round'});dab(240,311,mechL,7);
stroke([[216,259],[217,267]],mechD,10,{brush:'round'});stroke([[209,240],[217,236],[227,238],[233,244],[232,255],[226,260],[216,260],[209,253]],mechD,17,{brush:'filbert',taper:[.03,.05]});
stroke([[213,241],[221,237],[228,241],[232,248],[229,255]],mechM,10,{brush:'round'});
stroke([[220,239],[226,239],[230,243]],mechL,6,{brush:'round'});stroke([[208,246],[216,245],[219,248],[215,252],[208,251]],sky[0],6,{brush:'round',edge:.12});
stroke([[209,247],[215,247]],col(sky[4],light[2],.4),2.2,{brush:'round',load:1.35});
stroke([[230,240],[234,247],[231,253]],metalGold,2.8,{brush:'round',load:1.28});
stroke([[232,273],[237,280],[236,289]],metalGold,2.3,{brush:'round',load:1.2});
stroke([[173,266],[178,275]],col(coatL,light[2],.44),2.9,{brush:'round',load:1.2});
pass('05-figures');
// Sparse final accents. Dark shadow and quiet lower-left balance moonlight.
for(let i=0;i<26;i++){let x=R(6,258),y=R(358,395);if(x>238)continue;stroke(curve(x,y,R(4,15),R(-1.3,-.25),R(-1,2)),col(earth[2],light[0],R(.2,.6)),R(1.7,4.1),{brush:'round',load:1.1,edge:.2})}
for(let i=0;i<12;i++){let y=R(264,345),x=moon[0]+R(-16,16);stroke([[x-3,y],[x+R(3,9),y]],light[2],R(1.6,3),{brush:'round',load:1.35,edge:.13})}
pass('06-accents');
for(let phase of phases){const js="'use strict';\nconst marks="+JSON.stringify(phase.marks)+";\nfor(const m of marks){if(m.dry)p.dry();else p.stroke(m)}\n";fs.writeFileSync(path.join(d,phase.name+'.js'),js)}
fs.writeFileSync(path.join(d,'painting.json'),JSON.stringify({title:"Moonlit harbour: companions",artist:"ARKHANGEL",width:W,height:H,ground:sky[0],seed,passes:phases.map(x=>x.name+'.js')},null,2));
fs.writeFileSync(path.join(d,'design.json'),JSON.stringify({style:id,sourceEngine:S.engine,subject:"Two companions looking at a moonlit harbour; human with long hair, robot; invented composition",composition:{horizon,moon,foregroundBank:bank,focus:"moon reflection and two silhouettes",light:"upper right"},palette:S.palette,phases:phases.map(x=>({name:x.name,strokes:x.marks.filter(m=>!m.dry).length})),mode:"procedural studio; not native Paint"},null,2));
console.log(JSON.stringify({style:id,path:d,strokes:phases.reduce((n,x)=>n+x.marks.filter(m=>!m.dry).length,0)}));
