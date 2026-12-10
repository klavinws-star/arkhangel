import sys,pathlib,runpy,hashlib,time,json
R=pathlib.Path(__file__).resolve().parent
S=R.parent/'artistic-engine-v03'
sys.path[:0]=[str(R/'upstream'),str(R/'python-libs'),str(S/'python-libs'),str(S/'upstream-water'/'scripts')]
from PIL import Image
pins={'sketch_crow.py':'63d0fceaf6d8b1fcf4ebdb469c92df826b7f4b0f','sketch_dog.py':'1a4f2a25f107876c290e272afd6c1c2ea1fd17dc','fusain.py':'e4a19589b29a931c7f8568222267b113305745c1'}
for n,h in pins.items():
 b=(R/'upstream'/n).read_bytes()
 assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==h,n
name=sys.argv[1]
assert name in ('crow','dog')
f=R/'upstream'/('sketch_'+name+'.py')
out=R/('original-'+name+'.png')
assert not out.exists()
t=time.perf_counter()
sys.argv=[str(f),'--out',str(out),'--height','240','--study',str(R/('original-'+name+'-study.png'))]
runpy.run_path(str(f),run_name='__main__')
(R/('original-'+name+'-result.json')).write_text(json.dumps(dict(status='PASS',seconds=time.perf_counter()-t,size=Image.open(out).size,sha256=hashlib.sha256(out.read_bytes()).hexdigest(),authorship='upstream dogum/procedural-art, not ARKHANGEL'),indent=2))
