import pathlib,importlib.util,json,subprocess,sys
root=pathlib.Path(__file__).parent
p=root.parent.parent/'skill/scripts/jigsaw-geometry.py'
s=importlib.util.spec_from_file_location('geo',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
a={'size':[2,3,4],'connectors':[{'pos':[0,1,3],'orientation':'south_up','name':'lab:a','target':'lab:b','pool':'lab:p','joint':'aligned'}]}
b=m.transform(a,1);assert b['size']==[4,3,2]
assert b['connectors'][0]['orientation']=='west_up'
assert m.transform(b,3)==a
assert m.transform(m.transform(a,0,True),0,True)==a
assert m.matches(a,b)
c={'pos':[0,1,0],'orientation':'north_up','name':'lab:b'}
assert m.attach(a['connectors'][0],c)
assert not m.attach(a['connectors'][0],{**c,'name':'lab:c'})
assert not m.attach(a['connectors'][0],{**c,'orientation':'south_up'})
q={**a['connectors'][0],'orientation':'up_north','joint':'aligned'}
v={**c,'orientation':'down_east'}
assert not m.attach(q,v)
assert m.attach({**q,'joint':'rollable'},v)
assert m.attach({**q,'joint':''},v)
assert not m.matches({'size':[2,3,4],'connectors':[]},a)
placements=m.placements(a['connectors'][0],{'size':[2,3,4],'connectors':[c]})
assert any(x['offset']==[0,0,4] for x in placements)
subprocess.run([sys.executable,str(p),str(root.parent/'007/connector-results.json'),str(root/'geometry-real.json')],check=True)
r=json.loads((root/'geometry-real.json').read_text(encoding='utf8'))
assert r['rows']==86
out={'assertions':14,'status':'PASS','realRows':r['rows'],'equivalentPairs':len(r['matches']),'mirroredOnlyPairs':sum(all(t['mirrorX'] for t in x['transforms']) for x in r['matches'])}
(root/'geometry-tests.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps(out))
