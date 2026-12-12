"""Run with python tests/check.py (Playwright and Chrome)."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True)
    p=browser.new_page(viewport=dict(width=1536,height=1024))
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.on("console",lambda msg: print(msg.text) if msg.type=="error" else None)
    if "mock" in sys.argv:
        p.route("**/sprites.js",lambda route:route.fulfill(content_type="text/javascript",body="""
        const geometry=Array(8).fill([92,41,20,81,368])
        const sprites=Array(8).fill('data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="1080"><rect x="4" y="12" width="352" height="1060" rx="80" fill="#655263"/></svg>'))
        """))
    p.goto((root/'index.html').as_uri())
    p.wait_for_selector('#tools button',timeout=8000)
    def shot(name):
        (root/'tmp').mkdir(exist_ok=True)
        p.screenshot(path=root/'tmp'/(name+'.png'))
    shot('start')
    for w,h in [(1280,720),(932,430),(1536,1024)]:
        p.set_viewport_size(dict(width=w,height=h))
        print(w,p.evaluate("""()=>[...document.querySelectorAll('main,article,#tools button,#stains button,#tasks,#gallery')].filter(e=>e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2).map(e=>[e.id,e.className,e.innerText,e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight])"""))
        shot(str(w))
    p.click('#next')
    p.locator('#after button').nth(3).click()
    assert p.evaluate("state.id")==7
    shot('second')
    p.click('#prev')
    p.locator('#before button').first.click()
    p.click('#options')
    p.locator('dialog button').first.click()
    p.locator('dialog button').last.click()
    p.click('#pause')
    p.locator('dialog button').first.click()
    box=p.locator('#model').bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']*.36
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x,y+110,steps=17)
    p.mouse.up()
    p.wait_for_timeout(120)
    assert 0<p.evaluate("st.percent")<50
    shot('stroke')
    print(p.evaluate("""()=>{
    let report=[]
    for(let id=0;id<8;id++){
      select(id);restart()
      const a=state
      if(st.percent!==0||st.checks.some(Boolean))throw Error('initial '+id+' '+JSON.stringify(st))
      const zones=new Set(a.z),types=new Set(a.kind)
      if(zones.size!==6||!types.has(special[id]))throw Error('zones or special '+id)
      function sweep(t,passes=1){
       for(let j=0;j<passes;j++) for(let y=5;y<H;y+=17)for(let x=10;x<W;x+=9)a.stroke(x,y,t)
      }
      const initial=a.dirt.slice()
      a.stroke(92,167,1)
      if(!a.dirt.some((v,i)=>v!==initial[i]))throw Error('local '+id)
      if(a.dirt.some((v,i)=>v!==initial[i]&&Math.hypot(i%W-92,(i/W|0)-167)>25))throw Error('leak')
      sweep(1)
      if(a.dirt.some((v,i)=>a.z[i]===0&&v!==initial[i]))throw Error('hair')
      let seq=[1]
      for(let j=0;j<18&&!a.status().finished;j++){
        let t=a.status().next
        seq.push(t);sweep(t,2)
      }
      update(false)
      if(!st.finished||st.percent!==100||!st.checks.every(Boolean))throw Error('finish '+id+' '+seq+' '+JSON.stringify(st))
      report.push([id,seq])
    }
    victory()
    return report
    }"""))
    shot('win')
    p.locator('dialog button').nth(1).click()
    assert p.evaluate("st.percent")==0
    assert not errors,errors
    browser.close()
