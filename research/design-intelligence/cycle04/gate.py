"""Review structured owner requirements separately from original UUPM recommendations.
This is a deterministic contract checker, not a natural-language parser or release authority.
"""
from collections.abc import Mapping
def assess(requirements, candidate):
    allowed={"mode","style","category","pattern"}
    fields=set(requirements)-allowed
    if fields: raise ValueError("Unknown requirement fields: "+str(fields))
    violations=[];missing=[]
    for field, rule in requirements.items():
        if not isinstance(rule,Mapping) or not rule or set(rule)-{"allow","deny"}:
            raise ValueError("Invalid rule "+field)
        normalized={}
        for op,values in rule.items():
            if not isinstance(values,list) or not values or not all(isinstance(v,str) and v.strip() for v in values):
                raise ValueError("Invalid values "+field)
            normalized[op]={v.strip().casefold() for v in values}
        if normalized.get("allow",set())&normalized.get("deny",set()):raise ValueError("Conflicting requirements "+field)
        v=candidate.get(field)
        if not isinstance(v,str) or not v.strip():
            missing.append(field);continue
        v=v.strip().casefold()
        if ("allow" in normalized and v not in normalized["allow"]) or v in normalized.get("deny",set()):violations.append(field)
    return {"status":"blocked" if violations or missing else "manual_review_required","violations":violations,"missing":missing,"automatic_approval":False}
