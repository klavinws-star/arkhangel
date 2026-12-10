const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=process.env.MC_GAME_ROOT||'D:/MinecraftColony_1211/TLauncher/game';
const profile=process.env.MC_PROFILE_JSON||path.join(root,'versions/Kingdoms1211-V11-WorldQA/Kingdoms1211-V11-WorldQA.json');
const j=JSON.parse(fs.readFileSync(profile,'utf8').replace(/^\uFEFF/,''));
const libs=j.libraries.map(x=>{if(x.downloads?.artifact?.path)return path.join(root,'libraries',x.downloads.artifact.path);const [g,a,v,c]=x.name.split(':');return path.join(root,'libraries',g.replace(/\./g,'/'),a,v,a+'-'+v+(c?'-'+c:'')+'.jar')}).filter(x=>fs.existsSync(x));
const java=process.env.JAVA_EXE||path.join(root,'runtime/java-runtime-delta/windows/java-runtime-delta/bin/java.exe');
const r=cp.spawnSync(java,['-Xmx512m','-cp',[process.env.MC_MAPPED_JAR||'D:/MinecraftColony_1211/AI_Companion/jarvis-source/build/moddev/artifacts/neoforge-21.1.251-merged.jar',...libs,path.join(root,"versions/Kingdoms1211-V11-WorldQA/mods/ftb-library-neoforge-2101.1.40.jar")].join(path.delimiter),path.join(__dirname,'QuestProbe.java'),...process.argv.slice(2)],{encoding:'utf8',maxBuffer:16*1024*1024,cwd:path.resolve(__dirname,'../..')});
if(r.error)throw r.error;if(r.status!==0){console.error(r.stderr,r.stdout);process.exit(r.status||1)}process.stdout.write(r.stdout);
