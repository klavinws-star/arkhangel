from pathlib import Path
import json,hashlib,shutil
c=Path(__file__).parent;r=c.parent.parent
src=Path(r'D:\MinecraftColony_1211/AI_Companion/gradle-cache/caches/neoformruntime')
dst=r/'toolchain/gradle-home/caches/neoformruntime'
def sha(p,a='sha256'):
 with open(p,'rb') as f:return hashlib.file_digest(f,a).hexdigest()
v=json.loads((src/'artifacts/minecraft_1.21.1_version_manifest.json').read_text(encoding='utf8'))
assert v['id']=='1.21.1'
rows=[]
for key,name in [('client','client.jar'),('server','server.jar'),('client_mappings','client_mappings.txt')]:
 p=src/'artifacts'/('minecraft_1.21.1_'+name);d=dst/'artifacts'/p.name
 assert sha(p,'sha1')==v['downloads'][key]['sha1'] and p.stat().st_size==v['downloads'][key]['size']
 d.parent.mkdir(parents=True,exist_ok=True)
 if d.exists():assert sha(d)==sha(p)
 else:shutil.copyfile(p,d)
 assert sha(d)==sha(p);rows.append({'name':p.name,'sha256':sha(d),'officialSHA1':sha(d,'sha1'),'bytes':d.stat().st_size})
# Existing local intermediate results are reusable cache candidates, not independently validated game output.
for p in (src/'intermediate_results').iterdir():
 if not p.is_file() or p.suffix not in ('.txt','.jar','.zip','.tsrg'):continue
 d=dst/'intermediate_results'/p.name;d.parent.mkdir(parents=True,exist_ok=True)
 if d.exists():assert sha(d)==sha(p)
 else:shutil.copyfile(p,d)
 assert sha(d)==sha(p);rows.append({'name':'intermediate_results/'+p.name,'sha256':sha(d),'bytes':d.stat().st_size})
(c/'mdg-cache-seed.json').write_text(json.dumps({'files':rows,'totalBytes':sum(x['bytes'] for x in rows),'scope':'official three downloads SHA1/size checked; copied previous intermediate cache candidates with SHA256 readback, not production edits'},indent=2),encoding='utf8')
for n in ['mdg-build.json','mdg-build.log']:shutil.copyfile(c/n,c/(n+'.first'))
print('SEED',len(rows),sum(x['bytes'] for x in rows),flush=True)
