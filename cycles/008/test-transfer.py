import pathlib,json,importlib.util,zipfile,hashlib
root=pathlib.Path(__file__).parent
s=importlib.util.spec_from_file_location('pack',root.parent.parent/'skill/scripts/pack-resolver.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
# independent miniature pack, no Kingdoms inputs
d=root/'transfer';d.mkdir(exist_ok=True);low=d/'low';high=d/'high'
def put(p,n,v):
    f=p/n;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(v if isinstance(v,bytes) else json.dumps(v).encode())
for p in (low,high):put(p,'pack.mcmeta',{'pack':{'pack_format':34,'description':'lab fixture'}})
put(low,'assets/lab/models/block/base.json',{'textures':{'all':'lab:block/a','particle':'#all'},'elements':[{}]})
put(high,'assets/lab/models/block/child.json',{'parent':'lab:block/base','textures':{'all':'lab:block/b'}})
put(low,'assets/lab/textures/block/a.png',b'fixture existence only')
put(high,'assets/lab/textures/block/b.png',b'fixture existence only')
put(high,'assets/lab/models/block/cycle.json',{'parent':'lab:block/cycle'})
put(high,'assets/lab/models/block/alias.json',{'textures':{'a':'#b','b':'#a','c':'#missing','d':'lab:block/absent'}})
put(low,'data/lab/tags/item/material.json',{'values':['lab:a','lab:b']})
put(high,'data/lab/tags/item/material.json',{'replace':True,'values':['lab:c','#lab:extra',{'id':'#lab:absent','required':False}]})
put(low,'data/lab/tags/item/extra.json',{'values':['lab:d']})
put(high,'data/lab/tags/item/loop.json',{'values':['#lab:loop']})
put(low,'assets/lab/lang/ru_ru.json',{'a':'base','b':'keep'})
put(high,'assets/lab/lang/ru_ru.json',{'a':'overlay'})
z=d/'high.zip'
with zipfile.ZipFile(z,'w') as f:
    for x in high.rglob('*'):
        if x.is_file():f.write(x,x.relative_to(high).as_posix())
a=m.Stack([low,z])
assert a.textures('lab:block/child')['particle']=={'id':'lab:block/b','present':True}
assert a.model('lab:block/child')['elements']==[{}]
assert a.tag('lab:material')==['lab:c','lab:d']
assert a.lang('lab:ru_ru')=={'a':'overlay','b':'keep'}
assert m.Stack([z,low]).tag('lab:material')==['lab:a','lab:b','lab:c','lab:d']
assert 'cycle' in a.textures('lab:block/alias')['a']['error']
assert 'unbound' in a.textures('lab:block/alias')['c']['error']
assert not a.textures('lab:block/alias')['d']['present']
for action in [lambda:a.model('lab:block/cycle'),lambda:a.tag('lab:loop'),lambda:a.model('lab:block/absent')]:
    try:action()
    except ValueError:pass
    else:raise AssertionError('must fail')
put(high,'data/lab/tags/item/optional_loop.json',{'values':[{'id':'#lab:optional_loop','required':False}]})
try:m.Stack([low,high]).tag('lab:optional_loop')
except ValueError as e:assert 'cycle' in str(e)
else:raise AssertionError('optional cycle')
blocked=d/'filter';put(blocked,'pack.mcmeta',{'pack':{'pack_format':34,'description':'fixture'},'filter':{'block':[{'namespace':'lab'}]}})
try:m.Stack([low,blocked])
except ValueError as e:assert 'native stack' in str(e)
else:raise AssertionError('unsupported filter')
out={'status':'PASS','assertions':13,'scope':'independent synthetic two-pack directory+ZIP transfer fixture; explicit order, no game/registry/atlas/custom loaders; texture files existence only','zipSHA256':hashlib.sha256(z.read_bytes()).hexdigest()}
(root/'tag-transfer-results.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps(out))
