"""Versioned, field-scoped local canonical IDs; limited vocabulary, no fuzzy matching."""
import json,pathlib,unicodedata
from collections.abc import Mapping
def norm(v):
    if not isinstance(v,str) or not v.strip():raise ValueError("invalid label")
    return " ".join(unicodedata.normalize("NFC",v).casefold().split())
def index(data):
    if set(data)!={"version","fields"} or data["version"]!=1:raise ValueError("registry version")
    result={}
    for field,items in data["fields"].items():
        m={}
        for ident,aliases in items.items():
            if not ident.startswith(field+".") or not isinstance(aliases,list):raise ValueError("bad registry")
            for alias in [ident,*aliases]:
                k=norm(alias)
                if k in m and m[k]!=ident:raise ValueError("ambiguous alias")
                m[k]=ident
        result[field]=m
    return result
REG=index(json.loads(pathlib.Path(__file__).with_name("aliases.json").read_text(encoding="utf-8-sig")))
def assess(spec,candidate,registry=REG):
    if not isinstance(spec,Mapping) or set(spec)!={"version","requirements"} or type(spec["version"]) is not int or spec["version"]!=1:raise ValueError("schema version")
    rules=spec["requirements"]
    if not isinstance(rules,Mapping) or set(rules)-set(registry):raise ValueError("unknown field")
    violations=[];missing=[];unknown=[];resolved={}
    for field,rule in rules.items():
        if not isinstance(rule,Mapping) or not rule or set(rule)-{"allow","deny"}:raise ValueError("invalid rule")
        ops={}
        for op,values in rule.items():
            if not isinstance(values,list) or not values:raise ValueError("invalid list")
            try:ops[op]={registry[field][norm(v)] for v in values}
            except KeyError:raise ValueError("unknown requirement alias") from None
        if ops.get("allow",set())&ops.get("deny",set()):raise ValueError("conflicting canonical requirements")
        val=candidate.get(field)
        if val is None or val=="":missing.append(field);continue
        try:v=registry[field][norm(val)]
        except (KeyError,ValueError):unknown.append(field);continue
        resolved[field]=v
        if ("allow" in ops and v not in ops["allow"]) or v in ops.get("deny",set()):violations.append(field)
    return {"status":"blocked" if violations or missing or unknown else "manual_review_required","violations":violations,"missing":missing,"unknown":unknown,"resolved":resolved,"automatic_approval":False}
