from pathlib import Path
import json,subprocess,hashlib
r=Path(__file__).parent
cfg=json.loads((r/'../012/portable-gate-config.json').read_text(encoding='utf8'))
mapping=Path(r'D:\MinecraftColony_1211\AI_Companion\gradle-cache\caches\neoformruntime\artifacts\minecraft_1.21.1_client_mappings.txt')
prior=json.loads((r/'../015/scoped-mapping.json').read_text(encoding='utf8'))
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
assert sha(mapping)==prior['config']['mapping']['sha256']
assert sha(cfg['loader'])==cfg['loaderSHA256'] and sha(cfg['java'])==cfg['javaSHA256']
p=subprocess.run([cfg['java'],'-Xmx192m','-XX:ActiveProcessorCount=2','-cp',cfg['loader'],str(r/'MappingIoProbe.java'),str(mapping)],capture_output=True,encoding='utf8',errors='replace',timeout=30)
log=p.stdout+'\n'+p.stderr;(r/'mappingio.log').write_text(log,encoding='utf8')
result={'exit':p.returncode,'passes':[x for x in log.splitlines() if x.startswith('PASS ')],'mappingSHA256':sha(mapping),'loaderSHA256':sha(cfg['loader']),'scope':'actual MappingIO relocated in pinned Fabric Loader 0.19.3; reads whole official Mojang mapping, exact owner/primitive descriptor, no game or decompile','tail':log[-2000:]}
(r/'mappingio-results.json').write_text(json.dumps(result,indent=2),encoding='utf8');print(json.dumps(result))
assert p.returncode==0 and len(result['passes'])==4
