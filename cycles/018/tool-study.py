from pathlib import Path
import urllib.request,json,hashlib,subprocess
r=Path(__file__).parent
def get(u,cap=6000000):
 req=urllib.request.Request(u,headers={'User-Agent':'MasteryLab/0.18'})
 with urllib.request.urlopen(req,timeout=12) as f:
  b=f.read(cap+1);assert len(b)<=cap;return b
rows=[]
for repo,wanted in [
 ('Mysticpasta1/QuestGen',['README.md','LICENSE','names.py','generate.py','check.py','index.py']),
 ('Zatho-Volkith/ftb-universal-questbook',['README.md','LICENSE','tools/validate.py','tools/qid.py','tools/snbt.py','tests/test_validate.py','library.json','ID-REGISTRY.md']),
 ('ParticleG/ftb-quests',['README.md','LICENSE','SKILL.md']),
 ('VazkiiMods/Bliss',['README.md']),
 ('Prunoideae/ProbeJS',['README.md','LICENSE'])]:
 row={'repo':repo,'files':[]}
 try:
  u='https://api.github.com/repos/'+repo;m=json.loads(get(u))
  commit='1f56661bbdbc1fd89ecad77703dbbd405ceddbd7' if repo=='VazkiiMods/Bliss' else json.loads(get(u+'/commits/'+m['default_branch']))['sha']
  t=json.loads(get(u+'/git/trees/'+commit+'?recursive=1',15000000))
  row.update(commit=commit,license=(m.get('license') or {}).get('spdx_id','unknown'),truncated=t.get('truncated'))
  paths={x['path']:x for x in t['tree'] if x['type']=='blob' and x.get('size',999999)<200000}
  selected=[]
  for w in wanted:
   if w in paths:selected.append(w)
   elif '/' not in w:
    cand=[x for x in paths if x.endswith('/'+w)]
    if cand:selected.append(sorted(cand,key=len)[0])
  if repo=='VazkiiMods/Bliss':
   selected += [x for x in paths if 'en_us/entries/' in x and x.endswith('.json')][:5]
  if repo=='Prunoideae/ProbeJS':
   selected += [x for x in paths if x.endswith('.java') and ('TypeScript' in x or 'Declaration' in x)][:3]
  row['selected']=selected
  for x in dict.fromkeys(selected):
   b=get('https://raw.githubusercontent.com/'+repo+'/'+commit+'/'+x,200000);p=r/'upstream'/repo.replace('/','--')/x;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b);row['files'].append(dict(path=x,sha256=hashlib.sha256(b).hexdigest(),bytes=len(b)))
 except Exception as e:row['error']=str(e)
 rows.append(row);(r/'external-sources.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
 print(json.dumps({k:v for k,v in row.items() if k!='selected'},ensure_ascii=True),flush=True)
