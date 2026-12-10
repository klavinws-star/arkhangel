'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=process.env.MC_GAME_ROOT||'D:/MinecraftColony_1211/TLauncher/game';
const libs=['com/electronwill/night-config/core/3.8.3/core-3.8.3.jar','com/electronwill/night-config/toml/3.8.3/toml-3.8.3.jar','org/apache/maven/maven-artifact/3.8.5/maven-artifact-3.8.5.jar','org/apache/commons/commons-lang3/3.14.0/commons-lang3-3.14.0.jar','com/google/code/gson/gson/2.10.1/gson-2.10.1.jar'].map(x=>path.join(root,'libraries',x));
const java=process.env.JAVA_EXE||path.join(root,'runtime/java-runtime-delta/windows/java-runtime-delta/bin/java.exe');
for(const p of [java,...libs])if(!fs.existsSync(p))throw Error('Missing approved runtime/library: '+p);
const r=cp.spawnSync(java,['-Xmx384m','-cp',libs.join(path.delimiter),path.join(__dirname,'JarAudit.java'),...process.argv.slice(2)],{encoding:'utf8',maxBuffer:32*1024*1024});
if(r.error)throw r.error;if(r.status!==0){console.error(r.stderr);process.exit(r.status||1)}JSON.parse(r.stdout);process.stdout.write(r.stdout);
