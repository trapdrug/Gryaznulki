"""Exercise soft masks, guide, touch and partial redraws on the actual artwork."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
output = root / 'tmp'
output.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    p = browser.new_page(viewport={"width": 1280, "height": 720}, has_touch=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto((root / "index.html").as_uri())
    p.wait_for_selector("#tools .selected")
    p.wait_for_timeout(400)
    assert p.locator("#faces, #rotate").count() == 0
    assert p.locator("#gallery .locked").count() == 7
    assert p.evaluate("glow.getAnimations().length > 0")
    assert p.locator("#guidePrompt").inner_text() == "Что делать сейчас?"
    assert p.locator(".shopLabel").bounding_box()["y"] < p.locator("#coins").bounding_box()["y"]
    p.screenshot(path=output / "desktop.png")
    p.click("#next")
    assert p.locator("#gallery .locked").count() == 8
    assert not p.locator("#gallery img").count()
    p.click("#prev")
    p.click("#locate")
    assert p.evaluate("""() => {
      const pixels=glow.getContext("2d").getImageData(0,0,W,H).data
      return pixels.some(v=>v) && state.dirt.every((_,i)=>Boolean(pixels[i*4+3])===state.target(i,st))
    }""")
    # Wrong tool on a fresh wash, no progress, then gentle automatic help.
    p.keyboard.press("8")
    assert "Выбери «Губка»" in p.locator("#stepText").inner_text()
    p.locator("#model").tap()
    assert p.evaluate("st.percent===0 && !glow.getAnimations().length")
    p.wait_for_function("glow.getAnimations().length>0", timeout=5000)
    p.keyboard.press("2")
    assert p.evaluate("!glow.getAnimations().length")
    p.set_viewport_size({"width":390, "height":844})
    p.screenshot(path=output / "portrait.png")
    report = p.evaluate("""()=>{
      const results=[]
      for(let id=0;id<9;id++){
        const w=createWash(id,images[id])
        const initial=w.status()
        if(initial.percent!==0 || initial.checks.some(Boolean))throw Error("Initial "+id)
        const zones=new Set()
        w.z.forEach((v,i)=>{if(w.alpha[4*i+3]>=100)zones.add(v)})
        if(zones.size!==6||!w.kind.includes(special[id]))throw Error("Areas "+id)
        const target=canvas(460,1100),full=canvas(460,1100)
        w.render(target)
        const before=w.dirt.slice()
        const hit = w.dirt.findIndex((v,i)=> v>130 && w.target(i,initial) && w.z[i]===2)
        if(hit===-1) throw Error("No suitable target "+id)
        const x=hit%W,y=hit/W|0
        w.beginStroke(x-20,y)
        w.stroke(x+20,y,1)
        if(w.dirt[hit]===before[hit])throw Error("No effect "+id)
        if(w.dirt.some((v,i)=>v!==before[i]&&Math.hypot(Math.max(0,Math.abs(i%W-x)-20),(i/W|0)-y)>w.radius[1]))throw Error("Leak")
        w.beginStroke(68,43)
        w.stroke(116,43,1)
        if(w.dirt.some((v,i)=>v!==before[i]&&w.z[i]===0))throw Error("Sponge washed hair")
        w.render(target)
        w.invalidate()
        w.render(full)
        const read=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data
        const truth=read(full)
        if(read(target).some((v,i)=>Math.abs(v-truth[i])>1))throw Error("Partial redraw "+id)
        const seq=[]
        for(let pass=0;pass<34;pass++){
          const s=w.status()
          if(s.finished)break
          const tool=s.next
          if(!s.steps.includes(tool)||s.stepProgress<0||s.stepProgress>100)throw Error("Invalid step")
          seq.push(tool)
          let moved=false
          for(let y=5; y<H; y+=14) {
            let targeted=false
            for(let i=Math.max(0,y-7)*W;i<Math.min(N,(y+8)*W);i++){
              if(w.target(i,s)){targeted=true;break}
            }
            if(!targeted)continue
            w.beginStroke(-5,y)
            if(!w.stroke(W+5,y,tool)) throw Error("Guide pointed to inactive pixel")
            moved=true
          }
          if(!moved)throw Error("Empty target "+id+" "+seq)
        }
        const s=w.status()
        if(!s.finished||s.percent!==100||!s.checks.every(Boolean))throw Error("Not finished "+id+" "+seq)
        results.push([id,seq])
      }
      return results
    }""")
    print("All zones and guided strokes:", report)
    assert not errors, errors
    browser.close()
