'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{createScene}=require('./scene-api.cjs');const root=__dirname,old=path.join(root,'plan-tonal-oil'),dest=path.join(root,'plan-tonal-revised');A(!fs.existsSync(dest));const plan=JSON.parse(fs.readFileSync(path.join(root,'plan-tonal-oil.json'),'utf8'));
const scene=createScene({width:450,height:300,seed:2718,style:'tonal-oil',ground:plan.ground,title:plan.title});
scene.stage('05-correction',p=>{
// Add contact shadows at the observed bases, not displaced from the fruit.
p.pathStroke([[151,207],[169,211],[188,213],[211,216]],'#4b4034',6.6,{brush:'filbert',edge:.65,load:.86,thin:.5,taper:[.2,.35]});
p.pathStroke([[248,188],[263,192],[279,193],[293,195]],'#4c4335',5.5,{brush:'filbert',edge:.63,load:.84,thin:.47,taper:[.2,.35]});
// Warmer broad mid-tones interrupt the mechanically parallel highlights.
p.pathStroke([[157,155],[150,171],[153,184],[168,199]],'#b9aa67',13,{brush:'filbert',load:.85,thin:.42,edge:.65,opacity:.66});
p.pathStroke([[169,142],[165,155],[164,168]],'#d3c484',13,{brush:'filbert',load:.96,edge:.65,opacity:.62});
p.pathStroke([[200,153],[211,170],[214,183],[204,199]],'#929052',14,{brush:'filbert',load:.9,thin:.43,edge:.62,opacity:.68});
p.pathStroke([[258,134],[250,147],[249,163],[257,177]],'#c0b472',10,{brush:'filbert',edge:.65,thin:.44,opacity:.64,load:.88});
p.pathStroke([[284,139],[291,150],[291,166],[282,178]],'#8f8d52',11,{brush:'filbert',edge:.64,thin:.38,opacity:.67,load:.89});
// Broader cloth planes; cover the middle of the bright tube, leave only selected crests.
p.mass([[0,250],[58,235],[89,239],[116,253],[78,268],[0,278]],['#586d81','#748597'],18,{angle:-.22,variation:.21,opts:{brush:'flat',load:.96,thin:.4,edge:.54}});
p.mass([[67,300],[104,274],[143,253],[173,254],[198,273],[174,291],[147,300]],['#50677a','#8493a3'],15,{angle:-.6,variation:.26,opts:{brush:'filbert',edge:.45,thin:.32,load:1.04}});
p.mass([[183,300],[222,276],[244,261],[267,271],[292,290],[308,300]],['#596f82','#81909b'],15,{angle:.3,variation:.21,opts:{brush:'filbert',edge:.5,load:1.02}});
p.pathStroke([[12,249],[51,236],[79,229]],'#97a5b1',4.5,{brush:'filbert',load:.91,edge:.5,taper:[.25,.4]});
p.pathStroke([[125,272],[145,259],[163,257]],'#8e9ba8',4.3,{brush:'filbert',load:.92,edge:.46,taper:[.28,.45]});
p.pathStroke([[225,276],[241,265],[254,265]],'#8a98a6',3.5,{brush:'filbert',load:.92,edge:.46,taper:[.3,.5]});
p.dry()});
plan.passes.push(...scene.finish().passes);fs.writeFileSync(path.join(root,'plan-tonal-revised.json'),JSON.stringify(plan,null,2));fs.mkdirSync(dest);for(const pass of plan.passes.slice(0,-1)){for(const suffix of ['.png','-info.json','-review.json'])fs.copyFileSync(path.join(old,pass.name+suffix),path.join(dest,pass.name+suffix))}console.log('correction ready');
