import {compare} from '../design-intelligence/references/visual-diff.mjs';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const root=path.dirname(fileURLToPath(import.meta.url)),dir=path.join(root,'evidence'),results=[];
const require=createRequire(import.meta.url),decoder='D:/ArkhangelDevelopment/release-qa/node_modules/playwright-core/lib/utilsBundle.js',{PNG}=require(decoder);
const sha=b=>createHash('sha256').update(b).digest('hex');
const paths=['cycle02/evidence/before-index-390.png','cycle02/evidence/after-index-390.png','cycle02/evidence/final-index-390.png','cycle02/evidence/after-index-1280.png','cycle03/evidence/before-390.png','cycle03/evidence/after-390.png'];
function load(i){const rel=paths[i],bytes=fs.readFileSync(path.join(root,'..',rel)),img=PNG.sync.read(bytes);return {width:img.width,height:img.height,data:img.data,source:rel,sha256:sha(bytes)}}
for(const [label,i,j] of [['atelier-revision',0,1],['atelier-final-control',1,2],['fond-revision',4,5]]){
 const a=load(i),b=load(j);const measurements=[];for(const includeAA of [false,true])for(const threshold of [0,.1,.2]){const d=compare(a,b,{threshold,includeAA});measurements.push({threshold,includeAA,count:d.count,total:d.total,ratio:d.ratio,context:d.context.status});if(!includeAA&&threshold===.1){const bytes=PNG.sync.write({width:d.width,height:d.height,data:Buffer.from(d.diff)});const dest=path.join(dir,label+'-diff.png');fs.writeFileSync(dest,bytes);const round=PNG.sync.read(fs.readFileSync(dest));assert.deepEqual(round.data,Buffer.from(d.diff));measurements.at(-1).diffSHA256=sha(bytes)}}
 for(const aa of [false,true]){const c=measurements.filter(x=>x.includeAA===aa).map(x=>x.count);assert.ok(c[0]>=c[1]&&c[1]>=c[2])}
 results.push({label,a:{path:a.source,sha256:a.sha256},b:{path:b.source,sha256:b.sha256},dimensions:[a.width,a.height],measurements});
}
assert.equal(results[1].measurements[0].count,0);
assert.throws(()=>compare(load(1),load(3)),/dimensions differ/);
fs.writeFileSync(path.join(dir,'historical-diff.json'),JSON.stringify({scope:'Historical screenshots, no new browser capture; context incomplete, exploratory only',decoder:{package:'existing Playwright 1.65.1 utilsBundle PNG export',sha256:sha(fs.readFileSync(decoder)),redistributed:false},results,unequalDimensionsRejected:true,identicalControl:true},null,2));
for(const r of results)console.log(r.label,r.dimensions,r.measurements.map(x=>x.count));console.log('PASS actual PNG comparisons and dimension control');
