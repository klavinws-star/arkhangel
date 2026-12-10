from pathlib import Path
r=Path(__file__).parent
s=(r/'meridian-browser.cjs').read_text(encoding='utf-8')
a='await l(\'[data-station="D"] circle\').click();'
b='const marker=l(\'[data-station="D"] circle\');await marker.scrollIntoViewIfNeeded();const hit=await marker.boundingBox();check("pointer target belongs to station D",await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest("[data-station]")?.getAttribute("data-station")==="D",{x:hit.x+hit.width/2,y:hit.y+hit.height/2}));await p.mouse.click(hit.x+hit.width/2,hit.y+hit.height/2);'
assert s.count(a)==1;s=s.replace(a,b)
a="check('gallery route example',await p.locator('#result').textContent().then(s=>s.includes('4.1')));"
b=a+'''const touch=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),tp=await touch.newPage();await tp.goto(href);const tm=tp.locator('[data-station="D"] circle');await tm.scrollIntoViewIfNeeded();const tb=await tm.boundingBox();await tp.touchscreen.tap(tb.x+tb.width/2,tb.y+tb.height/2);check('emulated touch marker selection',await tp.locator('#station-D').getAttribute('aria-pressed')==='true');await touch.close();'''
assert s.count(a)==1;s=s.replace(a,b)
(r/'meridian-retest.cjs').write_bytes(s.encode('utf-8'))
