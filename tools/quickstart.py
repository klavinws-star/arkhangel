from pathlib import Path
import argparse,tempfile,subprocess,shutil,os,json,importlib.util,re
root=Path(__file__).resolve().parents[1]
a=argparse.ArgumentParser();a.add_argument('--java',action='store_true');args=a.parse_args()
def run(cmd,cwd,timeout=25):
 p=subprocess.run(cmd,cwd=cwd,capture_output=True,text=True,encoding='utf8',errors='replace',timeout=timeout)
 if p.returncode:raise RuntimeError('failed '+str(cmd)+'\n'+p.stdout+'\n'+p.stderr)
 return p.stdout
node=shutil.which('node')
if not node:raise SystemExit('Install Node.js 20+ first.')
with tempfile.TemporaryDirectory(prefix='mclab-quickstart-') as td:
 d=Path(td);s=d/'skill/scripts';s.mkdir(parents=True)
 for f in ('worldgen-audit.cjs','task-executor.cjs','progression-core.py'):
  shutil.copyfile(root/'skill/scripts'/f,s/f)
 q=d/'cycles/003';q.mkdir(parents=True);shutil.copyfile(root/'cycles/003/test-executor.cjs',q/'test-executor.cjs')
 w=json.loads(run([node,str(s/'worldgen-audit.cjs'),'--selftest'],d));assert w['status']=='PASS' and w['assertions']==8
 e=json.loads(run([node,str(q/'test-executor.cjs')],d));assert e['status']=='PASS' and e['assertions']==20
 spec=importlib.util.spec_from_file_location('progression_core',s/'progression-core.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 R=lambda out,*groups:{'out':out,'groups':[list(g) for g in groups]}
 assert m.derive([R('a',['x','y'],['z'])],['y','z'])[0]=={'a','y','z'}
 assert 'a' not in m.derive([R('a',['x','y'],['z'])],['y'])[0]
 assert 'a' in m.derive([R('a',['x']),R('a',['y'])],['y'])[0]
 assert not m.derive([R('a',['b']),R('b',['a'])],[])[0]
 assert m.derive([R('a',['b']),R('b',['a'])],['a'])[0]=={'a','b'}
 assert m.explain_unreachable([R('a',['x'],['y','z'])],{'x'},'a')[0]['missingGroups']==[['y','z']]
 try:m.derive([R('a',[])],[])
 except ValueError:pass
 else:raise AssertionError('empty group')
 results={'worldgen':8,'executor':20,'progression':7}
 if args.java:
  home=os.environ.get('JAVA_HOME')
  java=str(Path(home)/'bin'/('java.exe' if os.name=='nt' else 'java')) if home else shutil.which('java')
  javac=str(Path(home)/'bin'/('javac.exe' if os.name=='nt' else 'javac')) if home else shutil.which('javac')
  if not java or not javac:raise SystemExit('Set JAVA_HOME to JDK 21.')
  files=[str(root/'skill/scripts'/f) for f in ('AsyncFence.java','AsyncFenceTest.java')]
  run([javac,'-J-Xmx256m','--release','21','-encoding','UTF-8','-d',str(d),*files],d)
  raw=run([java,'-Xmx192m','-cp',str(d),'AsyncFenceTest',str(d)],d,60)
  match=re.search(r'^RESULT (\d+)$',raw,re.M)
  assert match and int(match[1])>=45
  results['asyncFence']=int(match[1])
 print(json.dumps({'status':'PASS','checks':results,'scope':'temporary own fixtures; not Minecraft runtime'},indent=2))
