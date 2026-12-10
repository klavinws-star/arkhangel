"""Discrete occupied voxel comparisons, not Minecraft collision shapes."""
import itertools,collections
from geometry import vec
def transformed(t,r,m):
    corners=[vec(c,r,m) for c in itertools.product(*[(0,n-1) for n in t['size']])]
    lo=[min(c[i] for c in corners) for i in range(3)]
    result=[]
    for p in t['palettes']:
        cells={}
        for x,y,z,name,props,nbt in p['cells']:
            q=vec((x,y,z),r,m)
            cells[tuple(q[i]-lo[i] for i in range(3))]=(name,props,nbt)
        result.append(cells)
    return result
def compare(a,b,r=0,m=False):
    aa,bb=transformed(a,0,False),transformed(b,r,m)
    if len(aa)!=len(bb):return {'status':'palette_count_differs'}
    rows=[]
    for x,y in zip(aa,bb):
        common=x.keys()&y.keys();union=x.keys()|y.keys()
        rows.append({'occupiedA':len(x),'occupiedB':len(y),'intersection':len(common),'union':len(union),'jaccard':len(common)/len(union) if union else 1.0,'sameBlockNames':sum(x[k][0]==y[k][0] for k in common),'sameRawStateOnly':sum(x[k][:2]==y[k][:2] for k in common),'blockEntitiesA':sum(v[2] for v in x.values()),'blockEntitiesB':sum(v[2] for v in y.values())})
    return {'status':'compared','palettes':rows,'exactOccupied':all(q['intersection']==q['union'] for q in rows),'exactNames':all(q['sameBlockNames']==q['union'] for q in rows)}
def overlap(a,b,offset):
    return len(set(a)&{tuple(p[i]+offset[i] for i in range(3)) for p in b})
