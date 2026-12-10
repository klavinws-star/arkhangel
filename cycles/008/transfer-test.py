import pathlib,json,sys,tempfile,zipfile,hashlib
root=pathlib.Path(__file__).parent
sys.path.insert(0,str(root.parent.parent/'skill/scripts'))
from asset_resolver import build,resolve
from geometry import canonical,transform
d=root/'independent-pack';d.mkdir(exist_ok=True)
low={'assets/lab/models/base.json':{'textures':{'all':'lab:block/a','particle':'#all'},'elements':[{'faces':{'north':{'texture':'#all'}}}]},'assets/lab/models/child.json':{'parent':'lab:base','textures':{'all':'#alias','alias':'lab:renamed'}},'assets/lab/atlases/blocks.json':{'sources':[{'type':'single','resource':'lab:block/a','sprite':'lab:renamed'}]},'assets/lab/lang/en_us.json':{'lab.a':'A','lab.b':'B'},'assets/lab/textures/block/a.png':(root.parent/'007/visual-fixture/good.png').read_bytes()}
high={'assets/lab/lang/en_us.json':{'lab.a':'New'},'assets/lab/models/cycle.json':{'parent':'lab:cycle'},'assets/lab/models/bad.json':{'parent':'lab:base','textures':{'all':'#all'}},'assets/lab/models/missing.json':{'parent':'lab:base','textures':{'all':'lab:nope'}}}
for name,rows in [('base.zip',low),('overlay.zip',high)]:
    with zipfile.ZipFile(d/name,'w') as z:
        z.writestr('pack.mcmeta',json.dumps({'pack':{'pack_format':34,'description':'fixture'}}))
        for n,v in rows.items():z.writestr(n,v if isinstance(v,bytes) else json.dumps(v))
eff,langs,atlas,unknown=build([d/'base.zip',d/'overlay.zip'])
r=resolve('lab:child',eff,atlas)
assert len(r['chain'])==2
assert r['textures']==[{'id':'lab:renamed','exists':True}]
assert langs['assets/lab/lang/en_us.json']=={'lab.a':'New','lab.b':'B'}
assert resolve('lab:missing',eff,atlas)['textures'][0]['exists']==False
for name,reason in [('cycle','parent cycle'),('bad','texture cycle')]:
    try:resolve('lab:'+name,eff,atlas)
    except ValueError as e:assert reason in str(e)
    else:raise AssertionError(name)
assert not unknown
out={'assertions':7,'packHashes':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in d.glob('*.zip')},'resolved':r,'language':langs,'scope':'independent synthetic namespace and ZIP packs, no Kingdoms paths; valid PNG from previous synthetic fixture, not a launchable modpack or rendering test'}
(root/'transfer-results.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps(out))
