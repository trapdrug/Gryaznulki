"""Free painting keeps separate drawings and never changes the active wash."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    p = browser.new_page(has_touch=True)
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto((Path(__file__).resolve().parents[1] / "index.html").as_uri())
    p.wait_for_selector("#tools .selected")
    p.evaluate("""() => {
        profile.done = profile.order.slice(0, 2);
        localStorage.setItem('alt-2', JSON.stringify(profile));
    }""")
    p.reload()
    p.wait_for_selector("#after img")
    expect(p.locator("#galleryHint")).to_be_visible()
    snapshot = "() => JSON.stringify([profile,st.percent,localStorage.getItem('wash-current')])"
    before = p.evaluate(snapshot)
    surface = p.locator("#studio canvas")

    def picture():
        p.evaluate("() => new Promise(resolve => requestAnimationFrame(() => resolve()))")
        return surface.evaluate("c => c.toDataURL()")

    def close():
        p.locator("#studio").get_by_text("← Коллекция").click()
        p.wait_for_selector("#studio", state="detached")

    p.locator("#after button").first.click()
    expect(p.locator(".studioHint")).to_contain_text("Води пальцем")
    clean = picture()
    box = surface.bounding_box()
    x, y = box["x"] + box["width"]/2, box["y"] + box["height"]*.4
    p.mouse.click(box["x"]+1, box["y"]+1)
    assert picture() == clean
    p.mouse.move(x, y-60)
    p.mouse.down()
    p.mouse.move(x, y+60)
    p.mouse.up()
    dirty = picture()
    assert clean != dirty
    close()
    assert p.evaluate(snapshot) == before
    p.set_viewport_size({"width": 360, "height": 640})
    p.reload()
    p.tap("#openGallery")
    p.locator("#after button").nth(1).tap()
    other = picture()
    surface.tap()
    assert picture() != other
    p.get_by_text("🚿 Смывать").tap()
    expect(p.locator(".studioHint")).to_contain_text("смыть")
    surface.tap()
    assert picture() == other
    close()
    p.locator("#before button").first.tap()
    assert picture() == dirty
    p.get_by_text("Очистить всё").tap()
    assert picture() == clean
    close()
    assert p.evaluate(snapshot) == before
    # Open every guest through the final collection, including the secret guest.
    p.evaluate("""() => {
        profile.done = profile.order.slice();
        localStorage.setItem('alt-2', JSON.stringify(profile));
    }""")
    p.reload()
    p.locator("dialog.result").get_by_text("Коллекция", exact=True).click()
    for width, height in [(360, 640), (1280, 720)]:
        p.set_viewport_size({"width": width, "height": height})
        for i in range(9):
            tile = p.locator(".guestGrid button").nth(i)
            tile.tap() if width == 360 else tile.click()
            clean = picture()
            surface.tap() if width == 360 else surface.click()
            assert picture() != clean, (width, i)
            p.get_by_text("🚿 Смывать").click()
            surface.tap() if width == 360 else surface.click()
            assert picture() == clean, (width, i)
            p.locator("#studio").get_by_text("← Коллекция").click()
    assert not errors, errors
    print("Studio checks passed")
    browser.close()
