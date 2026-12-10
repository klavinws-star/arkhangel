import pathlib,zipfile,hashlib,json
r=pathlib.Path(__file__).parent.parent.parent
c=r/'cycles/014'
for x in json.loads((c/'exports.json').read_text(encoding='utf8')):
 p=pathlib.Path(x['file']);assert hashlib.sha256(p.read_bytes()).hexdigest()==x['sha256']
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  index=json.loads(z.read('modrinth.index.json'))
  assert index['versionId']==x['version'] and index['dependencies']['fabric-loader']=='0.19.3'
  assert any(n.endswith('/lab-content/FIRST_SESSION_RU.md') for n in z.namelist())
  if x['pack']=='emberwatch':assert any(n.endswith('/resourcepacks/emberwatch-brass-ember.zip') for n in z.namelist())
out=r/'archives/MinecraftEngineeringLab_014.zip'
assert not out.exists()
def keep(f):
 p=f.relative_to(r);parts=p.parts
 if any(x in ('.gradle','__pycache__','node_modules','.git') or x.startswith('test-build-') for x in parts):return False
 if parts[:3] in [('cycles','012','upstream'),('cycles','013','upstream'),('cycles','013','homes'),('cycles','013','fixture')]:return False
 if parts[:3]==('cycles','012','competitor') and f.name!='benchmark.cjs':return False
 if parts[:3]==('cycles','013','tools') and f.name not in ('package.json','package-lock.json','bun.lock'):return False
 if parts[:2]==('cycles','014') and len(parts)>2 and parts[2] in ('upstream','resolve-fixtures','modlens-home','mcdev-home','develop-home','bb-home','portable-temp'):return False
 if f.suffix.lower() in ('.jar','.class','.exe','.dll','.node','.gz','.db'):return False
 return True
files=[r/n for n in ('index.html','mastery.html','sources.json','competencies.json','CURRENT_STATE.md','CONTINUE.md')]
files += [f for top in ('cycles','skill','mastery') for f in (r/top).rglob('*') if f.is_file() and keep(f)]
with zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED,compresslevel=5,strict_timestamps=False) as z:
 for f in files:z.write(f,f.relative_to(r).as_posix())
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 names=z.namelist()
 assert all(n in names for n in ('mastery.html','mastery/catalog.json','skill/QUALIFICATION_RU.md','skill/scripts/FabricResolveProbe.java','cycles/014/resolver-results.json','cycles/014/packtest-resolve-results.json','cycles/014/modlens-benchmark.json','cycles/014/models/field_seal-preview.png','cycles/014/animation-native.json','cycles/014/experiments/harbor/build/modrinth/Harbor - Coastal Living-0.3.0.mrpack','cycles/014/experiments/workshop/build/modrinth/Workshop - Mechanical Workshop-0.3.0.mrpack','cycles/014/experiments/emberwatch/build/modrinth/Emberwatch - Arcane Frontier-0.2.0.mrpack'))
 print(len(names),out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
