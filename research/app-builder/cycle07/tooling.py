"""Lab-only adapters around pinned upstream tools. No install or activation."""
from __future__ import annotations
import hashlib, importlib.util, json, math, os, re, shutil, stat, sys, tempfile, zipfile
from pathlib import Path
HERE = Path(__file__).resolve().parent
LAB = HERE.parent
SKILL = LAB / "app-builder"
UPSTREAM = HERE / "upstream"
AGENT_SRC = UPSTREAM / "agentskills" / "skills-ref" / "src"
ANTHROPIC = UPSTREAM / "anthropic-skills" / "skills" / "skill-creator"
OPENAI = UPSTREAM / "openai-skills" / "skills" / ".system" / "skill-creator"
sys.path.insert(0, str(AGENT_SRC))
sys.path.insert(0, str(ANTHROPIC))
from skills_ref import validate, read_properties, to_prompt
from scripts.package_skill import package_skill
from scripts.aggregate_benchmark import aggregate_results

def load_source(name, file):
    spec = importlib.util.spec_from_file_location(name, file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

openai_quick = load_source("openai_quick", OPENAI / "scripts" / "quick_validate.py")
anthropic_quick = load_source("anthropic_quick", ANTHROPIC / "scripts" / "quick_validate.py")
openai_metadata = load_source("openai_metadata", OPENAI / "scripts" / "generate_openai_yaml.py")

def sha(data):
    return hashlib.sha256(data).hexdigest()

def validate_pack(skill):
    """Standard syntax check only; no model trust or grants."""
    return validate(Path(skill))

def exact_members(skill):
    """Fail closed on unexpected files/links before using upstream ZIP writer."""
    skill = Path(skill)
    if not skill.is_dir() or skill.is_symlink() or getattr(skill.lstat(),"st_file_attributes",0)&0x400:
        raise ValueError("Expected regular directory")
    manifest_path=skill/"manifest.json"
    st=manifest_path.lstat()
    if not stat.S_ISREG(st.st_mode) or st.st_nlink!=1 or getattr(st,"st_file_attributes",0)&0x400 or not 1<=st.st_size<=1048576:
        raise ValueError("Unsafe manifest file")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    assets = manifest.get("assets")
    if not isinstance(assets,list) or not all(isinstance(x,str) for x in assets):
        raise ValueError("Invalid asset list")
    names = ["SKILL.md","manifest.json",*assets]
    if len(set(x.lower() for x in names)) != len(names):
        raise ValueError("Duplicate members")
    for n in names:
        if not all(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}",p) and not p.endswith(".") and not re.fullmatch(r"(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?",p,re.I) for p in n.split("/")):
            raise ValueError("Unsafe member path")
    data = {}
    todo = [skill]
    total = 0
    while todo:
        d=todo.pop()
        for f in d.iterdir():
            st=f.lstat()
            if stat.S_ISLNK(st.st_mode) or getattr(st,"st_file_attributes",0)&0x400:
                raise ValueError("Link/reparse denied")
            if stat.S_ISDIR(st.st_mode):
                todo.append(f)
                continue
            if not stat.S_ISREG(st.st_mode) or st.st_nlink!=1:
                raise ValueError("Non-regular or hard-linked member")
            name=f.relative_to(skill).as_posix()
            if name not in names or not 1<=st.st_size<=1048576:
                raise ValueError("Unexpected/oversized member: "+name)
            value=f.read_bytes()
            if len(value)!=st.st_size:
                raise ValueError("Member size changed")
            data[name]=value;total+=len(value)
            if total>4194304 or len(data)>64:
                raise ValueError("Bundle limit")
    if set(data)!=set(names):
        raise ValueError("Missing or unexpected member")
    return data

def export_candidate(skill, outdir):
    """Original Anthropic ZIP packager, but only on a frozen exact snapshot."""
    data=exact_members(skill)
    if Path(outdir).exists(): raise ValueError("Output directory already exists")
    Path(outdir).mkdir(parents=False)
    with tempfile.TemporaryDirectory(prefix="ark-skill-stage-") as tmp:
        snapshot=Path(tmp)/Path(skill).name
        snapshot.mkdir()
        for n,b in data.items():
            f=snapshot/n;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
        errors=validate_pack(snapshot)
        if errors: raise ValueError("Invalid skill: "+str(errors))
        archive=package_skill(snapshot,Path(outdir))
        if not archive: raise ValueError("Upstream packager refused")
        with zipfile.ZipFile(archive) as z:
            prefix=snapshot.name+"/"
            expected={prefix+n:b for n,b in data.items()}
            if len(z.namelist())!=len(expected) or set(z.namelist())!=set(expected):
                raise ValueError("Unexpected archive members")
            for n,b in expected.items():
                if z.read(n)!=b: raise ValueError("Archive content mismatch: "+n)
        return {"sha256":sha(archive.read_bytes()),"members":len(data),"bytes":archive.stat().st_size,"member_sha256":{n:sha(b) for n,b in sorted(data.items())},"status":"research-export-only; not installed or approved"}

def strict_aggregate(plan,runs):
    """Invoke original Anthropic statistics only for complete, explicit paired data.
    Does not authenticate model identity or independence; caller must preserve raw evidence.
    """
    configs=plan["configs"]
    eval_ids=plan["eval_ids"]
    repeats=plan["repeats"]
    kind=plan["kind"]
    if len(configs)!=2 or len(set(configs))!=2 or len(set(eval_ids))!=len(eval_ids) or not eval_ids or type(repeats)!=int or not 1<=repeats<=20 or kind not in ("software-fixture","observed-model-runs"):
        raise ValueError("Invalid paired plan")
    expected={(c,e,i) for c in configs for e in eval_ids for i in range(1,repeats+1)}
    if len(runs)!=len(expected):
        raise ValueError("Incomplete run matrix; no aggregate")
    found=set();sessions=set();results={c:[] for c in configs};criteria={};inputs={}
    def integer(x): return type(x)==int and x>=0
    def number(x): return type(x) in (int,float) and math.isfinite(x) and x>=0
    for r in runs:
        key=(r["configuration"],r["eval_id"],r["run_number"])
        if key not in expected or key in found: raise ValueError("Duplicate or unknown run")
        if r["kind"]!=kind or r["model"]!=plan["model"] or r["conditions_hash"]!=plan["conditions_hash"] or r["skill_hash"]!=plan["skill_hashes"][key[0]]:
            raise ValueError("Unmatched run conditions")
        sid=r["session_id"]
        if not isinstance(sid,str) or not sid or sid in sessions: raise ValueError("Missing/repeated session identifier")
        if not re.fullmatch(r"[a-f0-9]{64}",r["raw_evidence_hash"]) or not re.fullmatch(r"[a-f0-9]{64}",r["input_hash"]):
            raise ValueError("Missing evidence identity")
        if key[1] in inputs and inputs[key[1]]!=r["input_hash"]: raise ValueError("Input mismatch")
        inputs[key[1]]=r["input_hash"]
        checks=r["expectations"]
        if not isinstance(checks,list) or not checks or any(not isinstance(c.get("text"),str) or not c["text"] or type(c.get("passed"))!=bool or not isinstance(c.get("evidence"),str) or not c["evidence"] for c in checks):
            raise ValueError("Invalid grading evidence")
        labels=tuple(c["text"] for c in checks)
        if len(set(labels))!=len(labels) or (key[1] in criteria and criteria[key[1]]!=labels): raise ValueError("Grading criteria mismatch")
        criteria[key[1]]=labels
        passed=sum(c["passed"] for c in checks);total=len(checks)
        if r["passed"]!=passed or r["total"]!=total or r["failed"]!=total-passed: raise ValueError("Inconsistent grade")
        if not number(r.get("time_seconds")) or not integer(r.get("tokens")): raise ValueError("Missing/invalid measured metrics; no substitution")
        sessions.add(sid);found.add(key)
        results[key[0]].append({"pass_rate":passed/total,"time_seconds":r["time_seconds"],"tokens":r["tokens"]})
    if found!=expected: raise ValueError("Incomplete matrix")
    stats=aggregate_results(results)
    return {"kind":kind,"delta_direction":configs[0]+" minus "+configs[1],"run_count":len(found),"statistics":stats,"warning":"Fixture values are not model performance" if kind=="software-fixture" else "Separate-session identifiers are recorded, not independently authenticated; no automatic approval"}
