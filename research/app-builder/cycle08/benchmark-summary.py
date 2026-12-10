"""Objective observed matrix; reuses cycle07 strict gate and actual Anthropic aggregator."""
import sys,json,hashlib,statistics
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/"cycle07"))
from tooling import strict_aggregate,sha
plan_path=here/"benchmark-plan.json"
p=json.loads(plan_path.read_text(encoding="utf-8"))
d=json.loads((here/"evidence/benchmark-observed.json").read_text(encoding="utf-8"))
assert d["complete"] is True and d["planSha256"]==sha(plan_path.read_bytes())
assert len(d["runs"])==len(p["order"])==12 and len({x["sessionHash"] for x in d["runs"]})==12
tasks={t["id"]:t for t in p["tasks"]}
counts={};runs=[];conditions=sha(json.dumps({k:p[k] for k in ("model","reasoning","sandbox","minimumFreeMiB")},sort_keys=True).encode())
for index,(row,ordered) in enumerate(zip(d["runs"],p["order"]),1):
    task,variant=row["taskId"],row["variant"]
    assert [task,variant]==ordered and row["index"]==index
    assert row["status"]=="observed" and row["exitCode"]==0 and row["toolEvents"]==0
    assert row["guidanceHash"]==d["guidanceHashes"][variant] and row["taskHash"]==sha(tasks[task]["prompt"].encode())
    key=tasks[task]["key"];assert set(row["answer"])==set(key)
    expectations=[{"text":k,"passed":row["answer"][k]==v,"evidence":"Exact objective answer: "+row["answer"][k]+"; expected "+v} for k,v in key.items()]
    passed=sum(x["passed"] for x in expectations);assert passed==row["passed"] and len(key)==row["total"]
    n=counts.get((task,variant),0)+1;counts[(task,variant)]=n
    u=row["usage"]
    runs.append({"configuration":variant,"eval_id":task,"run_number":n,"kind":"observed-model-runs","model":p["model"],"conditions_hash":conditions,"skill_hash":row["guidanceHash"],"session_id":row["sessionHash"],"raw_evidence_hash":row["rawHash"],"input_hash":row["taskHash"],"expectations":expectations,"passed":passed,"failed":len(key)-passed,"total":len(key),"time_seconds":row["elapsedMs"]/1000,"tokens":u["input_tokens"]+u["output_tokens"]})
assert all(v==2 for v in counts.values()) and len(counts)==6
pairs={}
for left,right in [("v070","baseline"),("v080","baseline"),("v080","v070")]:
    configs=[left,right]
    pairplan={"configs":configs,"eval_ids":list(tasks),"repeats":2,"kind":"observed-model-runs","model":p["model"],"conditions_hash":conditions,"skill_hashes":d["guidanceHashes"]}
    pairs[left+"-vs-"+right]=strict_aggregate(pairplan,[r for r in runs if r["configuration"] in configs])
totals={}
for v in p["variants"]:
    q=[r for r in runs if r["configuration"]==v]
    totals[v]={"runs":len(q),"passed":sum(r["passed"] for r in q),"total":sum(r["total"] for r in q),"reported_input_plus_output_tokens":sum(r["tokens"] for r in q),"mean_wall_seconds":statistics.mean(r["time_seconds"] for r in q)}
report={"totals":totals,"paired":pairs,"limitations":p["notes"]+["Two narrow synthetic decision tasks with explicit conditions; ceiling effect; no general competence, speed or cost inference.","Objective key scoring, not blind independent human review. Requested model recorded, provider identity not independently attested.","Input + output token count includes cached input as a subset; no monetary cost estimate. Repeated tasks are repeat measurements, not twelve unique tasks."]}
(here/"evidence/benchmark-summary.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
for k,v in totals.items():print(k,v)
