import pathlib,zipfile,hashlib
r=pathlib.Path(__file__).parent.parent.parent
out=r/'archives/MinecraftEngineeringLab_013.zip'
assert not out.exists()
def keep(f):
 p=f.relative_to(r);parts=p.parts
 if any(x in ('.gradle','__pycache__','node_modules','.git') or x.startswith('test-build-') for x in parts):return False
 if parts[:3] in [('cycles','012','upstream'),('cycles','013','upstream'),('cycles','013','homes'),('cycles','013','fixture')]:return False
 if parts[:3]==('cycles','012','competitor') and f.name!='benchmark.cjs':return False
 if parts[:3]==('cycles','013','tools') and f.name not in ('package.json','package-lock.json','bun.lock'):return False
 if f.suffix.lower() in ('.jar','.class','.exe','.dll'):return False
 return True
files=[r/n for n in ('index.html','mastery.html','sources.json','competencies.json','CURRENT_STATE.md','CONTINUE.md')]
files += [f for top in ('cycles','skill','mastery') for f in (r/top).rglob('*') if f.is_file() and keep(f)]
with zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED,compresslevel=5,strict_timestamps=False) as z:
 for f in files:z.write(f,f.relative_to(r).as_posix())
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 names=z.namelist()
 assert all(n in names for n in ('mastery.html','mastery/catalog.json','skill/CREATIVE_RU.md','cycles/013/ai-comparison.json','cycles/013/blockbench-results.json','cycles/013/models/field_seal.bbmodel','cycles/013/creative-native.json','cycles/013/experiments/harbor/build/modrinth/Harbor - Coastal Living-0.2.0.mrpack','cycles/013/experiments/workshop/build/modrinth/Workshop - Mechanical Workshop-0.2.0.mrpack','cycles/013/experiments/emberwatch/build/modrinth/Emberwatch - Arcane Frontier-0.1.0.mrpack'))
 print(len(names),out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
