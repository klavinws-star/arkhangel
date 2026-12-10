import pathlib,json,sys
root=pathlib.Path(__file__).parent
sys.path.insert(0,str(root.parent.parent/'skill/scripts'))
import geometry
rows=json.loads((root.parent/'007/connector-results.json').read_text(encoding='utf8'))
cases=json.loads((root.parent/'009/parent-pool-results.json').read_text(encoding='utf8'))['rows']
out=[]
for k,c in enumerate(cases):
    a=rows[c['parent']];b=geometry.transform(rows[c['child']],c['rotation']//90)
    p=next(x for x in a['connectors'] if x['pos']==c['parentPos'] and x['pool'] and x['pool'].split(':')[-1]+'.json' in c['pool'])
    facing=geometry.V[p['orientation'].split('_')[0]]
    adjacent=[p['pos'][i]+facing[i] for i in range(3)]
    inside=all(0<=adjacent[i]<a['size'][i] for i in range(3))
    out.append(dict(id=k,parent=a['entry'],child=rows[c['child']]['entry'],parentSize=a['size'],childSize=b['size'],offset=c['offset'],inside=inside,occupiedOverlap=c['occupiedOverlap'],pool=c['pool']))
(root/'box-input.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(len(out))
