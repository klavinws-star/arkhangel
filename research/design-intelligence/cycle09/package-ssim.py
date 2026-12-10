from pathlib import Path
import json,shutil,hashlib
r=Path(__file__).parent
skill=r.parent/'design-intelligence';lib=skill/'upstream/ssim';original=r/'upstream/ssim-original'
assert not original.exists()
original.mkdir()
for name in ['src','spec','LICENSES','package.json','PROVENANCE.json']:
 shutil.move(str(lib/name),str(original/name))
shutil.copyfile(lib/'LICENSE',original/'LICENSE')
# Portable licenses use safe paths, exact bytes.
notices=lib/'notices';notices.mkdir()
for name,target in [('obartra-ssim','obartra-ssim.txt'),('bezkrovny','bezkrovny.txt'),('rhys-e','rhys-e.txt'),('Wang et al SSIM','wang-et-al.txt')]:
 shutil.copyfile(original/'LICENSES'/name,notices/target)
manifest=json.loads((original/'PROVENANCE.json').read_text(encoding='utf-8'))
portable={'repository':manifest['repository'],'commit':manifest['commit'],'originals':'cycle09/upstream/ssim-original (external evidence, not in bundle)','files':manifest['files'],'notice_map':{name:target for name,target in [('obartra-ssim','obartra-ssim.txt'),('bezkrovny','bezkrovny.txt'),('rhys-e','rhys-e.txt'),('Wang et al SSIM','wang-et-al.txt')]}}
(lib/'PROVENANCE.json').write_bytes(json.dumps(portable,indent=2).encode())
p=r/'compile-ssim.mjs';s=p.read_text(encoding='utf-8').replace("manifest=JSON.parse(fs.readFileSync(path.join(lib,'PROVENANCE.json'),'utf8'))","original=path.join(root,'upstream/ssim-original'),manifest=JSON.parse(fs.readFileSync(path.join(original,'PROVENANCE.json'),'utf8'))").replace("path.join(lib,f.path)","path.join(original,f.path)").replace("path.join(lib,'spec/unit/scoreOnly.spec.ts')","path.join(original,'spec/unit/scoreOnly.spec.ts')")
p.write_bytes(s.encode())
p=skill/'manifest.json';m=json.loads(p.read_text(encoding='utf-8'));m['version']='0.9.0';m['references'].append('references/structural-review.md');m['evidence'].append('../cycle09/evidence')
new=['references/structural-review.md','references/structural-similarity.mjs','references/geometry-audit.mjs']+[x.relative_to(skill).as_posix() for x in lib.rglob('*') if x.is_file()]
m['assets']=sorted(set(m['assets']+new));assert len(m['assets'])+2<=64
p.write_bytes(json.dumps(m,indent=2).encode())
p=skill/'SKILL.md';s=p.read_text(encoding='utf-8').replace('0.8.0','0.9.0').replace('and the reviewed Pixelmatch wrapper;','and references/structural-review.md for Pixelmatch, SSIM and explicit DOM geometry;')
p.write_bytes(s.encode())
