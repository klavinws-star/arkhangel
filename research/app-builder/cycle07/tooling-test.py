from tooling import *
from copy import deepcopy
import contextlib, io
passed=[]; comparisons=[]
def check(name, value):
    assert value, name
    passed.append(name); print("PASS "+name)
def reject(name, fn, substring):
    try: fn()
    except (ValueError, KeyError) as e:
        assert substring in str(e), (name,str(e))
    else: raise AssertionError(name)
    check(name,True)

with tempfile.TemporaryDirectory(prefix="ark-validator-") as tmp:
    root=Path(tmp)
    cases=[
        ("valid","valid", "name: valid\ndescription: Purpose of skill\n",True),
        ("compatibility","compatibility","name: compatibility\ndescription: Useful task\ncompatibility: Windows research only\n",True),
        ("empty-name","empty-name","name: ''\ndescription: Useful task\n",False),
        ("empty-description","empty-description","name: empty-description\ndescription: ''\n",False),
        ("wrong-folder","wrong-folder","name: other-name\ndescription: Useful task\n",False),
        ("duplicate","duplicate","name: duplicate\ndescription: First\ndescription: Second\n",False),
        ("too-long","too-long","name: too-long\ndescription: "+"x"*1025+"\n",False),
        ("unknown-key","unknown-key","name: unknown-key\ndescription: Useful task\nunknown-field: value\n",False),
    ]
    for label,folder,front,valid in cases:
        d=root/folder;d.mkdir();(d/"SKILL.md").write_text("---\n"+front+"---\n# Body\n",encoding="utf-8")
        strict=validate_pack(d);oa=openai_quick.validate_skill(d);an=anthropic_quick.validate_skill(d)
        comparisons.append({"case":label,"expected_valid":valid,"reference_errors":strict,"openai_quick":list(oa),"anthropic_quick":list(an)})
        check("official reference: "+label, (not strict)==valid)
    # Actual source generator; rerun in disposable copy, verify bytes and interface.
    d=root/"metadata-probe";d.mkdir();(d/"SKILL.md").write_text("---\nname: metadata-probe\ndescription: Verify skill metadata\n---\n# Body\n",encoding="utf-8")
    args=["display_name=Metadata Probe","short_description=Verify reusable skill metadata"]
    with contextlib.redirect_stdout(io.StringIO()):
        f=openai_metadata.write_openai_yaml(d,"metadata-probe",args);first=f.read_bytes()
        f=openai_metadata.write_openai_yaml(d,"metadata-probe",args)
    check("actual OpenAI metadata generator deterministic",f.read_bytes()==first and b"Metadata Probe" in first)
    bad=root/"bad-metadata";bad.mkdir()
    with contextlib.redirect_stdout(io.StringIO()): result=openai_metadata.write_openai_yaml(bad,"bad-metadata",["short_description=short"])
    check("actual generator rejects too-short description",result is None and not (bad/"agents").exists())
    prompt=to_prompt([root/"valid",root/"compatibility"])
    check("actual skills-ref progressive discovery XML",prompt.count("<skill>")==2 and "<name>\nvalid\n</name>" in prompt)
    # Actual packager is only used on verified snapshot.
    d=root/"pack-probe";d.mkdir();(d/"SKILL.md").write_text("---\nname: pack-probe\ndescription: Package probe\n---\n# Body\n",encoding="utf-8")
    (d/"manifest.json").write_text(json.dumps({"assets":[]}),encoding="utf-8")
    (d/"extra.txt").write_text("extra",encoding="utf-8")
    reject("unlisted file denied before packaging",lambda:export_candidate(d,root/"bad-out"),"Unexpected")
    (d/"extra.txt").unlink()
    external=root/"external.txt";external.write_text("synthetic original",encoding="utf-8");os.link(external,d/"extra.txt")
    reject("hard-linked member denied before ZIP",lambda:export_candidate(d,root/"link-out"),"hard-linked")
    (d/"extra.txt").unlink();check("external linked fixture preserved",external.read_text(encoding="utf-8")=="synthetic original")
    with contextlib.redirect_stdout(io.StringIO()): result=export_candidate(d,root/"ok-out")
    check("actual Anthropic package has exact member bytes",result["members"]==2)
    reject("existing archive output not overwritten",lambda:export_candidate(d,root/"ok-out"),"already exists")

plan={"configs":["candidate","baseline"],"eval_ids":[1],"repeats":2,"kind":"software-fixture","model":"TEST-FIXTURE-NOT-A-MODEL","conditions_hash":"1"*64,"skill_hashes":{"candidate":"2"*64,"baseline":"3"*64}}
runs=[]
for c in plan["configs"]:
    for n in range(1,3):
        ok=(c=="candidate" or n==1)
        runs.append({"configuration":c,"eval_id":1,"run_number":n,"kind":plan["kind"],"model":plan["model"],"conditions_hash":plan["conditions_hash"],"skill_hash":plan["skill_hashes"][c],"session_id":c+str(n),"raw_evidence_hash":"4"*64,"input_hash":"5"*64,"expectations":[{"text":"synthetic arithmetic assertion","passed":ok,"evidence":"fixture input explicitly generated for test"}],"passed":int(ok),"failed":int(not ok),"total":1,"time_seconds":n,"tokens":100*n})
s=strict_aggregate(plan,runs)
check("upstream aggregator actual mean, delta and sample variance",s["statistics"]["candidate"]["pass_rate"]["mean"]==1 and s["statistics"]["baseline"]["pass_rate"]["mean"]==0.5 and s["statistics"]["baseline"]["pass_rate"]["stddev"]==0.7071 and s["statistics"]["delta"]["pass_rate"]=="+0.50")
reject("missing run no fabricated zero",lambda:strict_aggregate(plan,runs[:-1]),"Incomplete")
for field,value,needle,label in [
    ("tokens",None,"metrics","missing tokens cannot fall back to characters"),
    ("time_seconds",float("nan"),"metrics","nonfinite duration denied"),
    ("session_id",runs[1]["session_id"],"session","duplicate session denied"),
    ("skill_hash","9"*64,"conditions","candidate mismatch denied"),
    ("input_hash","9"*64,"Input","unequal task input denied"),
    ("kind","observed-model-runs","conditions","fixture cannot masquerade as model run"),
    ("passed",0,"grade","inconsistent grading denied"),
]:
    r=deepcopy(runs);r[0][field]=value
    reject(label,lambda r=r:strict_aggregate(plan,r),needle)
r=deepcopy(runs);r[1]["expectations"][0]["text"]="changed rubric"
reject("rubric drift denied",lambda:strict_aggregate(plan,r),"criteria")
check("actual App Builder passes standard reference validator",not validate_pack(SKILL))
actual={"reference_errors":validate_pack(SKILL),"openai_quick":list(openai_quick.validate_skill(SKILL)),"anthropic_quick":list(anthropic_quick.validate_skill(SKILL))}
props=read_properties(SKILL)
check("actual 0.7.0 metadata parsed",props.name=="app-builder" and props.metadata["version"]=="0.7.0")
report={"passed":passed,"validator_comparison":comparisons,"actual_app_builder":actual,"aggregate_fixture":s,"note":"All aggregate inputs synthetic; not independent model performance. Original tools invoked directly."}
(HERE/"evidence"/"tooling-tests.json").write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
print("TOTAL "+str(len(passed)))
