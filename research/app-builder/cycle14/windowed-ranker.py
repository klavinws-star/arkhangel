"""Windowed E5 ranker for an explicitly approved local corpus; exact content-bound cache.
Run Python -I -B; trusted dependency and cache directories, no downloads.
"""
import ctypes, hashlib, json, os, sys, time, tempfile
from pathlib import Path
assert __debug__ and len(sys.argv)==3
stage,cache=map(Path,sys.argv[1:]);assert stage.is_absolute() and stage.is_dir() and cache.is_absolute() and cache.is_dir()
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()
model=stage/"model/model.onnx";tokenizer=stage/"model/tokenizer.json"
pins=[(model,118308185,"f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193"),(tokenizer,17082730,"0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39")]
for p,size,digest in pins:
    assert p.is_file() and not p.is_symlink() and p.stat().st_size==size
    b=p.read_bytes();assert sha(b)==digest;del b
def mem():
    class M(ctypes.Structure):
        _fields_=[("length",ctypes.c_ulong),("load",ctypes.c_ulong)]+[(s,ctypes.c_ulonglong) for s in ["total","avail","totalpage","availpage","totalvirtual","availvirtual","ext"]]
    m=M();m.length=ctypes.sizeof(M);assert os.name=="nt" and ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
    return m.avail//1048576
start=time.perf_counter();initial=mem();assert initial>=3072,"free memory gate"
raw=sys.stdin.buffer.read(4*1024*1024+1);assert len(raw)<=4*1024*1024
data=json.loads(raw);assert data["version"]==1 and isinstance(data["documents"],dict) and len(data["documents"])==1
repo,docs=next(iter(data["documents"].items()));queries=data["queries"]
assert isinstance(repo,str) and 0<len(repo)<=100 and 1<=len(docs)<=700
assert [d["id"] for d in docs]==list(range(len(docs))) and all(isinstance(d["text"],str) and 0<len(d["text"])<=64000 for d in docs)
assert 1<=len(queries)<=12 and len({q["id"] for q in queries})==len(queries)
for q in queries:assert isinstance(q["id"],str) and 0<len(q["id"])<=100 and q["repo"]==repo and isinstance(q["text"],str) and 0<len(q["text"])<=512
sys.path.insert(0,str(stage/"deps"))
os.environ.update({"HF_HUB_OFFLINE":"1","TRANSFORMERS_OFFLINE":"1","TOKENIZERS_PARALLELISM":"false","OMP_NUM_THREADS":"2"})
import numpy as np
import onnxruntime as ort
import tokenizers
from tokenizers import Tokenizer
assert (np.__version__,ort.__version__,tokenizers.__version__)==("1.26.4","1.20.1","0.21.4")
tok=Tokenizer.from_file(str(tokenizer));tok.no_truncation();tok.no_padding()
assert tok.token_to_id("<s>")==0 and tok.token_to_id("<pad>")==1 and tok.token_to_id("</s>")==2
prefix=tok.encode("passage:",add_special_tokens=False).ids
# Separate passage prefix on every window; XLM-R single-sequence postprocessing checked.
assert tok.encode("passage: example").ids==[0]+tok.encode("passage: example",add_special_tokens=False).ids+[2]
limit=192-len(prefix)-2;overlap=32;assert limit>overlap
windows=[];owners=[];long=0;original=0;covered=0
for d in docs:
    full=tok.encode("passage: "+d["text"],add_special_tokens=False).ids;assert full[:len(prefix)]==prefix;ids=full[len(prefix):];assert len(ids)<=16384
    original+=len(ids);long+=len(ids)>limit;first=0
    while True:
        end=min(first+limit,len(ids));windows.append([0]+prefix+ids[first:end]+[2]);owners.append(d["id"])
        covered+=end-first if first==0 else end-first-overlap
        if end==len(ids):break
        first=end-overlap
        assert len(windows)<=3500,"window cap"
