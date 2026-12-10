import pathlib,zipfile,json,hashlib
root=pathlib.Path(__file__).parent
jar=root.parent.parent/'toolchain/21.1.266/neoforge-21.1.266-userdev.jar'
expected=(root.parent/'008/maven-metadata/neoforge-21.1.266-userdev.jar.sha256').read_text().strip().split()[0].lower()
assert hashlib.sha256(jar.read_bytes()).hexdigest()==expected
with zipfile.ZipFile(jar) as z:
    names=z.namelist()
    assert 'config.json' in names
    cfg=json.loads(z.read('config.json'))
    rows=[]
    for coord in sorted(set(cfg.get('libraries',[])+cfg.get('testLibraries',[])+[cfg['mcp'],cfg['sources'],cfg['universal']])):
        c,_,ext=coord.partition('@');g,a,v,*classifier=c.split(':');ext=ext or 'jar'
        name=a+'-'+v+('-'+classifier[0] if classifier else '')+'.'+ext
        game=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\libraries')/g.replace('.','/')/a/v/name
        cache=pathlib.Path(r'D:\MinecraftColony_1211\AI_Companion\gradle-cache\caches\modules-2\files-2.1')/g/a/v
        found=([str(game)] if game.is_file() else [])+[str(x) for x in cache.glob('*/'+name)]
        rows.append({'coordinate':coord,'localPaths':found})
    assert cfg['mcp']=='net.neoforged:neoform:1.21.1-20240808.144430@zip'
    assert cfg['universal']=='net.neoforged:neoforge:21.1.266:universal'
out={'assertions':4,'userdevSHA256':expected,'archiveEntries':len(names),'neoform':cfg['mcp'],'rows':rows,'declaredCoordinates':len(rows),'presentInScannedLocations':sum(bool(x['localPaths']) for x in rows),'scope':'direct userdev coordinates and two local caches only; not full Gradle graph, versions or integrity of other artifacts; no downloads'}
(root/'environment-results.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k!='rows'}))
