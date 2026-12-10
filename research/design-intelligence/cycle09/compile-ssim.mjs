import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {stripTypeScriptTypes} from 'node:module';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const root=path.dirname(fileURLToPath(import.meta.url)),lib=path.join(root,'../design-intelligence/upstream/ssim'),original=path.join(root,'upstream/ssim-original'),manifest=JSON.parse(fs.readFileSync(path.join(original,'PROVENANCE.json'),'utf8')),sha=b=>createHash('sha256').update(b).digest('hex'),outputs=[];
for(const f of manifest.files){const b=fs.readFileSync(path.join(original,f.path));assert.equal(sha(b),f.sha256);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),f.blob)}
fs.mkdirSync(path.join(lib,'runtime'),{recursive:true});
for(const f of manifest.files.filter(f=>f.path.startsWith('src/')&&f.path.endsWith('.ts'))){
 const dest='runtime/'+path.basename(f.path,'.ts')+'.mjs',source=fs.readFileSync(path.join(original,f.path),'utf8'),code=stripTypeScriptTypes(source,{mode:'strip'}).replace(/(from\s+['"]\.\/[A-Za-z]+)(['"])/g,'$1.mjs$2');
 fs.writeFileSync(path.join(lib,dest),code);outputs.push({source:f.path,path:dest,sha256:sha(Buffer.from(code))})
}
const test=stripTypeScriptTypes(fs.readFileSync(path.join(original,'spec/unit/scoreOnly.spec.ts'),'utf8'),{mode:'strip'}).replace("'../../dist/index.js'","'../design-intelligence/upstream/ssim/runtime/index.mjs'");
fs.writeFileSync(path.join(root,'upstream-score-only.test.mjs'),test);
fs.writeFileSync(path.join(lib,'BUILD.json'),JSON.stringify({node:process.version,transformation:'stripTypeScriptTypes mode strip; extension rewrite for relative imports only',outputs},null,2));
