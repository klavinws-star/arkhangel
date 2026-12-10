from pathlib import Path
from playwright.sync_api import sync_playwright
import json, hashlib, sys
ROOT=Path(__file__).resolve().parent
HTML=(ROOT/'relay.html').read_text()
checks=[]; errors=[]; requests=[]; screens=[]; geometry={}
def check(name,condition):
    assert condition,name
    checks.append(name);print('PASS',name,flush=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=1, reduced_motion='no-preference')
    page=ctx.new_page();page.on('pageerror',lambda e: errors.append(str(e)));page.on('request',lambda r: requests.append(r.url));page.clock.install();page.set_content(HTML)
    def txt(id):return page.locator('#'+id).inner_text()
    def mode():return page.locator('#meter').get_attribute('data-mode')
    def click(id):page.locator('#'+id).click()
    def advance(ms):page.clock.fast_forward(ms)
    def shot(name):
        p=ROOT/'screens'/name;page.screenshot(path=str(p),full_page=True,animations='disabled');screens.append({'file':str(p.relative_to(ROOT)),'sha256':sha(p),'viewport':page.viewport_size})
    def setdose(n):page.locator('#dose').evaluate('(e,n)=>{e.value=n;e.dispatchEvent(new Event("input",{bubbles:true}))}',n)
    check('ready state and first target',mode()=='ready' and txt('time')=='00:30' and txt('target')=='60 г')
    check('four recipe steps',page.locator('#stages li').count()==4)
    check('dose is accessible and enabled',page.get_by_label('Доза кофе').is_enabled())
    setdose(10);check('lower dose arithmetic',txt('water-total')=='160 г воды' and txt('target')=='30 г')
    setdose(30);check('upper dose arithmetic',txt('water-total')=='480 г воды' and txt('target')=='90 г')
    setdose(20);check('all cumulative water targets',[x.inner_text() for x in page.locator('.stage-meta').all()]==['Цель 60 г','Цель 200 г','Цель 320 г','Цель 320 г'])
    shot('mobile-ready.png')
    click('primary');check('start switches to running and locks dose',mode()=='running' and page.locator('#dose').is_disabled())
    advance(10000);check('monotonic countdown advances 10s',txt('time')=='00:20')
    click('primary');frozen=txt('time');check('pause explicit status',mode()=='paused' and txt('mode')=='Пауза')
    advance(12000);check('paused time does not advance',txt('time')==frozen)
    shot('mobile-paused.png')
    click('primary');advance(20000);check('automatic transition changes instruction and target',txt('stage-title')=='Первое вливание' and txt('target')=='200 г')
    check('elapsed phase separately marked',page.locator('#stages li').nth(0).locator('.stage-state').inner_text()=='Время истекло')
    check('phase transition animation duration',page.locator('#live').evaluate('e=>getComputedStyle(e).animationDuration')=='0.18s')
    click('primary');check('pause in next phase',mode()=='paused')
    click('skip');check('skip while paused advances without resuming',mode()=='paused' and txt('stage-title')=='Второе вливание' and txt('target')=='320 г')
    check('skip never marked elapsed',page.locator('#stages li').nth(1).locator('.stage-state').inner_text()=='Пропущен')
    click('reset');check('reset confirmation is visible',page.locator('#confirm').is_visible());click('cancel');check('cancel retains state',mode()=='paused' and txt('stage-title')=='Второе вливание')
    click('primary');advance(105000);check('large time jump catches up through remaining stages',mode()=='done' and txt('time')=='00:00')
    check('completed summary does not claim sensed water', 'не измеряет' in txt('instruction'))
    check('skip still visible on completion',page.locator('#stages li').nth(1).locator('.stage-state').inner_text()=='Пропущен')
    check('all progress marks filled',page.locator('#ticks .past').count()==48)
    shot('mobile-done.png')
    click('primary');check('new session resets while retaining dose',mode()=='ready' and txt('dose-text')=='20 г' and txt('time')=='00:30')
    click('primary');advance(6000);click('reset');click('confirm-reset');check('confirmed reset returns to ready',mode()=='ready' and txt('time')=='00:30' and page.locator('#dose').is_enabled())
    # Match same state / input, different actual DOM order at all viewports.
    for w,h in [(320,740),(390,844),(768,1024),(1440,900)]:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(30)
        for view in ['live','recipe']:
            if view=='recipe':click('layout')
            info=page.evaluate('''()=>{let a=document.querySelector('#instrument'),b=document.querySelector('#recipe');let ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();return {width:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,first:document.querySelector('#work').firstElementChild.id, instrument:[ra.x,ra.y,ra.width,ra.height],recipe:[rb.x,rb.y,rb.width,rb.height],controls:[...document.querySelectorAll('.controls button')].map(e=>[e.getBoundingClientRect().width,e.getBoundingClientRect().height])}}''')
            geometry[f'{view}-{w}']=info
            check(f'{view} {w}px no outer overflow',info['width']<=info['client']+1)
            check(f'{view} {w}px DOM and visual order',info['first']==('instrument' if view=='live' else 'recipe') and ((info['instrument'][1]<info['recipe'][1]) if w<=850 and view=='live' else (info['recipe'][1]<info['instrument'][1]) if w<=850 else (info['instrument'][0]<info['recipe'][0]) if view=='live' else (info['recipe'][0]<info['instrument'][0])))
            check(f'{view} {w}px 44px action targets',all(a>=44 and b>=44 for a,b in info['controls']))
            if w==1440:shot(f'{view}-desktop.png')
            if w==390 and view=='recipe':shot('recipe-mobile.png')
            if view=='recipe':click('layout')
    page.set_viewport_size({'width':390,'height':844});page.emulate_media(reduced_motion='reduce');click('primary');advance(30000)
    check('reduced motion preserves phase logic',txt('stage-title')=='Первое вливание')
    check('reduced motion disables phase animation',page.locator('#live').evaluate('e=>getComputedStyle(e).animationName')=='none')
    click('primary');click('reset');click('confirm-reset');page.locator('#primary').focus();page.keyboard.press('Enter');check('keyboard starts session',mode()=='running');page.keyboard.press('Enter');check('keyboard pauses session',mode()=='paused')
    check('no page errors',not errors);check('no external requests',not requests)
    receipt={'browser':browser.version,'checks':checks,'screens':screens,'geometry':geometry,'errors':errors,'requests':requests,'sourceSha256':sha(ROOT/'relay.html'),'method':'Chromium set_content, virtual monotonic clock, actual DOM and keyboard; not real-time background/OS notification or independent aesthetic review'}
    (ROOT/'test-receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
    browser.close();print('TOTAL',len(checks))
