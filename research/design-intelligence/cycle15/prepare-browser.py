from pathlib import Path
r=Path(__file__).parent
s=(r.parent/'cycle14/browser.mjs').read_text(encoding='utf8')
s=s.replace("'./scene/board-data.mjs'","'./board/board-data.mjs'").replace("cycle14/scene/board.html","cycle15/board/board.html")
s=s.replace("const b=fs.readFileSync(path.join(root,'scene/images',v.file))","const b=fs.readFileSync(path.join(root.parent,v.url.slice(1)))").replace("path.join(root,'scene/materials',m.file)","path.join(root.parent,'cycle14/scene/materials',m.file)")
s=s.replace("const historic=await exerciseVisibility(p);","const control=await c.newPage();await control.setViewportSize({width:1280,height:900});const historic=await exerciseVisibility(control);await control.close();")
s=s.replace("await l('#frame').selectOption('1');","await l('#frame').selectOption('model-denoise-03');check('model frame actual decoded', (await image()).src.endsWith('hall-model01-denoised-03.png'));await l('#frame').selectOption('1');")
s=s.replace("check('no page errors',!errors.length,errors);","""await l('#frame').selectOption('model-denoise-03');const dl2=p.waitForEvent('download');await l('#export button').click();const d2=await dl2,data2=JSON.parse(fs.readFileSync(await d2.path(),'utf8'));check('model provenance exported',data2.model?.name==='painted_wooden_chair_01'&&data2.frame.sha256===frames['model-denoise-03'].sha256&&data2.model.files.length===5);fs.writeFileSync(path.join(root,'evidence','dossier-model-'+run+'.json'),JSON.stringify(data2,null,2));check('no page errors',!errors.length,errors);""")
(r/'browser.mjs').write_bytes(s.encode())
