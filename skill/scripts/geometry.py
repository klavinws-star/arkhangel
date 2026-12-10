"""Connector geometry for horizontal D4 transforms; no block-state or terrain equivalence claim."""
from itertools import product
V={'north':(0,0,-1),'south':(0,0,1),'west':(-1,0,0),'east':(1,0,0),'up':(0,1,0),'down':(0,-1,0)}
D={v:k for k,v in V.items()}
def vec(v,r,mirror):
    x,y,z=v
    if mirror:x=-x
    for _ in range(r):x,z=-z,x
    return (x,y,z)
def transform(t,r,mirror=False):
    w,h,l=t['size']
    if min(w,h,l)<=0:raise ValueError('size')
    corners=[vec((x,y,z),r,mirror) for x,y,z in product((0,w-1),(0,h-1),(0,l-1))]
    lo=tuple(min(c[i] for c in corners) for i in range(3));hi=tuple(max(c[i] for c in corners) for i in range(3))
    out=[]
    for c in t['connectors']:
        a,b=c['orientation'].split('_');pos=vec(c['pos'],r,mirror)
        out.append({**c,'pos':[pos[i]-lo[i] for i in range(3)],'orientation':D[vec(V[a],r,mirror)]+'_'+D[vec(V[b],r,mirror)]})
    return {'size':[hi[i]-lo[i]+1 for i in range(3)],'connectors':out}
def signature(t):
    return (tuple(t['size']),tuple(sorted((c.get('palette',0),tuple(c['pos']),c['orientation'],c['name'],c['target'],c['pool'],c.get('joint','')) for c in t['connectors'])))
def canonical(t,mirrors=False):
    return min(signature(transform(t,r,m)) for r,m in product(range(4),range(2) if mirrors else [False]))
def can_attach(parent,child):
    f,t=parent['orientation'].split('_');g,u=child['orientation'].split('_')
    joint=parent.get('joint','')
    roll=joint=='rollable' or (joint not in ('aligned','rollable') and f in ('up','down'))
    return V[f]==tuple(-x for x in V[g]) and (roll or t==u) and parent['target']==child['name']
def placement(parent,child):
    if not can_attach(parent,child):return None
    d=V[parent['orientation'].split('_')[0]]
    return [parent['pos'][i]+d[i]-child['pos'][i] for i in range(3)]
