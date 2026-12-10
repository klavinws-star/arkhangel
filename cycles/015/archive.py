import pathlib,zipfile,hashlib,json
r=pathlib.Path(__file__).parent.parent.parent
c=r/'cycles/015'
out=r/'archives/MinecraftEngineeringLab_015.zip'
assert not out.exists()
def keep(f):
 p=f.relative_to(r);parts=p.parts
 if any(x in ('.gradle','__pycache__','node_modules','.git') or x.startswith('test-build-') for x in parts):return False
 if parts[:3] in [('cycles','012','upstream'),('cycles','013','upstream'),('cycles','013','homes'),('cycles','013','fixture')]:return False
 if parts[:3]==('cycles','012','competitor') and f.name!='benchmark.cjs':return False
 if parts[:3]==('cycles','013','tools') and f.name not in ('package.json','package-lock.json','bun.lock'):return False
 if parts[:2]==('cycles','014') and len(parts)>2 and parts[2] in ('upstream','resolve-fixtures','modlens-home','mcdev-home','develop-home','bb-home','portable-temp'):return False
 if parts[:2]==('cycles','015') and len(parts)>2 and parts[2] in ('upstream','bb-home','mapping-cache','skills-home','logs'):return False
 if parts[:3]==('cycles','015','tools') and f.name not in ('package.json','package-lock.json'):return False
 if f.suffix.lower() in ('.jar','.class','.exe','.dll','.node','.gz','.db'):return False
 return True
files=[r/n for n in ('index.html','mastery.html','sources.json','competencies.json','CURRENT_STATE.md','CONTINUE.md')]
files += [f for top in ('cycles','skill','mastery') for f in (r/top).rglob('*') if f.is_file() and keep(f)]
with zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED,compresslevel=5,strict_timestamps=False) as z:
 for f in files:z.write(f,f.relative_to(r).as_posix())
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 names=z.namelist()
 assert all(n in names for n in ('mastery.html','skill/NATIVE_CONTENT_RU.md','skill/scripts/ScopedMapping.mjs','cycles/015/recipe-vanilla.json','cycles/015/scoped-mapping.json','cycles/015/shelter-native.json','cycles/015/world-design/tide_shelter.nbt','cycles/015/models/lantern_wisp_refined.bbmodel','cycles/015/models/wisp-refined-preview.png','cycles/015/packtest-qualified/positive.zip','cycles/015/packtest-qualified/negative.zip'))
 print(len(names),out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
