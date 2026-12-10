import pathlib,json,sys,collections,itertools
root=pathlib.Path(__file__).parent
sys.path.insert(0,str(root.parent.parent/'skill/scripts'))
from geometry import *
def c(pos,orient,name='a',target='a',joint='aligned'):return dict(pos=pos,orientation=orient,name=name,target=target,pool='lab:pool',joint=joint,palette=0)
a={'size':[3,2,5],'connectors':[c([0,0,2],'west_up'),c([2,1,4],'south_up','b')]}
b=transform(a,1)
assert b['size']==[5,2,3]
assert canonical(a)==canonical(b)
assert signature(transform(b,3))==signature(a)
assert canonical(a,True)==canonical(transform(a,0,True),True)
assert can_attach(c([1,0,0],'east_up'),c([0,0,0],'west_up'))
assert not can_attach(c([1,0,0],'east_up'),c([0,0,0],'east_up'))
assert not can_attach(c([1,0,0],'east_up',target='b'),c([0,0,0],'west_up'))
assert not can_attach(c([1,0,0],'up_north'),c([0,0,0],'down_south'))
assert can_attach(c([1,0,0],'up_north',joint='rollable'),c([0,0,0],'down_south'))
assert placement(c([1,0,0],'east_up'),c([0,0,0],'west_up'))==[2,0,0]
rows=json.loads((root.parent/'007/connector-results.json').read_text(encoding='utf8'))
groups=collections.defaultdict(list);mirror=collections.defaultdict(list)
for x in rows:
    label=x['jar']+'!'+x['entry'];groups[canonical(x)].append(label);mirror[canonical(x,True)].append(label)
rot=[v for v in groups.values() if len(v)>1];mir=[v for v in mirror.values() if len(v)>1]
out={'assertions':10,'templates':len(rows),'rotationGroups':len(groups),'mirrorGroups':len(mirror),'rotationMatches':rot,'mirrorMatches':mir,'scope':'bounding dimensions and connector signatures only; no geometry equivalence of interior blocks, no missing original, no placement/collision/terrain proof'}
(root/'geometry-results.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps({k:v for k,v in out.items() if not k.endswith('Matches')}))
