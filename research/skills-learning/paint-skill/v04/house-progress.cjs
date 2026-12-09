// Contact sheet: only rescale actual previously saved paintings; not a new drawing.
const fs=require('node:fs'),path=require('node:path');
const base=process.env.ARKHANGEL_PLAYWRIGHT||path.resolve(__dirname,'../../../release-qa/node_modules/playwright-core');
const {PNG}=require(path.join(base,'lib/utilsBundle'));
const sources=['../winter-native-canvas.png','../v02/alpine-export.png','house-v04-export.png'];
const out=new PNG({width:448,height:804});out.data.fill(255);
for(let k=0;k<sources.length;k++){const a=PNG.sync.read(fs.readFileSync(path.resolve(__dirname,sources[k])));let w=440,h=Math.round(a.height*w/a.width);if(h>260){h=260;w=Math.round(a.width*h/a.height)}let dx=Math.floor((448-w)/2),dy=k*268+Math.floor((268-h)/2);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=(Math.floor(y*a.height/h)*a.width+Math.floor(x*a.width/w))*4,j=((dy+y)*out.width+dx+x)*4;a.data.copy(out.data,j,i,i+4)}}
fs.writeFileSync('house-progress.png',PNG.sync.write(out));console.log('Contact sheet saved');
