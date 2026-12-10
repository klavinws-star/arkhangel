"""Reproducible deterministic fixtures. No generation or model inference."""
from pathlib import Path
import json, hashlib, zipfile, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from mask_gate import compare_mask, composite, feather_inside


def boundary_jump(before, after, mask):
    d=np.asarray(after,dtype=np.int16)-np.asarray(before,dtype=np.int16)
    m=np.asarray(mask)>0
    values=[]
    for axis in (0,1):
        a=np.diff(d,axis=axis)
        cross=np.diff(m.astype(np.int8),axis=axis)!=0
        values.extend(np.abs(a[cross]).ravel().tolist())
    return {'samples':len(values),'mean':float(np.mean(values)), 'max':int(max(values))}


def synthetic():
    w,h=640,400
    y,x=np.mgrid[:h,:w]; light=0.90+0.12*(1-x/w)+0.04*(1-y/h)
    bg=(np.array([198,205,202])[None,None,:]*light[...,None]).clip(0,255)
    src=Image.fromarray(bg.astype(np.uint8)); d=ImageDraw.Draw(src)
    d.rectangle((0,293,639,399),fill=(160,144,122)); d.ellipse((111,286,375,338),fill=(125,112,97))
    d.ellipse((143,90,339,286),fill=(126,56,46)); d.ellipse((167,110,282,230),fill=(155,74,57))
    d.rounded_rectangle((430,136,536,291),radius=15,fill=(38,84,108)); d.rectangle((452,166,514,182),fill=(228,223,203))
    # Deliberately changed global background and desired local object color.
    raw=Image.fromarray(np.minimum(np.asarray(src,dtype=np.int16)+[22,6,12],255).astype(np.uint8))
    ImageDraw.Draw(raw).ellipse((143,90,339,286),fill=(91,120,67))
    ImageDraw.Draw(raw).ellipse((167,110,282,230),fill=(130,149,82))
    mask=Image.new('L',src.size); ImageDraw.Draw(mask).ellipse((178,125,302,249),fill=255)
    return src,raw,mask


def run(root, archive):
    root.mkdir(exist_ok=True,parents=True)
    before,candidate,mask=synthetic()
    with zipfile.ZipFile(archive) as z:
        import io
        a=Image.open(io.BytesIO(z.read('evidence/A1.png'))).copy(); e=Image.open(io.BytesIO(z.read('evidence/E1.png'))).copy()
    river_mask=Image.new('L',a.size); ImageDraw.Draw(river_mask).ellipse((190,555,509,874),fill=255)
    object_mask=Image.new('L',before.size); ImageDraw.Draw(object_mask).ellipse((143,90,339,286),fill=255)
    results={}
    for name,src,raw,m in [('fixture',before,candidate,mask),('object-aligned',before,candidate,object_mask),('river-negative',a,e,river_mask)]:
        for variant,img in [('source',src),('candidate',raw),('mask',m),('hard',composite(src,raw,m)),('feather',composite(src,raw,feather_inside(m,12)))]:
            out=root/f'{name}-{variant}.png'; img.save(out)
            if variant not in ('source','mask'):
                with Image.open(out) as saved:
                    results[f'{name}-{variant}']={'gate':compare_mask(src,saved,m),'boundary_jump':boundary_jump(src,saved,m),'sha256':hashlib.sha256(out.read_bytes()).hexdigest()}
    (root/'metrics.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
    print(json.dumps(results,indent=2))
    # Full frames; river native crop shows visible patch alignment failure.
    sheet=Image.new('RGB',(1280,1320),(243,242,238)); d=ImageDraw.Draw(sheet); font=ImageFont.load_default(size=20)
    for row,name in enumerate(['fixture','object-aligned','river-negative']):
        for col,var in enumerate(['source','candidate','hard','feather']):
            im=Image.open(root/f'{name}-{var}.png'); im.thumbnail((300,240)); x0=10+320*col; y0=15+row*245
            sheet.paste(im,(x0,y0+35)); d.text((x0,y0),f'{name} / {var}',fill=(30,30,30),font=font)
    for col,var in enumerate(['source','candidate','hard','feather']):
        im=Image.open(root/f'river-negative-{var}.png').crop((150,515,550,915)); im.save(root/f'river-crop-{var}.png'); im.thumbnail((300,300)); x0=10+320*col
        sheet.paste(im,(x0,790)); d.text((x0,760),f'Crop preview / {var}',fill=(30,30,30),font=font)
    d.text((10,1130),'Deterministic composites; exact exterior pixels do not imply correct content or invisible seams.',fill=(30,30,30),font=font)
    sheet.save(root/'comparison.png')


if __name__=='__main__': run(Path(sys.argv[1]),Path(sys.argv[2]))
