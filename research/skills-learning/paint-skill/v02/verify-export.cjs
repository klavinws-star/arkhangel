// Read-only independent PNG decoder from the pinned Playwright distribution.
const fs=require('node:fs'),A=require('node:assert/strict');
const path=require('node:path');
const base=process.env.ARKHANGEL_PLAYWRIGHT||(()=>{try{return path.dirname(require.resolve('playwright-core/package.json'))}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;return '../../../release-qa/node_modules/playwright-core'}})();
const {PNG}=require(path.resolve(__dirname,base,'lib/utilsBundle'));
const [png='theme-zoom-export.png',screen='theme-zoom-canvas.png',report='export-pixel-results.json']=process.argv.slice(2);for(const n of [png,screen,report])A(/^[a-z0-9][a-z0-9.-]{0,80}$/.test(n));const a=PNG.sync.read(fs.readFileSync(png)),b=PNG.sync.read(fs.readFileSync(screen));
const sx=b.width/a.width,sy=b.height/a.height;A(Number.isInteger(sx)&&Number.isInteger(sy));
let diff=0;for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){let i=(y*a.width+x)*4,j=((y*sy+Math.floor(sy/2))*b.width+x*sx+Math.floor(sx/2))*4;if(!a.data.subarray(i,i+4).equals(b.data.subarray(j,j+4)))diff++}
const r={width:a.width,height:a.height,screenWidth:b.width,screenHeight:b.height,pixels:a.width*a.height,different:diff,status:diff===0?'PASS':'FAIL'};fs.writeFileSync(report,JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(diff)process.exitCode=1;
