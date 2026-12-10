import pathlib,json,sys,importlib.util,collections
root=pathlib.Path(__file__).parent
sys.path.insert(0,str(root.parent.parent/'skill/scripts'))
s=importlib.util.spec_from_file_location('occ',root.parent.parent/'skill/scripts/occupied-geometry.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
a={'size':[2,1,3],'palettes':[{'cells':[[0,0,0,'stone','{}',False],[1,0,2,'wood','{}',False]]}]}
b={'size':[3,1,2],'palettes':[{'cells':[[2,0,0,'stone','{}',False],[0,0,1,'wood','{}',False]]}]}
assert m.compare(a,a)['exactNames']
assert m.compare(b,a,1)['exactNames']
assert not m.compare(a,{'size':[2,1,3],'palettes':[{'cells':[[0,0,0,'stone','{}',False]]}]})['exactOccupied']
assert m.overlap({(0,0,0)},{(0,0,0)},(0,0,0))==1
assert m.overlap({(0,0,0)},{(0,0,0)},(1,0,0))==0
inv=json.loads((root/'occupied-inventory.json').read_text(encoding='utf8'));con=json.loads((root.parent/'007/connector-results.json').read_text(encoding='utf8'))
assert len(inv)==86 and not any('error' in x for x in inv)
assert all((a['jar'],a['entry'])==(b['jar'],b['entry']) for a,b in zip(inv,con))
pairs=json.loads((root.parent/'008/geometry-real.json').read_text(encoding='utf8'))['matches']
def load(i):return json.loads((root/'occupied-cells'/inv[i]['file']).read_text(encoding='utf8'))
out=[]
for p in pairs:
    aa,bb=load(p['a']),load(p['b']);checks=[]
    for t in p['transforms']:
        checks.append({**t,**m.compare(aa,bb,t['rotation']//90,t['mirrorX'])})
    out.append({'a':inv[p['a']]['entry'],'b':inv[p['b']]['entry'],'checks':checks,'exactOccupied':any(x.get('exactOccupied') for x in checks),'exactNames':any(x.get('exactNames') for x in checks)})
assert len(out)==34
res={'assertions':8,'pairs':len(out),'exactOccupiedPairs':sum(x['exactOccupied'] for x in out),'exactNamePairs':sum(x['exactNames'] for x in out),'rows':out,'scope':'nonair nonvoid voxels, palette order matched, no rotated block properties, NBT entity content, voxel shapes, terrain or jigsaw runtime collision proof'}
(root/'occupied-results.json').write_text(json.dumps(res,indent=2),encoding='utf8');print(json.dumps({k:v for k,v in res.items() if k!='rows'}))
