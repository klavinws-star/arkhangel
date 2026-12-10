from pathlib import Path
import shutil
r=Path(__file__).parent
for n in ('loader.mjs','cpu.mjs','render-run.mjs','scene/index.html'):
 p=r/n;shutil.copyfile(p,r/'evidence'/('r160-'+p.name))
 s=p.read_text(encoding='utf8')
 if n=='loader.mjs':s=s.replace('../cycle12/upstream/three/three.module.js','upstream/three-r163/three.module.js').replace('upstream/Pass.js','upstream/three-r163/Pass.js')
 if n=='cpu.mjs':s=s.replace("exact Three r160","exact Three r163").replace("T.REVISION==='160'","T.REVISION==='163'")
 if n=='render-run.mjs':s=s.replace('cycle12/upstream/three/three.module.js','cycle14/upstream/three-r163/three.module.js').replace('cycle14/upstream/Pass.js','cycle14/upstream/three-r163/Pass.js')
 if n=='scene/index.html':s=s.replace('../../cycle12/upstream/three/three.module.js','../upstream/three-r163/three.module.js').replace('../upstream/Pass.js','../upstream/three-r163/Pass.js')
 p.write_bytes(s.encode())
shutil.copyfile(r/'evidence/cpu.json',r/'evidence/cpu-r160.json')
