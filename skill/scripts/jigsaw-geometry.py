"""1.21.1 connector geometry; rotations about Y, optional X reflection, normalized bounding box."""
import itertools,collections,json,argparse
V={'north':(0,0,-1),'south':(0,0,1),'west':(-1,0,0),'east':(1,0,0),'up':(0,1,0),'down':(0,-1,0)}
D={v:k for k,v in V.items()}
def vec(v,r,m=False):
    x,y,z=v
    if m:x=-x
    for _ in range(r%4):x,z=-z,x
    return x,y,z
def orient(s,r,m=False):
    f,t=s.split('_');return D[vec(V[f],r,m)]+'_'+D[vec(V[t],r,m)]
def transform(template,r,m=False):
    size=template['size']
    if len(size)!=3 or any(not isinstance(x,int) or x<=0 for x in size):raise ValueError('size')
    corners=[vec(c,r,m) for c in itertools.product(*[(0,n-1) for n in size])]
    lo=[min(c[i] for c in corners) for i in range(3)];hi=[max(c[i] for c in corners) for i in range(3)]
    result=[]
    for c in template['connectors']:
        pos=c['pos']
        if len(pos)!=3 or any(not 0<=x<n for x,n in zip(pos,size)):raise ValueError('position')
        q=vec(pos,r,m);result.append({**c,'pos':[q[i]-lo[i] for i in range(3)],'orientation':orient(c['orientation'],r,m)})
    return {'size':[hi[i]-lo[i]+1 for i in range(3)],'connectors':result}
def attach(parent,child):
    pf,pt=parent['orientation'].split('_');cf,ct=child['orientation'].split('_')
    joint=parent.get('joint')
    if joint not in ('aligned','rollable'):joint='rollable' if pf in ('up','down') else 'aligned'
    return V[pf]==tuple(-x for x in V[cf]) and (joint=='rollable' or pt==ct) and bool(parent.get('target')) and parent['target']==child.get('name')
def sig(t):
    return tuple(t['size']),collections.Counter((c.get('palette',0),tuple(c['pos']),c['orientation'],c.get('name'),c.get('target'),c.get('pool'),c.get('joint')) for c in t['connectors'])
def matches(a,b):
    if not a['connectors'] or not b['connectors']:return []
    return [{'rotation':r*90,'mirrorX':m} for m in (False,True) for r in range(4) if sig(a)==sig(transform(b,r,m))]
def placements(parent,child):
    result=[]
    for m in (False,True):
        for r in range(4):
            t=transform(child,r,m)
            for c in t['connectors']:
                if attach(parent,c):
                    f=V[parent['orientation'].split('_')[0]]
                    result.append({'rotation':r*90,'mirrorX':m,'offset':[parent['pos'][i]+f[i]-c['pos'][i] for i in range(3)],'child':c})
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('input');p.add_argument('output');a=p.parse_args()
    rows=json.load(open(a.input,encoding='utf8'));out=[]
    for i,x in enumerate(rows):
        if x.get('error') or not x.get('connectors'):continue
        for j,y in enumerate(rows[:i]):
            if y.get('error') or not y.get('connectors') or len(x['connectors'])!=len(y['connectors']):continue
            if sorted(x['size'])!=sorted(y['size']):continue
            try:
                m=matches(x,y)
                if m:out.append({'a':i,'b':j,'transforms':m})
            except (KeyError,ValueError) as e:raise ValueError(f'rows {i},{j}: {e}')
    json.dump({'scope':'connector and box equivalence only; not block geometry, collision or generation. Reflections are analytical, not default jigsaw placement.','rows':len(rows),'matches':out},open(a.output,'w',encoding='utf8'),indent=2)
