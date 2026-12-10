const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root='D:/MinecraftColony_1211/TLauncher/game',mods=root+'/versions/Kingdoms1211-V11-WorldQA/mods',prior=require('../002/jar-real.json');
const names=fs.readdirSync(mods).filter(n=>n.endsWith('.jar')).sort(),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
assert.deepEqual(names,prior.inventory.map(x=>x.jar).sort());let checked=0;for(const x of prior.inventory){assert.equal(hash(path.join(mods,x.jar)),x.sha256,x.jar);checked++}
const lib=['net/neoforged/fancymodloader/loader/4.0.45/loader-4.0.45.jar','net/neoforged/JarJarSelector/0.4.1/JarJarSelector-0.4.1.jar','net/neoforged/JarJarMetadata/0.4.1/JarJarMetadata-0.4.1.jar','org/apache/maven/maven-artifact/3.8.5/maven-artifact-3.8.5.jar'];
const out={status:'PASS',checked,inventoryMatchesCycle002:true,libraries:lib.map(x=>({path:x,sha256:hash(root+'/libraries/'+x)})),profileSHA256:hash(root+'/versions/Kingdoms1211-V11-WorldQA/Kingdoms1211-V11-WorldQA.json')};
fs.writeFileSync(__dirname+'/input-verification.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out));
