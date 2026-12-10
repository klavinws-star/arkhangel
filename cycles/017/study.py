from pathlib import Path
import urllib.request,json,hashlib,re
r=Path(__file__).parent
def get(u,cap=3000000):
 req=urllib.request.Request(u,headers={'User-Agent':'MasteryLab/0.17'})
 with urllib.request.urlopen(req,timeout=10) as f:
  b=f.read(cap+1)
  if len(b)>cap: raise ValueError('size cap')
  return b
rows=[]
for repo in ['embeddedt/mcdev-mcp','langyo/minecraft-mod-mcp','VazkiiMods/Bliss']:
 row={'repo':repo,'files':[]}
 try:
  u='https://api.github.com/repos/'+repo
  m=json.loads(get(u));c=json.loads(get(u+'/commits/'+m['default_branch']))['sha']
  t=json.loads(get(u+'/git/trees/'+c+'?recursive=1',6000000))
  row.update(commit=c,license=(m.get('license') or {}).get('spdx_id','unknown'),truncated=t.get('truncated'))
  a=[x for x in t['tree'] if x['type']=='blob' and x.get('size',999999)<65000]
  if repo.startswith('embeddedt'):
   sel=[x for x in a if x['path'] in ['README.md','FAQ.md','LICENSE','build.gradle.kts'] or re.search(r'(Tool|Server|Source|ModIndex|Search).*\.java$',x['path'])]
  elif repo.startswith('langyo'):
   sel=[x for x in a if x['path'] in ['LICENSE','CONTRIBUTING.md'] or re.search(r'packages/minecraft-mod-mcp/src/.*(discovery|transport|tools|server).*\.ts$',x['path'])]
  else:
   sel=[x for x in a if x['path'] in ['README.md','LICENSE'] or re.search(r'patchouli_books/.*/entries/.*(difficulty|peaceful|food|combat|explor).*\.json$',x['path'],re.I)]
  sel.sort(key=lambda x:(not x['path'] in ['README.md','FAQ.md','LICENSE','build.gradle.kts','CONTRIBUTING.md'],x['path']))
  row['candidatePaths']=[x['path'] for x in sel][:40]
  for x in sel[:6]:
   b=get('https://raw.githubusercontent.com/'+repo+'/'+c+'/'+x['path'],100000)
   d=r/'upstream'/repo.replace('/','--')/x['path'];d.parent.mkdir(parents=True,exist_ok=True);d.write_bytes(b)
   row['files'].append(dict(path=x['path'],sha256=hashlib.sha256(b).hexdigest()))
 except Exception as e:row['error']=str(e)
 rows.append(row);(r/'external-sources.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
 print(json.dumps(row),flush=True)
