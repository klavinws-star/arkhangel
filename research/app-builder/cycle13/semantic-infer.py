"""Offline data-only E5 inference. No transformers or remote-code loading."""
import hashlib, json, os, sys, time, ctypes
from pathlib import Path
here=Path(__file__).resolve().parent
stage=Path(sys.argv[1]);work=Path(sys.argv[2])
assert stage.is_absolute() and stage.name=="cycle13-embedding" and work.is_absolute()
def sha(b):return hashlib.sha256(b).hexdigest()
pins=json.loads((here/"evidence/model-pins.json").read_bytes())
for p in pins["files"]:
    b=(stage/"model"/p["local"]).read_bytes()
    assert len(b)==p["size"] and sha(b)==p["sha256"]
    del b
# Python -I -B; explicitly approved target directory, no .pth processing.
sys.path.insert(0,str(stage/"deps"))
os.environ["HF_HUB_OFFLINE"]="1";os.environ["TRANSFORMERS_OFFLINE"]="1";os.environ["TOKENIZERS_PARALLELISM"]="false";os.environ["OMP_NUM_THREADS"]="2"
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer
def mem():
    class M(ctypes.Structure):
        _fields_=[("length",ctypes.c_ulong),("load",ctypes.c_ulong)]+[(s,ctypes.c_ulonglong) for s in ["total","avail","totalpage","availpage","totalvirtual","availvirtual","ext"]]
    m=M();m.length=ctypes.sizeof(M)
    assert ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
    return m.avail//1048576
start=time.perf_counter();initial=mem();assert initial>=3072,"free memory gate"
opt=ort.SessionOptions();opt.intra_op_num_threads=2;opt.inter_op_num_threads=1;opt.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL;opt.graph_optimization_level=ort.GraphOptimizationLevel.ORT_ENABLE_ALL
session=ort.InferenceSession(str(stage/"model/model.onnx"),sess_options=opt,providers=["CPUExecutionProvider"])
names={i.name:i.type for i in session.get_inputs()};outputs=[o.name for o in session.get_outputs()]
assert {"input_ids","attention_mask"}<=names.keys() and set(names)<= {"input_ids","attention_mask","token_type_ids"} and all(t=="tensor(int64)" for t in names.values()),names
assert "last_hidden_state" in outputs,outputs
tok=Tokenizer.from_file(str(stage/"model/tokenizer.json"));tok.enable_truncation(max_length=192);tok.enable_padding(pad_id=1,pad_token="<pad>")
b=(work/"semantic-input.json").read_bytes();data=json.loads(b);assert len(data["queries"])==6 and sum(map(len,data["documents"].values()))<=700
minmem=initial;truncated=0;processed=0
def encode(texts):
    global minmem,truncated,processed
    vectors=[]
    for i in range(0,len(texts),8):
        minmem=min(minmem,mem());assert minmem>=2048,"memory gate during inference"
        enc=tok.encode_batch(texts[i:i+8]);ids=np.array([e.ids for e in enc],dtype=np.int64);mask=np.array([e.attention_mask for e in enc],dtype=np.int64)
        truncated+=sum(bool(e.overflowing) for e in enc);processed+=len(enc)
        feed={"input_ids":ids,"attention_mask":mask}
        if "token_type_ids" in names:feed["token_type_ids"]=np.array([e.type_ids for e in enc],dtype=np.int64)
        h=session.run(["last_hidden_state"],feed)[0];assert h.shape==(len(enc),ids.shape[1],384)
        v=(h*mask[:,:,None]).sum(axis=1)/np.maximum(mask.sum(axis=1)[:,None],1)
        v=v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-12);assert np.isfinite(v).all()
        vectors.append(v.astype(np.float32))
    return np.concatenate(vectors,axis=0)
ranks={};stats={}
for repo,docs in data["documents"].items():
    assert [d["id"] for d in docs]==list(range(len(docs)))
    s=time.perf_counter()
    d=encode(["passage: "+x["text"] for x in docs])
    queries=[q for q in data["queries"] if q["repo"]==repo];q=encode(["query: "+x["text"] for x in queries]);scores=q@d.T
    for i,query in enumerate(queries):
        order=np.argsort(-scores[i],kind="stable").tolist()
        assert len(set(order))==len(docs)
        ranks[query["id"]]={"repo":repo,"order":order,"topScores":[float(scores[i,k]) for k in order[:10]]}
    stats[repo]={"documents":len(docs),"queries":len(queries),"seconds":round(time.perf_counter()-s,3)}
    print("INFERENCE",repo,stats[repo],flush=True)
report={"inputSha256":sha(b),"modelSha256":pins["files"][0]["sha256"],"tokenizerSha256":pins["files"][1]["sha256"],"onnxruntime":ort.__version__,"numpy":np.__version__,"provider":session.get_providers(),"inputs":names,"embeddingSize":384,"maxModelTokens":192,"batchSize":8,"threads":2,"processed":processed,"truncatedTexts":truncated,"initialFreeMiB":initial,"minimumObservedFreeMiB":minmem,"elapsedSeconds":round(time.perf_counter()-start,3),"corpora":stats,"ranks":ranks}
(work/"semantic-ranks.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
(here/"evidence/semantic-inference.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
print(json.dumps({k:v for k,v in report.items() if k!="ranks"}),flush=True)
