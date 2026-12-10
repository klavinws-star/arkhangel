"""Pinned source identities, scoped and auditable. Never fuzzy-match or silently redirect."""
import csv,hashlib,io,json,pathlib,subprocess,unicodedata,re
from collections import defaultdict
PIN="7a2be2524d438f1b9518172cdefcafde63d8ef9a"
ROOT=pathlib.Path(__file__).resolve().parent
def norm(v):
    if not isinstance(v,str) or not v.strip():raise ValueError("invalid label")
    return " ".join(unicodedata.normalize("NFC",v).casefold().split())
def git(repo,*args):
    return subprocess.check_output(["git","-C",str(repo),*args])
def blob(repo,path):
    b=git(repo,"show",PIN+":"+path)
    sha=git(repo,"rev-parse",PIN+":"+path).decode().strip()
    if hashlib.sha1(("blob "+str(len(b))+"\0").encode()+b).hexdigest()!=sha:raise ValueError("source blob mismatch")
    return b,sha
def local_id(field,label):
    return field+".local."+hashlib.sha256(norm(label).encode()).hexdigest()[:20]
def build(repo):
    fields={f:{} for f in ("mode","style","category","pattern")}
    sources={}
    def add(f,i,label,aliases,status,origin,meta=None):
        d=fields[f].get(i)
        if d:
            if norm(d["label"])!=norm(label) or d["status"]!=status:raise ValueError("identity conflict "+i)
            d["origins"].append(origin)
            d["aliases"]=sorted(set(d["aliases"]+aliases))
        else:fields[f][i]={"label":label,"aliases":sorted(set(aliases)),"status":status,"origins":[origin],"meta":meta or {}}
    for v,a in [("light",["светлая"]),("dark",["тёмная","темная"])]:
        add("mode","mode."+v,v,a,"active",{"kind":"local enum"})
    specs=[("style","styles.csv","Style Category","Style ID"),("category","products.csv","Product Type",None),("category","ui-reasoning.csv","UI_Category",None),("pattern","landing.csv","Pattern Name","Pattern ID")]
    for field,file,label_col,id_col in specs:
        path="src/ui-ux-pro-max/data/"+file
        b,sha=blob(repo,path)
        rows=list(csv.DictReader(io.StringIO(b.decode("utf-8-sig"),newline="")))
        sources[file]={"blob":sha,"rows":len(rows),"path":path}
        for row in rows:
            label=row[label_col].strip()
            if not label:raise ValueError("blank label "+file)
            official=row[id_col].strip() if id_col else ""
            if id_col and (not official or not re.fullmatch(r"[a-z0-9][a-z0-9-]*",official)):raise ValueError("invalid upstream ID "+str(official))
            ident=field+".upstream."+official if official else local_id(field,label)
            aliases=[a.strip() for a in row.get("Aliases","").split("|") if a.strip()]
            if official:aliases.append(official)
            status=row.get("Status","active").strip().casefold() or "active"
            add(field,ident,label,aliases,status,{"file":file,"no":row["No"],"blob":sha,"identity":"upstream" if official else "local label hash"},{"replacement_domain":row.get("Replacement Domain",""),"replacement_id":row.get("Replacement ID",""),"parent":row.get("Parent Style ID","")})
    data={"version":2,"upstream":PIN,"sources":sources,"fields":fields,"legacy_aliases":{}}
    # Carry forward only aliases whose previous group has exactly one source label match.
    old=json.loads((ROOT.parent/"cycle05"/"aliases.json").read_text(encoding="utf-8-sig"))
    idx=index(data)
    for field,items in old["fields"].items():
        for ident,aliases in items.items():
            hits=set()
            for a in aliases:
                matches=idx[field].get(norm(a),set())
                if len(matches)==1:hits.update(matches)
                elif len(matches)>1:hits.update(matches)
            if len(hits)!=1:
                data["legacy_aliases"][ident]={"status":"unmapped_or_ambiguous","targets":sorted(hits)}
                continue
            target=next(iter(hits));data["legacy_aliases"][ident]={"status":"mapped","targets":[target]}
            fields[field][target]["aliases"]=sorted(set(fields[field][target]["aliases"]+[ident,*aliases]))
    return data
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
def coverage(data):
    idx=index(data)
    return {"sources":data["sources"],"fields":{f:{"identities":len(rows),"active":sum(r["status"]=="active" for r in rows.values()),"status_counts":{s:sum(r["status"]==s for r in rows.values()) for s in sorted({r["status"] for r in rows.values()})},"unique_labels":sum(len(v)==1 for v in idx[f].values()),"ambiguous":{k:sorted(v) for k,v in sorted(idx[f].items()) if len(v)>1}} for f,rows in data["fields"].items()},"legacy":data["legacy_aliases"]}
if __name__=="__main__":
    data=build(ROOT.parents[3]/"upstream-uupm")
    (ROOT/"registry.json").write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
    (ROOT/"evidence"/"registry-coverage.json").write_text(json.dumps(coverage(data),ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(coverage(data),ensure_ascii=False))
