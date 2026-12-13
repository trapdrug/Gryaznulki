"""A whole wash via rapid touch input in mobile Chrome emulation."""
from pathlib import Path
from statistics import median, quantiles

from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parents[1]
output = root / "tmp"
output.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    p = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True,
                         is_mobile=True, device_scale_factor=2)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto((root / "index.html").as_uri())
    p.wait_for_selector("#tools .selected")
    p.wait_for_timeout(450)
    session = p.context.new_cdp_session(p)
    p.evaluate("""() => {
        window.durations = [];
        const fn = update;
        update = function (...args) {
            const start = performance.now();
            fn(...args);
            durations.push(performance.now()-start);
        }
    }""")
    for step in range(36):
        if p.evaluate("profile.done.length"):
            break
        tool = p.evaluate("st.next")
        p.locator("#tools button").nth(tool).tap()
        box = p.locator("#model").bounding_box()
        cx = box["x"] + box["width"] / 2
        y = box["y"]
        scale = box["height"] / 440
        bottom = 220 if tool in (4, 6, 7) else 431

        def touch(event, x, offset):
            session.send("Input.dispatchTouchEvent", {
                "type": event, "touchPoints": [{"x": cx + x * scale, "y": y + offset * scale}]
            })

        touch("touchStart", -78, 8)
        for j in range(12):
            touch("touchMove", -78 + j * 14, bottom if j % 2 else 8)
            touch("touchMove", -78 + j * 14, 8 if j % 2 else bottom)
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        p.wait_for_timeout(150)
        assert p.evaluate("selected") == tool
        print("Tool", tool, "progress", p.evaluate("st.percent"))
    assert p.evaluate("profile.done.length===1 && st.percent===100")
    p.wait_for_selector(".reward")
    p.wait_for_function("profile.done.length===1&&!st.finished")
    samples = p.evaluate("durations")
    print("Update time in ms, median and p95:", median(samples), quantiles(samples, n=20)[18])
    balance = p.evaluate("profile.coins")
    assert balance >= 65
    p.tap("#shop")
    p.tap("[data-sku=soap] [data-action=buy]")
    p.tap("[data-sku=soap] [data-action=use]")
    p.screenshot(path=output / "mobile-shop.png", scale="css")
    p.tap("#leaveShop")
    p.reload()
    p.wait_for_selector("#tools .boost")
    assert p.evaluate("balance=>profile.coins===balance-15 && profile.active.includes('soap')",balance)
    assert not errors, errors
    browser.close()
