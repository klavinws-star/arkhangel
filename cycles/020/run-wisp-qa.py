from pathlib import Path
import os,json,hashlib,zipfile,subprocess,re,sys,time
c=Path(__file__).parent;r=c.parent.parent;p=c/'wisp-mdg';d=p/'run-gametest';d.mkdir(exist_ok=True)
def read(f):return json.loads(Path(f).read_text(encoding='utf8'))
def sha(f):
 with open(f,'rb') as x:return hashlib.file_digest(x,'sha256').hexdigest()
original=read(c/'mdg-build.json');qa=read(c/'mdg-qa-build.json');assert original['exit']==qa['exit']==0
for name,x in [('masterywisp-0.1.0.jar',original),('masterywisp-0.1.0-qa.jar',qa)]:
 f=p/'build/libs'/name;assert sha(f)==x['jarSHA256']
 with zipfile.ZipFile(f) as z:
  assert z.testzip() is None
  assert ('lab/wisp/WispGameTests.class' in z.namelist())==('qa' in name)
  assert ('data/masterywisp/structure/wisp_room.nbt' in z.namelist())==('qa' in name)
stage=read(c/'wisp-mdg-stage.json');assert sha(c/stage['geckolib']['path'])==stage['geckolib']['sha256']
cfg=read(c/'fabric-stage.json');java=Path(cfg['java']['path']);assert sha(java)==cfg['java']['sha256']
def memory():
 a=subprocess.run(['powershell.exe','-NoProfile','-Command','(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory'],capture_output=True,text=True,timeout=12);return int(a.stdout.strip()) if a.stdout.strip().isdigit() else 0
eula=d/'eula.txt';accepted=eula.is_file() and any(re.fullmatch(r'\s*eula\s*=\s*true\s*',line) for line in eula.read_text(encoding='utf8').splitlines())
ram=memory();result={'acceptedEula':accepted,'freeKiB':ram,'productAndQAArtifactPinsVerified':True,'executed':False,'expectedTests':['registration','ownerAndPersistence','navigation']}
if not accepted:result['blocked']='operator has not independently accepted Minecraft EULA in run-gametest'
elif ram<6291456:result['blocked']='less than 6 GiB free memory'
elif '--run' not in sys.argv:result['blocked']='preflight only: --run required'
else:
 cache=Path(r'D:\MinecraftColony_1211/AI_Companion/gradle-cache');gradle=next((cache/'wrapper/dists/gradle-9.2.1-bin').rglob('gradle.bat'))
 props=d/'server.properties'
 if not props.exists():props.write_text('server-ip=127.0.0.1\nserver-port=25577\nonline-mode=true\nenable-rcon=false\nenable-query=false\n',encoding='ascii')
 env=os.environ.copy();env.update(JAVA_HOME=str(java.parent.parent),GRADLE_USER_HOME=str(r/'toolchain/gradle-home'),GRADLE_RO_DEP_CACHE=str(cache/'caches'),CI='true',JAVA_TOOL_OPTIONS='-XX:ActiveProcessorCount=2 -Xmx768m');env['PATH']=str(java.parent)+os.pathsep+env['PATH']
 log=c/'wisp-gametest-run.log';start=time.monotonic();reason=None
 with log.open('wb') as f:
  x=subprocess.Popen(['cmd.exe','/d','/c',str(gradle),'--offline','--no-daemon','--max-workers=1','--console=plain','-PincludeGameTests','runGameTestServer'],cwd=p,env=env,stdout=f,stderr=subprocess.STDOUT)
  while x.poll() is None:
   time.sleep(3)
   if time.monotonic()-start>180:reason='180s timeout';break
   if memory()<3145728:reason='memory guard';break
  if reason and x.poll() is None:subprocess.run(['taskkill','/PID',str(x.pid),'/T','/F'],capture_output=True,timeout=15)
  x.wait(timeout=15)
 result.update(executed=True,exit=x.returncode,stopReason=reason,elapsedSeconds=round(time.monotonic()-start,1),logSHA256=sha(log),runtimeVerdict='REVIEW_EXACT_DISCOVERED_TEST_NAMES_AND_ASSERTIONS; EXIT ALONE NOT A PASS')
(c/'wisp-gametest-preflight.json').write_text(json.dumps(result,indent=2),encoding='utf8');print(json.dumps(result),flush=True)
if not result['executed'] and '--run' in sys.argv:sys.exit(3)
