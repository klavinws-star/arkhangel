from pathlib import Path
import os,json,hashlib,subprocess,time
c=Path(__file__).parent;r=c.parent.parent
cfg=json.loads((c/'fabric-stage.json').read_text(encoding='utf8'))
java=Path(cfg['java']['path']);cache=Path(r'D:\MinecraftColony_1211/AI_Companion/gradle-cache')
gradle=next((cache/'wrapper/dists/gradle-9.2.1-bin').rglob('gradle.bat'))
env=os.environ.copy();env.update(JAVA_HOME=str(java.parent.parent),GRADLE_USER_HOME=str(r/'toolchain/gradle-home'),GRADLE_RO_DEP_CACHE=str(cache/'caches'),CI='true',JAVA_TOOL_OPTIONS='-XX:ActiveProcessorCount=2 -Xmx768m')
env['PATH']=str(java.parent)+os.pathsep+env['PATH']
project=c/'wisp-mdg'
def mem():
 p=subprocess.run(['powershell.exe','-NoProfile','-Command','(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory'],capture_output=True,text=True,timeout=10)
 return int(p.stdout.strip()) if p.stdout.strip().isdigit() else 0
ram=mem();result={'initialFreeKiB':ram,'scope':'actual official MDG offline build attempt, isolated writable Gradle home, existing dependency cache read-only, no run task'}
if ram<6291456:result['blocked']='memory'
else:
 log=c/'mdg-qa-build.log'
 args=['cmd.exe','/d','/c',str(gradle),'--offline','--no-daemon','--max-workers=1','--console=plain','-PincludeGameTests','build']
 with log.open('wb') as f:
  p=subprocess.Popen(args,cwd=project,env=env,stdout=f,stderr=subprocess.STDOUT)
  start=time.monotonic();reason=None
  while p.poll() is None:
   time.sleep(3)
   if time.monotonic()-start>60:reason='60s timeout';break
   if mem()<3145728:reason='memory guard';break
  if reason and p.poll() is None:
   subprocess.run(['taskkill','/PID',str(p.pid),'/T','/F'],capture_output=True,timeout=15)
  p.wait(timeout=15)
 result.update(exit=p.returncode,stopReason=reason,elapsedSeconds=round(time.monotonic()-start,1),tail=log.read_text(encoding='utf8',errors='replace')[-4500:])
 if p.returncode==0:
  jar=project/'build/libs/masterywisp-0.1.0-qa.jar'
  assert jar.is_file()
  import zipfile
  with zipfile.ZipFile(jar) as z:assert z.testzip() is None;result['classes']=len([n for n in z.namelist() if n.endswith('.class')]);assert 'data/masterywisp/recipe/guide_seal.json' in z.namelist()
  result['jarSHA256']=hashlib.sha256(jar.read_bytes()).hexdigest()
(c/'mdg-qa-build.json').write_text(json.dumps(result,indent=2),encoding='utf8');print(json.dumps(result),flush=True)
