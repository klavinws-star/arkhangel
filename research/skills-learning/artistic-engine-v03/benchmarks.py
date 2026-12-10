import sys, pathlib, runpy, time, json, hashlib, os
R=pathlib.Path(__file__).resolve().parent
S=R/'upstream-water'
sys.path[:0]=[str(R/'python-libs'),str(S/'scripts')]
import numpy as np, scipy, PIL
for m in (np, scipy, PIL):
    assert (R/'python-libs') in pathlib.Path(m.__file__).resolve().parents
print('DEPENDENCIES', np.__version__, scipy.__version__, PIL.__version__, flush=True)
pins={'scripts/aquarelle.py':'0fb78d904c4c01f0ad38ac9c2388f05b837771a7','scripts/atelier.py':'94554fcf88682436544a13c8f0afbabc972ac159','scripts/stage.py':'cf2aa0a0097701994b69b12f47fd4115fb159f90','scripts/tape.py':'ef14f50b0e9511f01ee0b855d16d18db8bf03de3','studies/poppies_in_watercolour.py':'04ea295d7f52fa5d75149bccfa2dad59df4dd104'}
for n,h in pins.items():
    b=(S/n).read_bytes()
    assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==h,n
from PIL import Image
mode=sys.argv[1]
t=time.perf_counter()
if mode=='sample':
    out=R/'upstream-poppies.png'
    assert not out.exists()
    sys.argv=[str(S/'studies'/'poppies_in_watercolour.py'),'--out',str(out),'--height','400']
    runpy.run_path(sys.argv[0],run_name='__main__')
    r={'mode':mode,'seconds':time.perf_counter()-t,'size':Image.open(out).size,'sha256':hashlib.sha256(out.read_bytes()).hexdigest()}
    (R/'sample-result.json').write_text(json.dumps(r,indent=2))
    print(r,flush=True)
elif mode=='thumbs':
    from stage import Scene,Camera,plane,box,figure
    from PIL import ImageDraw
    opts=[{'id':'A','cam':(-.9,1.35,-3.6),'look':(0,0.94,1.0),'facing':155,'key':(-.7,.7,-.3)}, {'id':'B','cam':(.7,1.25,-3.5),'look':(.0,.93,1.0),'facing':205,'key':(-.65,.7,-.35)}, {'id':'C','cam':(-.65,1.15,-3.1),'look':(.25,.97,1.0),'facing':125,'key':(-.45,.8,-.4)}]
    def make(o):
        sc=Scene(Camera(o['cam'],o['look'],fov=35),key=o['key'],shadow=.4,soft=12,backdrop=(.66,.71,.70))
        sc.add('floor',plane((0,0,0),(0,1,0)),'#9b8a78',grain=(1,0,0))
        sc.add('wall',box((0,1.5,3.8),(4,1.5,.1)),'#b3b0a1')
        sc.add('bench',box((0,.48,1.05),(.48,.055,.32)),'#776955',grain=(1,0,0))
        for x in (-.34,.34):sc.add('bench-leg'+str(x),box((x,.23,1.05),(.045,.23,.22)),'#776955')
        figure(sc,'reader',at=(0,0,1.0),facing=o['facing'],height=1.68,pose='read',seat=.51,top='#6e8b99',bottom='#665c4d',hair='#493c35',hair_style='long',cloth=.75,face=True)
        return sc
    sheet=Image.new('RGB',(3*150,210),'white')
    d=ImageDraw.Draw(sheet)
    for i,o in enumerate(opts):
        B=make(o).render((120,152),res=152)
        img=Image.fromarray(np.uint8(np.clip(B.study,0,1)*255),'RGB')
        img.save(R/('thumb-'+o['id']+'.png'))
        sheet.paste(img.resize((150,190)),(i*150,0));d.text((i*150+6,195),o['id'],fill='black')
        print('THUMB',o['id'],flush=True)
    sheet.save(R/'figure-thumbnails.png')
    (R/'figure-options.json').write_text(json.dumps(opts,indent=2))
    print('THUMB SECONDS',time.perf_counter()-t,flush=True)
else: raise ValueError(mode)
