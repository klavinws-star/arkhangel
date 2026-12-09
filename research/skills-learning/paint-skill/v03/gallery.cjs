// Contact sheet of actual saved research images; no drawing or image generation.
const fs=require('node:fs'),path=require('node:path');
const base=process.env.ARKHANGEL_PLAYWRIGHT||path.resolve(__dirname,'../../../release-qa/node_modules/playwright-core');
const {PNG}=require(path.join(base,'lib/utilsBundle'));
const sources=['../geometry-en-canvas.png','../winter-native-canvas.png','../v02/alpine-export.png','interior-export.png'];
const out=new PNG({width:684,height:408});out.data.fill(255);
for(let k=0;k<sources.length;k++){const a=PNG.sync.read(fs.readFileSync(path.resolve(__dirname,sources[k])));let w=336,h=Math.floor(a.height*w/a.width),dx=4+(k%2)*342,dy=4+Math.floor(k/2)*204+Math.floor((196-h)/2);if(h>196){h=196;w=Math.floor(a.width*h/a.height);dx+=Math.floor((336-w)/2);dy=4+Math.floor(k/2)*204}
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=(Math.floor(y*a.height/h)*a.width+Math.floor(x*a.width/w))*4,j=((dy+y)*out.width+dx+x)*4;a.data.copy(out.data,j,i,i+4)}}
fs.writeFileSync('gallery.png',PNG.sync.write(out));console.log('Gallery: '+fs.statSync('gallery.png').size+' bytes');
