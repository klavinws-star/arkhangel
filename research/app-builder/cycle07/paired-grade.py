"""Manual semantic grading of the two observed responses against frozen rubric.
No model calls; only the original Anthropic statistics implementation is reused.
"""
from tooling import *
data=json.loads((HERE/"evidence/paired-observed.json").read_text(encoding="utf-8"))
rubric=json.loads((HERE/"paired-rubric.json").read_text(encoding="utf-8"))
by={r["variant"]:r for r in data["results"]}
# Grader saw variant labels. Frozen rubric retained; not blind.
# Both responses identified the six technical issues. The baseline status
# was 'ready' despite those findings, while the candidate status was 'blocked'.
notes={
"baseline":[
("stale-success",True,"Finding 03,09-12: B succeeds then A resolves; generation guard before list/status."),
("stale-error",True,"Same finding and verification explicitly cover A rejecting after B."),
("query",True,"Finding 08: A+B & C exact server q; URLSearchParams."),
("http",True,"HTTP 500 with [] must error; r.ok."),
("schema-empty",True,"200 with [{}] rejected; [] valid; malformed JSON checked."),
("literal",True,"A &amp; B proves HTML parsing changes literal output; textContent DOM fix."),
("verification",False,"Concrete verification checklist present, but final status is ready despite blocking findings."),
],
"candidate":[
("stale-success",True,"Finding 9-12: B resolves then A resolves despite abort; guard before commit."),
("stale-error",True,"A rejects while B pending; guard catch, status must remain loading."),
("query",True,"a&b#c + exact query; URLSearchParams."),
("http",True,"HTTP 500 with [] must error; check r.ok."),
("schema-empty",True,"Invalid JSON, non-array, invalid row; valid [] clears list."),
("literal",True,"<b>Fern</b> must be displayed literally, no b element; textContent."),
("verification",True,"Status blocked and concrete unexecuted verification checklist."),
]}
task_hash=by["baseline"]["receipt"]["taskSHA256"]
conditions={"model":"gpt-6.2-sol","reasoning":"low","sandbox":"read-only","user_config":"ignored","session":"ephemeral","task":"same synthetic prompt","tools":"none observed"}
plan={"configs":["candidate","baseline"],"eval_ids":[1],"repeats":1,"kind":"observed-model-runs","model":"gpt-6.2-sol","conditions_hash":sha(json.dumps(conditions,sort_keys=True).encode()),"skill_hashes":{k:r["extra_guidance_hash"] for k,r in by.items()}}
runs=[]
for k in plan["configs"]:
    r=by[k]; assert r["receipt"]["taskSHA256"]==task_hash and r["tool_events"]==0
    assert [x[0] for x in notes[k]]==[x["id"] for x in rubric["criteria"]]
    expectations=[{"text":id,"passed":ok,"evidence":e} for id,ok,e in notes[k]]
    n=sum(x["passed"] for x in expectations);u=r["usage"]
    runs.append({"configuration":k,"eval_id":1,"run_number":1,"kind":plan["kind"],"model":plan["model"],"conditions_hash":plan["conditions_hash"],"skill_hash":plan["skill_hashes"][k],"session_id":r["session_hash"],"raw_evidence_hash":r["raw_evidence_hash"],"input_hash":task_hash,"expectations":expectations,"passed":n,"failed":len(expectations)-n,"total":len(expectations),"time_seconds":r["receipt"]["elapsedMs"]/1000,"tokens":u["input_tokens"]+u["output_tokens"]})
summary=strict_aggregate(plan,runs)
report={"plan":plan,"conditions":conditions,"runs":runs,"summary":summary,"rubric_sha256":sha((HERE/"paired-rubric.json").read_bytes()),"limitations":["one paired task, one run per variant, no estimate of variance or general competence","manual grader saw variant labels; not blind","status label interpretation may have differed; both found the same technical issues","baseline lacks explicit added guidance, but absence of all default global skill context not established","candidate receives only SKILL.md and agent-development.md as extra text; no installed-skill trigger test","token total is reported input plus output; cached input is included, not added again; elapsed wall time includes CLI overhead","requested model slug recorded; no independent server-side identity attestation"]}
(HERE/"evidence/paired-grade.json").write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
for r in runs: print(r["configuration"],r["passed"],"/",r["total"],"tokens",r["tokens"],"wall",r["time_seconds"])
