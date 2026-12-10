from pathlib import Path
import urllib.request,json,hashlib
r=Path(__file__).parent
rows=json.loads((r/'external-sources.json').read_text(encoding='utf8'))
def get(u,cap=6000000):
 with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'MasteryLab/0.17'}),timeout=10) as f:
  b=f.read(cap+1);assert len(b)<=cap;return b
for row in rows:
 repo=row['repo'];c=row['commit'];a=[]
 try:
  if repo.startswith('embeddedt'):
   a=[x for x in row['candidatePaths'] if x.endswith(('SearchMappingsTool.java','SearchMappingsToolTest.java','GetMinecraftSourcesTool.java'))]
  elif repo.startswith('Vazkii'):
   t=json.loads(get('https://api.github.com/repos/'+repo+'/git/trees/'+c+'?recursive=1'))
   candidates=[x['path'] for x in t['tree'] if x['type']=='blob' and x.get('size',999999)<65000 and ('patchouli' in x['path'].lower() or x['path'].startswith('config/'))]
   row['guideCandidates']=candidates[:100]
   # Select actual tutorial entries rather than generated caches or images.
   entries=[x for x in candidates if x.endswith('.json') and '/entries/' in x]
   a=sorted(entries,key=lambda x:(not any(w in x.lower() for w in ['combat','food','difficulty','peaceful','explor','start','guide']),x))[:5]
   if not a:a=[x for x in candidates if x.endswith(('.toml','.json','.cfg')) and 'bliss' in x.lower()][:4]
  for x in a[:5]:
   b=get('https://raw.githubusercontent.com/'+repo+'/'+c+'/'+x,100000)
   d=r/'upstream'/repo.replace('/','--')/x;d.parent.mkdir(parents=True,exist_ok=True);d.write_bytes(b)
   row['files'].append(dict(path=x,sha256=hashlib.sha256(b).hexdigest()))
   print(repo,x,b[:900].decode('utf8','replace'),flush=True)
 except Exception as e:row['extraError']=str(e)
(r/'external-sources.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
