import pathlib,json,importlib.util
root=pathlib.Path(__file__).parent
spec=importlib.util.spec_from_file_location('core',root.parent.parent/'skill/scripts/progression-core.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
rule=lambda out,*groups:{'out':out,'groups':[list(g) for g in groups]}
a,p=m.derive([rule('a',['x','y'],['z'])],['y','z']);assert a=={'a','y','z'} and p['a']['witnesses']==['y','z']
assert 'a' not in m.derive([rule('a',['x','y'],['z'])],['y'])[0]
assert 'a' in m.derive([rule('a',['x']),rule('a',['y'])],['y'])[0]
assert not m.derive([rule('a',['b']),rule('b',['a'])],[])[0]
assert m.derive([rule('a',['b']),rule('b',['a'])],['a'])[0]=={'a','b'}
assert m.explain_unreachable([rule('a',['x'],['y','z'])],{'x'},'a')[0]['missingGroups']==[['y','z']]
try:m.derive([rule('a',[])],[])
except ValueError:pass
else:raise AssertionError('empty group')
rules=json.loads((root/'progression-combined-rules.json').read_text(encoding='utf8'));g=json.loads((root/'progression-gates.json').read_text(encoding='utf8'))
dims=['dimension:overworld','dimension:nether'];seeds=g['sourceCapabilities']+g['assumedCraftCapabilities']
s,p=m.derive(rules,dims+seeds);eyes={x for x in s if x.startswith('item:endrem:') and x[5:] in g['conditionalEyeIds']};assert len(eyes)==16
w,_=m.derive(rules,['dimension:overworld']+seeds);assert {x[5:] for x in eyes if x in w}==set(g['overworldOnlyConditionalIds'])
strict,_=m.derive(rules,dims);assert not eyes&strict
out={'status':'PASS','assertions':10,'scope':'pure deterministic Boolean solver and same real candidate-rule set, seed assumptions unchanged','conditionalEyeProofs':{x:p[x] for x in sorted(eyes)},'unreachableWithoutNether':{x:m.explain_unreachable(rules,w,x) for x in sorted(eyes-w)}}
(root/'progression-core-results.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps({'assertions':10,'conditional':len(eyes),'overworld':len(eyes&w)}))
