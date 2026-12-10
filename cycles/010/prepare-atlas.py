import pathlib,zipfile,json,hashlib
root=pathlib.Path(__file__).parent
for name in ['base','overlay']:
    src=root.parent/'008/independent-pack'/f'{name}.zip'
    d=root/'atlas-fixture'/name;d.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(src) as z:
        for n in z.namelist():
            f=d/n
            assert f.resolve().is_relative_to(d.resolve())
            f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(z.read(n))
d=root/'atlas-fixture/overlay/assets/lab'
(d/'atlases').mkdir(exist_ok=True)
(d/'atlases/blocks.json').write_text(json.dumps({'sources':[{'type':'single','resource':'lab:block/b','sprite':'lab:renamed'},{'type':'directory','source':'block','prefix':'dir/'},{'type':'filter','pattern':{'namespace':'lab','path':'dir/a'}}]}),encoding='utf8')
(d/'textures/block').mkdir(parents=True,exist_ok=True)
(d/'textures/block/b.png').write_bytes((root/'atlas-fixture/base/assets/lab/textures/block/a.png').read_bytes())
