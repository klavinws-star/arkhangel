import sys,pathlib,runpy,hashlib,time,json
R=pathlib.Path(__file__).resolve().parent
S=R.parent/'artistic-engine-v03'
sys.path[:0]=[str(S/'python-libs'),str(S/'upstream-water'/'scripts')]
from PIL import Image
f=R/'estuary_in_watercolour.py'
b=f.read_bytes()
assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()=='4652ceee1d38cc3a309c68a7d7c4d2ff6de45220'
out=R/'upstream-estuary.png'
assert not out.exists()
t=time.perf_counter()
sys.argv=[str(f),'--out',str(out),'--height','320']
runpy.run_path(str(f),run_name='__main__')
(R/'upstream-estuary-result.json').write_text(json.dumps(dict(status='PASS',seconds=time.perf_counter()-t,size=Image.open(out).size,sha256=hashlib.sha256(out.read_bytes()).hexdigest(),authorship='dogum/procedural-art original study, not ARKHANGEL'),indent=2))
