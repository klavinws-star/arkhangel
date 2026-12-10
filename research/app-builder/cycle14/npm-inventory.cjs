'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{spawnSync}=require('node:child_process');
const stage=process.argv[2],npm=process.argv[3],cache=process.argv[4],here=__dirname,sha=(b,alg='sha256',enc='hex')=>createHash(alg).update(b).digest(enc);
assert.ok(path.isAbsolute(stage)&&path.basename(stage)==='cycle14-app');const lock=JSON.parse(fs.readFileSync(path.join(stage,'package-lock.json'))),out=path.join(stage,'tarballs');fs.mkdirSync(out,{recursive:true});const inventory=[];
for(const [p,v] of Object.entries(lock.packages)){
 if(!p||!fs.existsSync(path.join(stage,p)))continue;
 assert.ok(/^node_modules\/(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/.test(p)&&/^https:\/\/registry\.npmjs\.org\//.test(v.resolved)&&/^sha512-[A-Za-z0-9+/=]+$/.test(v.integrity));
 const dir=path.join(stage,p),pkg=JSON.parse(fs.readFileSync(path.join(dir,'package.json')));assert.equal(pkg.version,v.version);
 // Npm cache is content addressed; the installed lock's verified tarball integrity is the address.
 const h=Buffer.from(v.integrity.slice(7),'base64').toString('hex'),file=path.join(cache,'_cacache','content-v2','sha512',h.slice(0,2),h.slice(2,4),h.slice(4));assert.ok(fs.existsSync(file),pkg.name+' cache tarball');
 const b=fs.readFileSync(file);assert.equal('sha512-'+sha(b,'sha512','base64'),v.integrity);
 let licenses=fs.readdirSync(dir).filter(n=>/^(license|licence|notice|copying)(\.|$)/i.test(n)&&fs.statSync(path.join(dir,n)).isFile()).map(n=>({file:n,sha256:sha(fs.readFileSync(path.join(dir,n)))}));
 if(pkg.name==='@esbuild/win32-x64'&&!licenses.length){const parent=path.join(stage,'node_modules/esbuild');assert.equal(JSON.parse(fs.readFileSync(path.join(parent,'package.json'))).version,pkg.version);licenses=[{file:'esbuild/LICENSE.md (same-version parent distribution)',sha256:sha(fs.readFileSync(path.join(parent,'LICENSE.md')))}]}assert.ok(licenses.length,pkg.name+' license');inventory.push({name:pkg.name,version:pkg.version,license:pkg.license||v.license,resolved:v.resolved,integrity:v.integrity,tarballSha256:sha(b),bytes:b.length,licenses});console.log('VERIFIED '+pkg.name+' '+pkg.version);
}
assert.equal(inventory.length,15);fs.writeFileSync(path.join(here,'evidence/npm-inventory.json'),JSON.stringify({lockSha256:sha(fs.readFileSync(path.join(stage,'package-lock.json'))),bundleSha256:sha(fs.readFileSync(path.join(stage,'app.js'))),packages:inventory},null,2)+'\n');
