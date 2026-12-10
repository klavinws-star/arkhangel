"""Bounded breadth-first search over inventory vectors; no implicit gate grants."""
from collections import Counter,deque
from itertools import product
def route(rules,initial,goal,gates=(),max_states=20000,max_steps=32,max_stock=128):
    if any(not isinstance(n,int) or n<0 or n>max_stock for n in list(initial.values())+list(goal.values())):raise ValueError('invalid count')
    if not 0<max_states<=100000 or not 0<=max_steps<=128:raise ValueError('limits')
    gates=set(gates);prepared=[]
    for r in rules:
        if not set(r.get('requires',[]))<=gates:continue
        groups=r['groups']
        if len(groups)>9 or any(not g for g in groups):raise ValueError('invalid groups')
        count=r.get('count',1)
        if not isinstance(count,int) or not 1<=count<=max_stock:raise ValueError('output count')
        n=1
        for g in groups:n*=len(set(g))
        if n>4096:return {'status':'unknown','reason':'ingredient branching limit'}
        prepared.append((r['out'],count,sorted({tuple(sorted(x)) for x in product(*(sorted(set(g)) for g in groups))}),r.get('id',r['out'])))
    def key(s):return tuple(sorted((k,v) for k,v in s.items() if v>0))
    def enough(s):return all(s.get(k,0)>=v for k,v in goal.items())
    start=key(initial);q=deque([(start,[])]);seen={start};truncated=False
    while q:
        state,steps=q.popleft();s=dict(state)
        if enough(s):return {'status':'reachable','steps':steps,'final':s,'visited':len(seen)}
        if len(steps)>=max_steps:truncated=True;continue
        for out,count,choices,rid in prepared:
            for choice in choices:
                used=Counter(choice)
                if any(s.get(k,0)<v for k,v in used.items()):continue
                t=Counter(s);t.subtract(used);t[out]+=count
                if t[out]>max_stock:truncated=True;continue
                k=key(t)
                if k in seen:continue
                if len(seen)>=max_states:return {'status':'unknown','reason':'state limit','visited':len(seen)}
                seen.add(k);q.append((k,steps+[{'rule':rid,'consumed':dict(used),'output':out,'count':count}]))
    return {'status':'unknown' if truncated else 'unreachable_in_model','reason':'bounded search' if truncated else 'exhausted finite candidate rules','visited':len(seen)}
