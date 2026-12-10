import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import {compareRegion} from '../design-intelligence/references/color-regions.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),require=createRequire(import.meta.url),{PNG}=require('D:/ArkhangelDevelopment/release-qa/node_modules/playwright-core/lib/utilsBundle.js');
const read=f=>PNG.sync.read(fs.readFileSync(path.join(root,f))),a=read('studio/images/ash-front.png'),b=read('studio/images/ember-front.png');
const region={x:436,y:436,width:128,height:128};const identity=compareRegion(a,a,region),finish=compareRegion(a,b,region);
if(identity.pixel.count!==0||identity.color.mean!==0||Math.abs(identity.ssim-1)>1e-8||finish.color.mean<=2)throw Error('control failure');
const result={scope:'same final camera, intentionally different finish, fixed central crop; not quality or fidelity approval',identity,finish,automaticApproval:false};fs.writeFileSync(path.join(root,'evidence/finish-metrics.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
