import pathlib,zipfile,hashlib
r=pathlib.Path(__file__).parent.parent.parent
out=r/'archives/MinecraftEngineeringLab_012.zip'
assert not out.exists()
def keep(f):
 p=f.relative_to(r);parts=p.parts
 if any(x in ('.gradle','__pycache__','node_modules','.git') or x.startswith('test-build-') for x in parts):return False
 if parts[:3]==('cycles','012','upstream'):return False
 if parts[:3]==('cycles','012','competitor') and f.name!='benchmark.cjs':return False
 if f.suffix.lower() in ('.jar','.class','.exe','.dll'):return False
 return True
files=[r/n for n in ('index.html','mastery.html','sources.json','competencies.json','CURRENT_STATE.md','CONTINUE.md')]
files += [f for top in ('cycles','skill','mastery') for f in (r/top).rglob('*') if f.is_file() and keep(f)]
with zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED,compresslevel=5,strict_timestamps=False) as z:
 for f in files:z.write(f,f.relative_to(r).as_posix())
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 names=z.namelist()
 assert all(n in names for n in ('mastery.html','mastery/catalog.json','skill/MASTERY_RU.md','skill/scripts/FabricPredicateProbe.java','cycles/012/portable-gate-results.json','cycles/012/competitor-mcp-benchmark.json','cycles/012/experiments/harbor/build/modrinth/Harbor - Coastal Living-0.1.1.mrpack','cycles/012/experiments/workshop/build/modrinth/Workshop - Mechanical Workshop-0.1.1.mrpack'))
 print(len(names),out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
