import pathlib,struct,zlib,json
root=pathlib.Path(__file__).parent
d=root/'visual-fixture';d.mkdir(exist_ok=True)
def chunk(k,b):return struct.pack('>I',len(b))+k+b+struct.pack('>I',zlib.crc32(k+b)&0xffffffff)
def png(w,h):
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+b'\xff\0\xff\xff'*w)*h))+chunk(b'IEND',b'')
for name,metadata in [('good',{'frames':[0,1]}),('bad-index',{'frames':[0,2]}),('bad-grid',{'width':3,'height':2}),('bad-time',{'frametime':0})]:
    (d/(name+'.png')).write_bytes(png(2,4));(d/(name+'.png.mcmeta')).write_text(json.dumps({'animation':metadata}),encoding='utf8')
(root/'animation-fixture-input.tsv').write_text('\n'.join(str(d)+'\t'+n+'.png.mcmeta' for n in ('good','bad-index','bad-grid','bad-time')),encoding='utf8')
