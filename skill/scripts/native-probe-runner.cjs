'use strict';
// Explicit pinned trusted inputs. No launcher, no classpath discovery, no implicit Kingdoms paths.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const allowed=new Set(['ShapeProbe.java','AtlasProbe.java','ModelResolveProbe.java','ModelSyntaxProbe.java','ConnectorProbe.java','OccupiedProbe.java']);
function run(config,source,args){
 if(!config||typeof config.java!=='string'||!path.isAbsolute(config.java)||!Array.isArray(config.classpath)||!config.classpath.length||config.classpath.length>256||!allowed.has(source)||!Array.isArray(args)||args.some(x=>typeof x!=='string'))throw Error('invalid explicit config');
 for(const e of config.classpath){if(!e||!path.isAbsolute(e.path)||!/^([a-f0-9]{64})$/.test(e.sha256)||!fs.statSync(e.path).isFile()||hash(e.path)!==e.sha256)throw Error('classpath pin mismatch: '+e?.path)}
 if(!/^[a-f0-9]{64}$/.test(config.javaSHA256)||hash(config.java)!==config.javaSHA256)throw Error('java pin mismatch');
 const r=cp.spawnSync(config.java,['-Xmx192m','-cp',config.classpath.map(x=>x.path).join(path.delimiter),path.join(__dirname,source),...args],{encoding:'utf8',timeout:45000,maxBuffer:8*1024*1024,windowsHide:true});
 if(r.status!==0)throw Error(r.stderr||String(r.error));const line=r.stdout.split(/\r?\n/).find(x=>x.startsWith('RESULT '));if(!line)throw Error('probe result missing');
 return JSON.parse(line.slice(7));
}
if(require.main===module){const [f,source,...args]=process.argv.slice(2);console.log(JSON.stringify(run(JSON.parse(fs.readFileSync(f,'utf8')),source,args),null,2))}
module.exports={run,hash};
