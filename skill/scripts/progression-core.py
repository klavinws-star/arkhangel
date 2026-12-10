"""Deterministic Boolean AND/OR reachability. No quantities or probability semantics."""
from collections import defaultdict
def derive(rules,seeds):
    if any(not isinstance(x,str) or not x for x in seeds):raise ValueError('invalid seed')
    reached=set(seeds);proof={x:{'seed':True} for x in sorted(reached)}
    normalized=[]
    for i,r in enumerate(rules):
        if not isinstance(r,dict) or not isinstance(r.get('out'),str) or not r['out'] or not isinstance(r.get('groups'),list):raise ValueError('invalid rule')
        groups=r['groups']
        if any(not isinstance(g,list) or not g or any(not isinstance(x,str) or not x for x in g) for g in groups):raise ValueError('invalid requirement group')
        normalized.append((i,r['out'],[sorted(set(g)) for g in groups]))
    pending=normalized
    while pending:
        added={};next_pending=[]
        for i,out,groups in pending:
            if out in reached:continue
            if all(any(v in reached for v in group) for group in groups):
                if out not in added:added[out]={'ruleIndex':i,'witnesses':[next(v for v in group if v in reached) for group in groups]}
            else:next_pending.append((i,out,groups))
        if not added:break
        proof.update(added);reached.update(added);pending=next_pending
    return reached,proof
def explain_unreachable(rules,reached,target):
    return [{'ruleIndex':i,'missingGroups':[sorted(g) for g in r['groups'] if not any(x in reached for x in g)]} for i,r in enumerate(rules) if r['out']==target and target not in reached]
