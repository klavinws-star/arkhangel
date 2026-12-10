import pathlib,json,sys,itertools
root=pathlib.Path(__file__).parent
sys.path.insert(0,str(root.parent.parent/'skill/scripts'))
import geometry
rows=json.loads((root.parent/'007/connector-results.json').read_text(encoding='utf8'))
r=json.loads((root/'geometry-real.json').read_text(encoding='utf8'))
pairs={(x['a'],x['b']) for x in r['matches']}
expected={(i,j) for i,a in enumerate(rows) for j,b in enumerate(rows[:i]) if a['connectors'] and b['connectors'] and geometry.canonical(a,True)==geometry.canonical(b,True)}
assert pairs==expected,(len(pairs),len(expected),sorted(pairs^expected))
assert all(any(not v['mirrorX'] for v in x['transforms'])==(geometry.canonical(rows[x['a']])==geometry.canonical(rows[x['b']])) for x in r['matches'])
out={'status':'PASS','assertions':2,'pairs':len(pairs),'scope':'independent pair enumeration agrees with earlier canonical connector signatures for nonempty connectors; not block geometry'}
(root/'geometry-crosscheck.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps(out))
