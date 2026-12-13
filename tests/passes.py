"""Cross the same spot in Chrome at three input rates with a mouse and touch."""
from pathlib import Path
from playwright.sync_api import sync_playwright


def verify(browser, mobile):
    p = browser.new_page(viewport={"width":390,"height":844} if mobile else
                        {"width":1440,"height":900}, has_touch=mobile, is_mobile=mobile)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto((Path(__file__).resolve().parents[1]/"index.html").as_uri())
    p.wait_for_selector("#tools .selected")
    cdp = p.context.new_cdp_session(p)
    for steps in (1, 7, 28):
        p.evaluate("restart()")
        x, y, d, radius = p.evaluate("""() => {
            const i = state.dirt.findIndex((v,i)=> v>=180 && state.z[i]===2 &&
                state.kind[i]===0 && i%W>60 && i%W<W-60);
            if(i<0) throw Error('missing target');
            window.testIndex = i;
            const b = model.getBoundingClientRect(), s = Math.min(b.width/W, b.height/H);
            return [b.x+b.width/2+(i%W-W/2)*s,b.y+b.height/2+((i/W|0)-H/2)*s,
                    state.dirt[i],42*s];
        }""")
        def touch(event, px):
            cdp.send("Input.dispatchTouchEvent", {
                "type": event,
                "touchPoints": [] if event=="touchEnd" else [{"x":px, "y":y}]
            })

        def move(px):
            if mobile:
                touch("touchMove",px)
            else:
                p.mouse.move(px,y)

        def amount():
            p.evaluate("() => new Promise(resolve => requestAnimationFrame(()=>resolve()))")
            return p.evaluate("state.dirt[testIndex]")

        if mobile:
            touch("touchStart",x-radius)
        else:
            p.mouse.move(x-radius,y)
            p.mouse.down()
        assert amount()==d
        values = [d]
        for j in range(3):
            for k in range(steps):
                move(x+(-1)**j*radius*(2*(k+1)/steps-1))
            # Chrome can deliver a coalesced touch move after the next frame.
            if mobile:
                p.wait_for_function(
                    "target => drag && Math.abs(drag.x - target) < 1",
                    arg=p.evaluate('testIndex % W') + (-1)**j * 42, timeout=2000)
            current = amount()
            assert current==max(0,d-(j+1)*((d+2)//3)), (mobile, steps, values, current)
            values.append(current)
            if j==0:
                move(x+radius)
                p.wait_for_timeout(250)
                assert amount()==current
        if mobile:
            touch("touchEnd",x)
        else:
            p.mouse.up()
        print("Touch" if mobile else "Mouse",steps,"events per pass:",values)
        p.wait_for_function("!drag")
        # A long stationary hold plus sub-radius wobble is never a pass.
        p.evaluate("restart()")
        if mobile:
            touch("touchStart",x)
        else:
            p.mouse.move(x,y)
            p.mouse.down()
        for k in range(6):
            move(x+k%2)
        p.wait_for_timeout(500)
        assert amount()==d
        if mobile:
            touch("touchEnd",x)
        else:
            p.mouse.up()
    assert not errors,errors
    p.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome")
    for mode in [False,True]:
        verify(browser,mode)
    browser.close()
