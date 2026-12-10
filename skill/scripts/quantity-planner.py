"""Bounded deterministic inventory transitions; explicit gates, no assumed drops."""
from collections import Counter
import math
def alternatives(x,tags):
    if isinstance(x,list):return sorted({i for a in x for i in alternatives(a,tags)})
    if 'item' in x:return [x['item']]
    if 'tag' in x:return tags.get(x['tag'],[])
    raise ValueError('unsupported ingredient')
def inputs(recipe,tags={}):
    t=recipe['type']
    if t=='minecraft:crafting_shaped':
        slots=[recipe['key'][c] for row in recipe['pattern'] for c in row if c!=' ']
    elif t=='minecraft:crafting_shapeless':slots=recipe['ingredients']
    else:raise ValueError('unsupported recipe type')
    groups=[alternatives(s,tags) for s in slots]
    if not groups or any(not g for g in groups):raise ValueError('unresolved ingredient')
    if len(groups)>9:raise ValueError('too many crafting slots')
    return groups
def consume(groups,stock,max_nodes=50000):
    if any(not isinstance(n,int) or n<0 for n in stock.values()):raise ValueError('invalid stock')
    rem=Counter(stock);groups=sorted(groups,key=lambda g:(len(g),tuple(g)));nodes=0
    def dfs(i):
        nonlocal nodes
        nodes+=1
        if nodes>max_nodes:raise RuntimeError('search limit; unknown')
        if i==len(groups):return True
        for item in groups[i]:
            if rem[item]>0:
                rem[item]-=1
                if dfs(i+1):return True
                rem[item]+=1
        return False
    return dict(+rem) if dfs(0) else None
def apply(rule,stock,gates):
    if not set(rule.get('requires',[]))<=set(gates):return None
    rem=consume(rule['groups'],stock)
    if rem is None:return None
    out=Counter(rem);qty=rule.get('count',1)
    if not isinstance(qty,int) or qty<1:raise ValueError('invalid output count')
    out[rule['out']]+=qty
    return dict(out)
def attempts(p,confidence):
    if not 0<p<=1 or not 0<confidence<1:raise ValueError('probability')
    return 1 if p==1 else math.ceil(math.log1p(-confidence)/math.log1p(-p))
