// Contact sheet of actual saved JSPaint images, never a drawing generator.
const fs=require('node:fs'),path=require('node:path');
const base=process.env.ARKHANGEL_PLAYWRIGHT||path.resolve(__dirname,'../../../release-qa/node_modules/playwright-core');
const {PNG}=require(path.join(base,'lib/utilsBundle'));
const sources=['../v12/portrait-export.png','turn-export.png','turn-construction.png','turn-before.png'];
const w=320,h=370,pad=4,out=new PNG({width:w*2+pad*3,height:h*2+pad*3});out.data.fill(255);
for(let k=0;k<sources.length;k++){const a=PNG.sync.read(fs.readFileSync(path.resolve(__dirname,sources[k])));let W=w,H=Math.round(a.height*W/a.width);if(H>h){H=h;W=Math.round(a.width*H/a.height)}let dx=pad+(k%2)*(w+pad)+Math.floor((w-W)/2),dy=pad+Math.floor(k/2)*(h+pad)+Math.floor((h-H)/2);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let i=(Math.floor(y*a.height/H)*a.width+Math.floor(x*a.width/W))*4,j=((dy+y)*out.width+dx+x)*4;a.data.copy(out.data,j,i,i+4)}}
fs.writeFileSync(path.join(__dirname,'portrait-comparison.png'),PNG.sync.write(out));