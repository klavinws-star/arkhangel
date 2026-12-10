"""Opt-in local E5 ranking with exact model pins and no remote code.
Run with an approved Python 3.12 -I -B and explicit lab dependency directory.
The caller must approve all source documents and verify the returned input digest.
"""
import ctypes, hashlib, json, os, sys, time
from pathlib import Path
if not __debug__:
    raise RuntimeError("Run with assertions enabled")
assert len(sys.argv)==2
stage=Path(sys.argv[1])
assert stage.is_absolute() and stage.is_dir()
def sha(b):return hashlib.sha256(b).hexdigest()
model=stage/"model/model.onnx"
tokenizer=stage/"model/tokenizer.json"
pins=[(model,118308185,"f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193"),(tokenizer,17082730,"0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39")]
for p,size,digest in pins:
    assert p.is_file() and not p.is_symlink() and p.stat().st_size==size
    b=p.read_bytes();assert sha(b)==digest;del b
def mem():
    class M(ctypes.Structure):
        _fields_=[("length",ctypes.c_ulong),("load",ctypes.c_ulong)]+[(s,ctypes.c_ulonglong) for s in ["total","avail","totalpage","availpage","totalvirtual","availvirtual","ext"]]
    m=M();m.length=ctypes.sizeof(M)
    assert os.name=="nt" and ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
    return m.avail//1048576
start=time.perf_counter();initial=mem();assert initial>=3072,"free memory gate"
raw=sys.stdin.buffer.read(4*1024*1024+1);assert len(raw)<=4*1024*1024
data=json.loads(raw);assert data["version"]==1 and isinstance(data["documents"],dict) and 1<=len(data["documents"])<=4
assert 1<=sum(map(len,data["documents"].values()))<=700 and 1<=len(data["queries"])<=12
for group,docs in data["documents"].items():
    assert isinstance(group,str) and 0<len(group)<=100 and 1<=len(docs)<=700
    assert [d["id"] for d in docs]==list(range(len(docs)))
    assert all(isinstance(d["text"],str) and 0<len(d["text"])<=64000 for d in docs)
queries=data["queries"]
assert len({q["id"] for q in queries})==len(queries)
for q in queries:
    assert isinstance(q["id"],str) and 0<len(q["id"])<=100 and q["repo"] in data["documents"] and isinstance(q["text"],str) and 0<len(q["text"])<=512
assert all(any(q["repo"]==group for q in queries) for group in data["documents"])
sys.path.insert(0,str(stage/"deps"))
os.environ.update({"HF_HUB_OFFLINE":"1","TRANSFORMERS_OFFLINE":"1","TOKENIZERS_PARALLELISM":"false","OMP_NUM_THREADS":"2"})
import numpy as np
import onnxruntime as ort
import tokenizers
from tokenizers import Tokenizer
assert (np.__version__,ort.__version__,tokenizers.__version__)==("1.26.4","1.20.1","0.21.4")
opt=ort.SessionOptions();opt.intra_op_num_threads=2;opt.inter_op_num_threads=1;opt.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL;opt.graph_optimization_level=ort.GraphOptimizationLevel.ORT_ENABLE_ALL
session=ort.InferenceSession(str(model),sess_options=opt,providers=["CPUExecutionProvider"])
names={i.name:i.type for i in session.get_inputs()}
assert {"input_ids","attention_mask"}<=names.keys() and set(names)<= {"input_ids","attention_mask","token_type_ids"} and all(t=="tensor(int64)" for t in names.values())
assert "last_hidden_state" in [o.name for o in session.get_outputs()]
tok=Tokenizer.from_file(str(tokenizer));tok.enable_truncation(max_length=192);tok.enable_padding(pad_id=1,pad_token="<pad>")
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
ranks={}
for repo,docs in data["documents"].items():
    d=encode(["passage: "+x["text"] for x in docs])
    qs=[q for q in queries if q["repo"]==repo];q=encode(["query: "+x["text"] for x in qs]);scores=q@d.T
    for i,query in enumerate(qs):
        order=np.argsort(-scores[i],kind="stable").tolist()
        assert len(set(order))==len(docs)
        ranks[query["id"]]={"repo":repo,"querySha256":sha(query["text"].encode("utf-8")),"order":order}
print(json.dumps({"inputSha256":sha(raw),"modelSha256":pins[0][2],"tokenizerSha256":pins[1][2],"provider":session.get_providers(),"maxModelTokens":192,"threads":2,"processed":processed,"truncatedTexts":truncated,"initialFreeMiB":initial,"minimumObservedFreeMiB":minmem,"elapsedSeconds":round(time.perf_counter()-start,3),"ranks":ranks},separators=(",",":")))
