import json, hashlib, wave, tempfile, os

from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
shots=root/'screens';shots.mkdir(exist_ok=True)
checks=[]; errors=[]; requests=[]; screens=[]
def check(name,condition):
    assert condition,name
    checks.append(name); print('PASS',name,flush=True)
def screenshot(page,name):
    p=shots/(name+'.png');page.screenshot(path=str(p),full_page=True,animations='disabled');screens.append({'file':str(p.relative_to(root)),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'viewport':page.viewport_size})
def geometry(page):
    return page.evaluate('''()=>Object.fromEntries(['.signal','.transport','.edit','.range-panel','.export-panel','canvas'].map(s=>{let r=document.querySelector(s).getBoundingClientRect();return [s,[r.x,r.y,r.width,r.height]]}))''')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXE','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--mute-audio'])
    ctx=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
    page=ctx.new_page();page.on('pageerror',lambda e: errors.append(str(e)));page.on('request',lambda r:requests.append(r.url));page.set_content((root/'silt.html').read_text(encoding='utf-8'));page.wait_for_function("document.querySelector('#peak').textContent.includes('dBFS') && document.querySelector('#peak').textContent!=='— dBFS'");page.wait_for_timeout(200)
    check('actual 24-second stereo sample',page.locator('#duration').inner_text()=='00:24.000' and 'STEREO' in page.locator('#format').inner_text())
    check('default range 13.6 seconds',page.locator('#length').inner_text()=='13.600 s')
    a=geometry(page);screenshot(page,'silt-desktop')
    # Alternate layout same input and app code.
    page.evaluate('setLayout(true)');page.wait_for_timeout(200);b=geometry(page);screenshot(page,'silt-parameter-first')
    check('same fixture different working surface order',a['.signal'][1]<a['.edit'][1] and b['.signal'][1]>b['.edit'][1] and page.locator('#length').inner_text()=='13.600 s')
    check('alternative DOM order follows visual order',page.evaluate("document.querySelector('.workspace').firstElementChild.className==='edit'"));check('waveform-first waveform at least 1.8 times taller',a['canvas'][3]>=1.8*b['canvas'][3])
    page.evaluate('setLayout(false)');page.wait_for_timeout(200)
    box=page.locator('#wave').bounding_box();page.mouse.move(box['x']+box['width']*.25,box['y']+100);page.mouse.down();page.mouse.move(box['x']+box['width']*.5,box['y']+100,steps=6);page.mouse.up()
    check('drag selects roughly 6 to 12 seconds',abs(float(page.locator('#start').input_value())-6)<.04 and abs(float(page.locator('#end').input_value())-12)<.04)
    page.locator('#undo').click();check('undo restores original range',page.locator('#start').input_value()=='4.200' and page.locator('#end').input_value()=='17.800')
    page.locator('#start').fill('5.000');page.locator('#start').press('Tab');page.locator('#end').fill('9.000');page.locator('#end').press('Tab');check('numeric range exact',page.locator('#length').inner_text()=='4.000 s')
    page.locator('#zoomin').click();check('zoom changes viewport but preserves bounds',page.locator('#zoom-label').inner_text()=='2×' and page.locator('#length').inner_text()=='4.000 s');page.locator('#fit').click()
    page.locator('#start').fill('10');page.locator('#start').press('Tab');check('invalid range cannot export or play',page.locator('#export').is_disabled() and page.locator('#play').is_disabled())
    page.locator('#start').fill('5');page.locator('#start').press('Tab');check('recover from invalid range',page.locator('#export').is_enabled())
    paint_before=page.evaluate('drawBuilds');peaks_before=page.evaluate('peakBuilds');page.locator('#play').click();page.wait_for_function("document.querySelector('#play span').textContent==='Стоп'");page.wait_for_timeout(250);check('real audio playback advances clock',page.locator('#clock').inner_text()!='00:05.000');check('playhead reuses cached waveform and pixel peaks',page.evaluate('drawBuilds')==paint_before and page.evaluate('peakBuilds')==peaks_before);page.locator('#stop').click();check('stop restores stopped state',page.locator('#stop').is_disabled())
    # Compare exact generated data before/after export and validate WAV binary.
    page.evaluate('window.__originalCopy=channels.map(x=>new Float32Array(x))')
    with tempfile.TemporaryDirectory() as td:
        f=Path(td)/'out.wav'
        with page.expect_download() as dl:page.locator('#export').click()
        dl.value.save_as(f)
        with wave.open(str(f),'rb') as w:
            check('export exact PCM16 stereo sample count',w.getnchannels()==2 and w.getsampwidth()==2 and w.getframerate()==24000 and w.getnframes()==96000)
            pcm=w.readframes(w.getnframes());check('fade reaches zero at both endpoints',pcm[:4]==bytes(4) and pcm[-4:]==bytes(4));check('export nonzero audio',any(pcm))
        check('original sample exact equality on both channels',page.evaluate('channels.every((x,k)=>x.every((v,i)=>Object.is(v,window.__originalCopy[k][i])))'))
        # Import exported audio, browser may resample to context rate.
        page.locator('#file').set_input_files(str(f));page.wait_for_function("document.querySelector('#title').textContent==='out.wav'");check('import local WAV exact duration',page.locator('#duration').inner_text()=='00:04.000' and page.locator('#length').inner_text()=='4.000 s')
        bad=Path(td)/'bad.wav';bad.write_bytes(b'not audio');page.locator('#file').set_input_files(str(bad));page.wait_for_function("document.querySelector('#message').textContent.startsWith('Файл не открыт')");check('invalid import preserves last usable recording',page.locator('#title').inner_text()=='out.wav' and page.locator('#export').is_enabled())
    page.locator('#demo').click();page.wait_for_timeout(100)
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(150);screenshot(page,'silt-mobile');check('mobile no document overflow',page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'))
    page.set_viewport_size({'width':320,'height':720});page.wait_for_timeout(150);check('320px no document overflow',page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));screenshot(page,'silt-narrow')
    page.set_viewport_size({'width':720,'height':500});page.wait_for_timeout(100);check('720px equivalent 200% layout fits',page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'))
    check('no page errors',not errors);check('no external network requests',all(u.startswith('blob:') or u.startswith('data:') or u=='about:blank' for u in requests))
    report={'checks':checks,'screens':screens,'browser':browser.version,'geometry':{'waveform-first':a,'parameter-first':b},'fixture':'synthetic nonmusical PCM; author-owned deterministic algorithm','errors':errors,'externalRequests':[],'note':'Container Chromium via set_content (URL navigation blocked by policy); alternate layout function updates CSS and DOM order. Actual WebAudio lifecycle verified with muted headless output; no audio listening, independent aesthetic or usability score; no full WCAG certification.'}
    (root/'test-receipt.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n');ctx.close();browser.close()
