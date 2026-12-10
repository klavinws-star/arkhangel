import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
const dest='D:/ArkhangelDevelopment/DesignLab/private-axe-010';fs.mkdirSync(dest,{recursive:true});
const res=await fetch('https://registry.npmjs.org/axe-core/4.10.3');if(!res.ok)throw Error('metadata '+res.status);const m=await res.json();if(m.version!=='4.10.3'||m.license!=='MPL-2.0'||m.dist.tarball!=='https://registry.npmjs.org/axe-core/-/axe-core-4.10.3.tgz')throw Error('unexpected metadata');
const t=await fetch(m.dist.tarball);if(!t.ok)throw Error('download '+t.status);const b=Buffer.from(await t.arrayBuffer());if('sha512-'+createHash('sha512').update(b).digest('base64')!==m.dist.integrity)throw Error('integrity');
const tar=path.join(dest,'axe-core.tgz');fs.writeFileSync(tar,b);
const files=['package/axe.min.js','package/LICENSE','package/LICENSE-3RD-PARTY.txt','package/package.json'];
execFileSync('tar.exe',['-xf',tar,'-C',dest,...files]);
const inv={version:m.version,license:m.license,tarball:m.dist.tarball,integrity:m.dist.integrity,files:files.map(p=>({path:p,sha256:createHash('sha256').update(fs.readFileSync(path.join(dest,p))).digest('hex')}))};
fs.writeFileSync(path.join(dest,'inventory.json'),JSON.stringify(inv,null,2));fs.writeFileSync(new URL('./evidence/axe-provenance.json',import.meta.url),JSON.stringify(inv,null,2));console.log(inv);