assert original==covered and len(windows)<=3500 and len(owners)==len(windows)
config={"algorithm":"E5-passage-window-max-v1","model":pins[0][2],"tokenizer":pins[1][2],"runtime":ort.__version__,"numpy":np.__version__,"tokenizers":tokenizers.__version__,"length":192,"overlap":overlap,"prefix":prefix,"code":sha(Path(__file__).read_bytes())}
key=sha(canon({"config":config,"documents":docs}));f=cache/(key+".npz");mf=cache/(key+".json")
opt=ort.SessionOptions();opt.intra_op_num_threads=2;opt.inter_op_num_threads=1;opt.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL;opt.graph_optimization_level=ort.GraphOptimizationLevel.ORT_ENABLE_ALL
session=ort.InferenceSession(str(model),sess_options=opt,providers=["CPUExecutionProvider"])
names={i.name:i.type for i in session.get_inputs()}
assert {"input_ids","attention_mask"}<=names.keys() and set(names)<= {"input_ids","attention_mask","token_type_ids"} and all(t=="tensor(int64)" for t in names.values())
assert "last_hidden_state" in [o.name for o in session.get_outputs()]
minmem=initial;calls=0
def encode(sequences):
    global minmem,calls
    vectors=[]
    for i in range(0,len(sequences),8):
        minmem=min(minmem,mem());assert minmem>=2048,"memory gate during inference"
        batch=sequences[i:i+8];n=max(map(len,batch));assert 1<=n<=192
        ids=np.full((len(batch),n),1,dtype=np.int64);mask=np.zeros_like(ids)
        for row,x in enumerate(batch):ids[row,:len(x)]=x;mask[row,:len(x)]=1
        feed={"input_ids":ids,"attention_mask":mask}
        if "token_type_ids" in names:feed["token_type_ids"]=np.zeros_like(ids)
        h=session.run(["last_hidden_state"],feed)[0];assert h.shape==(len(batch),n,384)
        v=(h*mask[:,:,None]).sum(axis=1)/np.maximum(mask.sum(axis=1)[:,None],1)
        v=v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-12);assert np.isfinite(v).all()
        vectors.append(v.astype(np.float32));calls+=len(batch)
    return np.concatenate(vectors,axis=0)
cached=False
if f.exists() or mf.exists():
    assert f.is_file() and mf.is_file() and not f.is_symlink() and not mf.is_symlink() and f.stat().st_size<=20*1024*1024 and mf.stat().st_size<=4096,"incomplete/invalid cache"
    receipt=json.loads(mf.read_bytes());assert receipt=={"key":key,"sha256":sha(f.read_bytes()),"size":f.stat().st_size,"windows":len(windows)},"cache digest mismatch"
    with np.load(f,allow_pickle=False) as z:
        assert set(z.files)=={"vectors","owners"};v=z["vectors"];o=z["owners"]
    assert v.dtype==np.float32 and v.shape==(len(windows),384) and np.isfinite(v).all() and np.allclose(np.linalg.norm(v,axis=1),1,atol=1e-4)
    assert o.dtype==np.int32 and o.tolist()==owners
    cached=True
else:
    v=encode(windows);o=np.array(owners,dtype=np.int32)
    # Exclusive publication in a single-owner trusted cache. Incomplete pair fails closed.
    with f.open("xb") as out:
        np.savez(out,vectors=v,owners=o);out.flush();os.fsync(out.fileno())
    receipt={"key":key,"sha256":sha(f.read_bytes()),"size":f.stat().st_size,"windows":len(windows)}
    with mf.open("xb") as out:
        out.write(canon(receipt));out.flush();os.fsync(out.fileno())
doc_calls=calls
qids=[tok.encode("query: "+q["text"]).ids for q in queries];assert all(1<=len(q)<=192 for q in qids),"query exceeds model window"
qv=encode(qids);scores=qv@v.T;ranks={}
for i,q in enumerate(queries):
    best=np.full(len(docs),-np.inf,dtype=np.float32);np.maximum.at(best,o,scores[i]);assert np.isfinite(best).all()
    order=np.argsort(-best,kind="stable").tolist()
    ranks[q["id"]]={"repo":repo,"querySha256":sha(q["text"].encode()),"order":order}
print(json.dumps({"inputSha256":sha(raw),"config":config,"cacheKey":key,"cacheHit":cached,"cacheSha256":receipt["sha256"],"documents":len(docs),"windows":len(windows),"longDocuments":long,"originalTokens":original,"coveredTokens":covered,"documentInference":doc_calls,"queryInference":calls-doc_calls,"initialFreeMiB":initial,"minimumObservedFreeMiB":minmem,"elapsedSeconds":round(time.perf_counter()-start,3),"ranks":ranks},separators=(",",":")))
