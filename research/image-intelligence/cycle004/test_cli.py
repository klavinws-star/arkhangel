"""Run three end-to-end CLI checks in an owned temporary directory."""
import subprocess, sys, pathlib, tempfile, json, hashlib
from PIL import Image, ImageDraw

with tempfile.TemporaryDirectory() as t:
    t=pathlib.Path(t)
    a=Image.new('RGB',(16,16)); b=Image.new('RGB',(16,16),(255,255,255)); m=Image.new('L',(16,16))
    ImageDraw.Draw(m).ellipse((2,2,13,13),fill=255)
    for n,i in [('a',a),('b',b),('m',m)]: i.save(t/f'{n}.png')
    args=[sys.executable,str(pathlib.Path(__file__).with_name('mask_gate.py')),*[str(t/f'{n}.png') for n in ('a','b','m')],'--composite',str(t/'out.png'),'--feather','1']
    r=subprocess.run(args,capture_output=True,text=True)
    assert r.returncode==0 and json.loads(r.stdout)['outside_exact']
    h=hashlib.sha256((t/'out.png').read_bytes()).hexdigest()
    r=subprocess.run(args,capture_output=True,text=True)
    assert r.returncode!=0 and hashlib.sha256((t/'out.png').read_bytes()).hexdigest()==h
    m=Image.new('L',(16,16)); m.putpixel((8,8),255); m.save(t/'m.png')
    args[-3]=str(t/'thin.png'); args[-1]='2'
    r=subprocess.run(args,capture_output=True,text=True)
    assert r.returncode!=0 and not (t/'thin.png').exists()
    print('PASS 3/3: PNG readback exact; overwrite refused, hash unchanged; erased thin mask refused before output creation')
