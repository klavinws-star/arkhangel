// Contact sheet of actual saved editor PNGs, not an artwork generator.
const fs=require('node:fs'),path=require('node:path');
const base=process.env.ARKHANGEL_PLAYWRIGHT||path.resolve(__dirname,'../../../release-qa/node_modules/playwright-core');
const {PNG}=require(path.join(base,'lib/utilsBundle'));
function sheet(sources,name,w,h){const out=new PNG({width:w*2+12,height:h*2+12});out.data.fill(255);for(let k=0;k<sources.length;k++){const a=PNG.sync.read(fs.readFileSync(path.resolve(__dirname,sources[k])));let W=w,H=Math.round(a.height*W/a.width);if(H>h){H=h;W=Math.round(a.width*H/a.height)}let dx=4+(k%2)*(w+4)+Math.floor((w-W)/2),dy=4+Math.floor(k/2)*(h+4)+Math.floor((h-H)/2);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let i=(Math.floor(y*a.height/H)*a.width+Math.floor(x*a.width/W))*4,j=((dy+y)*out.width+dx+x)*4;a.data.copy(out.data,j,i,i+4)}}fs.writeFileSync(name,PNG.sync.write(out))}
sheet(['../winter-native-canvas.png','../v02/alpine-export.png','../v04/house-v04-export.png','house-export.png'],'house-evolution.png',440,280);
sheet(['../v06/cat-export.png','bird-before.png','bird-export.png','house-export.png'],'cycle08-gallery.png',440,300);