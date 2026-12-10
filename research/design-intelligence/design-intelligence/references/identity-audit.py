"""Standalone advisory checker; pass the pinned canonical registry explicitly."""
import unicodedata
from collections import defaultdict
PIN="7a2be2524d438f1b9518172cdefcafde63d8ef9a"
def norm(v):
    if not isinstance(v,str) or not v.strip():raise ValueError("invalid label")
    return " ".join(unicodedata.normalize("NFC",v).casefold().split())
def index(data):
    if data["version"]!=2 or data["upstream"]!=PIN:raise ValueError("registry version or pin")
    result={}
    for field,items in data["fields"].items():
        m=defaultdict(set)
        for ident,row in items.items():
            for a in [ident,row["label"],*row["aliases"]]:m[norm(a)].add(ident)
        result[field]=dict(m)
    return result
def resolve(data,idx,field,value):
    ids=idx[field].get(norm(value),set())
    if not ids:return None,"unknown"
    if len(ids)!=1:return None,"ambiguous"
    ident=next(iter(ids))
    if data["fields"][field][ident]["status"]!="active":return ident,"inactive"
    return ident,"known"
def assess(spec,candidate,data):
    if not isinstance(spec,dict) or set(spec)!={"version","requirements"} or type(spec["version"]) is not int or spec["version"]!=2:raise ValueError("schema version")
    rules=spec["requirements"];idx=index(data)
    if not isinstance(rules,dict) or set(rules)-set(idx) or not isinstance(candidate,dict):raise ValueError("invalid input")
    violations=[];missing=[];unresolved={};resolved={}
    for field,rule in rules.items():
        if not isinstance(rule,dict) or not rule or set(rule)-{"allow","deny"}:raise ValueError("invalid rule")
        ops={}
        for op,values in rule.items():
            if not isinstance(values,list) or not values:raise ValueError("invalid list")
            targets=set()
            for v in values:
                ident,status=resolve(data,idx,field,v)
                if status!="known":raise ValueError("requirement "+status)
                targets.add(ident)
            ops[op]=targets
        if ops.get("allow",set())&ops.get("deny",set()):raise ValueError("conflicting canonical requirements")
        val=candidate.get(field)
        if val is None or val=="":missing.append(field);continue
        try:ident,status=resolve(data,idx,field,val)
        except ValueError:ident,status=None,"invalid"
        # Generator-provided style ID and display label must agree if both supplied.
        if field=="style" and candidate.get("style_id") is not None:
            try:other,other_status=resolve(data,idx,field,candidate["style_id"])
            except ValueError:other,other_status=None,"invalid"
            if other_status!="known" or status!="known" or other!=ident:status="identity_mismatch"
        if status!="known":unresolved[field]=status;continue
        resolved[field]=ident
        if ("allow" in ops and ident not in ops["allow"]) or ident in ops.get("deny",set()):violations.append(field)
    return {"status":"blocked" if violations or missing or unresolved else "manual_review_required","violations":violations,"missing":missing,"unresolved":unresolved,"resolved":resolved,"automatic_approval":False}
def identity(data,idx,field,value):
    if value is None or value=="":return {"status":"missing"}
    try:ids=idx[field].get(norm(value),set())
    except ValueError:return {"status":"invalid"}
    if not ids:return {"status":"unknown"}
    if len(ids)!=1:return {"status":"ambiguous","matches":sorted(ids)}
    ident=next(iter(ids));row=data["fields"][field][ident]
    out={"status":row["status"],"id":ident}
    meta=row["meta"];target=meta.get("replacement_id");domain=meta.get("replacement_domain")
    if target:
        f={"landing":"pattern","style":"style"}.get(domain,domain)
        matches=idx.get(f,{}).get(norm(target),set())
        out["replacement_hint"]={"domain":domain,"source_id":target,"matches":sorted(matches),"accepted":False}
    return out
def audit(data,candidate):
    idx=index(data);out={f:identity(data,idx,f,candidate.get(f)) for f in ("mode","style","category","pattern")}
    sid=identity(data,idx,"style",candidate.get("style_id"))
    out["style_id"]=sid
    if out["style"]["status"]=="active" and sid["status"]=="active" and out["style"]["id"]!=sid["id"]:
        out["style"]["status"]="identity_mismatch"
    if candidate.get("product_source") is None:
        out["category"]["source_status"]="no_source"
    else:
        source=identity(data,idx,"category",candidate["product_source"])
        out["category"]["source_status"]="matched" if source.get("id") and source.get("id")==out["category"].get("id") else "source_mismatch"
    if out["pattern"]["status"]=="unknown" and candidate.get("pattern_derivation"):
        out["pattern"]["status"]="derived_unregistered"
        out["pattern"]["derivation"]=candidate["pattern_derivation"]
    issues=[f for f,v in out.items() if v["status"]!="active" or ("source_status" in v and v["source_status"]!="matched")]
    return {"identities":out,"issues":issues,"status":"blocked" if issues else "manual_review_required","automatic_approval":False}
def evaluate(data,spec,candidate):
    rules=assess(spec,candidate,data);ids=audit(data,candidate)
    return {"requirements":rules,"identity":ids,"status":"blocked" if "blocked" in (rules["status"],ids["status"]) else "manual_review_required","automatic_approval":False}
