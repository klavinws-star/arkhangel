from pathlib import Path
import argparse,hashlib,json,subprocess,time,sys,re
c=Path(__file__).parent
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def memory():
 p=subprocess.run(['powershell.exe','-NoProfile','-Command','(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory'],capture_output=True,text=True,timeout=12)
 return int(p.stdout.strip()) if p.stdout.strip().isdigit() else 0
a=argparse.ArgumentParser();a.add_argument('profile',choices=['positive','negative']);a.add_argument('--run',action='store_true');args=a.parse_args()
cfg=json.loads((c/'fabric-stage.json').read_text(encoding='utf8'));profile=next(x for x in cfg['profiles'] if x['name']==args.profile);d=c/profile['directory']
# Recheck immutable staged artifacts, and reject any extra mods or datapacks.
def verify(pin):
 p=(c/pin['path']).resolve();assert p.is_relative_to(c.resolve()) and p.is_file();assert sha(p)==pin['sha256'],str(p)
for pin in cfg['libs']+profile['pins']:verify(pin)
assert sha(cfg['java']['path'])==cfg['java']['sha256']
expected={str((c/x['path']).resolve()) for x in profile['pins'] if '/mods/' in x['path'].replace('\\','/')}
assert {str(x.resolve()) for x in (d/'mods').iterdir()}==expected
assert {x.name for x in (d/'world/datapacks').iterdir()}=={args.profile+'.zip'}
eula=d/'eula.txt'
accepted=eula.is_file() and any(re.fullmatch(r'\s*eula\s*=\s*true\s*',line) for line in eula.read_text(encoding='utf8').splitlines())
ram=memory();result={'profile':args.profile,'acceptedEula':accepted,'freeKiB':ram,'pinsVerified':True,'executed':False,'expectedTests':profile['expectedTests'],'expectedExit':profile['expectedExit']}
if not accepted:result['blocked']='operator has not independently accepted Minecraft EULA in this isolated directory'
elif ram<6291456:result['blocked']='less than 6 GiB free memory'
elif not args.run:result['blocked']='preflight only: --run required'
else:
 # No EULA manipulation, no remote access, online-mode stays enabled. Separate fresh profile for each test.
 cmd=[cfg['java']['path'],'-Xmx2G','-XX:ActiveProcessorCount=2','-Dpacktest.auto','-Dpacktest.auto.annotations','-cp',';'.join(str((c/x['path']).resolve()) for x in cfg['libs']),'net.fabricmc.loader.impl.launch.server.FabricServerLauncher','nogui']
 log=d/'packtest-run.log'
 with log.open('wb') as f:
  p=subprocess.Popen(cmd,cwd=d,stdout=f,stderr=subprocess.STDOUT)
  start=time.monotonic();reason=None
  while p.poll() is None:
   time.sleep(3)
   if time.monotonic()-start>180:reason='180s timeout';break
   if memory()<3145728:reason='memory guard';break
  if reason and p.poll() is None:subprocess.run(['taskkill','/PID',str(p.pid),'/T','/F'],capture_output=True,timeout=15)
  p.wait(timeout=15)
 result.update(executed=True,exit=p.returncode,stopReason=reason,elapsedSeconds=round(time.monotonic()-start,1),logSHA256=sha(log),runtimeVerdict='REVIEW_EXACT_DISCOVERED_TEST_NAMES_AND_ASSERTIONS; EXIT ALONE NOT A PASS')
(c/('packtest-'+args.profile+'-preflight.json')).write_text(json.dumps(result,indent=2),encoding='utf8')
print(json.dumps(result),flush=True)
if not result['executed'] and args.run:sys.exit(3)
