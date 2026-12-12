"""Browser input and layout checks. Use python tests/ui.py [mock]."""

import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
SILHOUETTES = """
const sprites=Array(8).fill('data:image/svg+xml,'+encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="1080">' +
    '<rect x="4" y="12" width="352" height="1060" rx="80" fill="#655263"/></svg>'))
"""


def layout(page):
    results = []
    for w, h in [(1920, 1080), (1536, 1024), (1280, 720), (1024, 768),
                 (932, 430), (844, 390), (740, 360), (667, 375)]:
        page.set_viewport_size({"width": w, "height": h})
        issues = page.evaluate("""
          () => {
            const problems = [];
            for (const e of document.querySelectorAll(
                'main,article,#tools button,#stains button,#tasks,#gallery,#hint,#badge'
            )) {
                const rect=e.getBoundingClientRect();
                if (rect.left<0 || rect.top<0 || rect.bottom>innerHeight+1 ||
                    rect.right>innerWidth+1 || e.clientWidth+2<e.scrollWidth ||
                    e.clientHeight+2<e.scrollHeight) {
                    problems.push([e.id||e.innerText.slice(0,20),
                        e.scrollWidth-e.clientWidth, e.scrollHeight-e.clientHeight]);
                }
            }
            return problems;
          }
        """)
        if issues:
            results.append((w, h, issues))
    page.set_viewport_size({"width": 390, "height": 844})
    expect(page.locator("#rotate")).to_be_visible()
    page.set_viewport_size({"width": 1280, "height": 720})
    expect(page.locator("#rotate")).not_to_be_visible()
    return results


def panels(page):
    for selector, count in [("#before canvas", 4), ("#after canvas", 4),
                            ("#faces canvas", 4), ("#tools button", 8),
                            ("#stains button", 6), ("#tasks div", 5)]:
        expect(page.locator(selector)).to_have_count(count)
    original = page.locator("#after").inner_text()
    badge = page.locator("#badge").inner_text()
    page.click("#next")
    assert original != page.locator("#after").inner_text()
    expect(page.locator("#badge")).to_have_text(badge, use_inner_text=True)
    page.click("#prev")
    expect(page.locator("#after")).to_have_text(original, use_inner_text=True)
    cursors, hints, descriptions = set(), set(), set()
    for i in range(8):
        tool = page.locator("#tools button").nth(i)
        tool.click()
        expect(tool).to_have_attribute("aria-pressed", "true")
        expect(page.locator("#tools .selected")).to_have_count(1)
        hints.add(page.locator("#hint").inner_text())
        cursors.add(page.locator("#cursor").inner_html())
    assert len(cursors) == len(hints) == 8
    for i in range(6):
        page.locator("#stains button").nth(i).hover()
        expect(page.locator("output")).to_be_visible()
        descriptions.add(page.locator("output").inner_text())
    assert len(descriptions) == 6
    page.click("#bar")
    expect(page.locator("output")).to_be_visible()
    page.keyboard.press("2")
    expect(page.locator("#tools .selected")).to_have_text("Губка")


def options(page):
    page.click("#options")
    for name in ["Звук", "Подсказки"]:
        page.locator("dialog button").filter(has_text=name).click()
        expect(page.locator("dialog button").filter(has_text=name)).to_contain_text("выкл")
    page.get_by_text("Вернуться", exact=True).click()
    page.keyboard.press("Escape")
    expect(page.locator("dialog h1")).to_have_text("Пауза")
    page.keyboard.press("1")
    expect(page.locator("#tools .selected")).to_have_text("Губка")
    page.get_by_text("Как играть", exact=True).click()
    expect(page.locator("dialog h1")).to_have_text("Как играть")
    page.keyboard.press("Escape")
    expect(page.locator("dialog")).not_to_be_visible()


def gestures(page):
    area = page.locator("#model").bounding_box()
    x = area["x"] + area["width"] / 2
    y = area["y"] + area["height"] * 0.3
    page.mouse.move(x, y)
    expect(page.locator("#cursor")).to_be_visible()
    page.mouse.down()
    page.mouse.move(x, y + area["height"] * 0.2, steps=14)
    page.mouse.up()
    page.wait_for_function("st.percent > 0 && !drag")
    after_mouse = page.evaluate("st.percent")
    page.click("#pause")
    page.get_by_text("Продолжить", exact=True).click()
    assert page.evaluate("st.percent") == after_mouse
    page.set_viewport_size({"width": 844, "height": 390})
    page.locator("#tools button").nth(1).tap()
    area = page.locator("#model").bounding_box()
    session = page.context.new_cdp_session(page)
    for i in range(15):
        point = {"x": area["x"] + area["width"] * .43,
                 "y": area["y"] + area["height"] * (.56 + .024 * i)}
        session.send("Input.dispatchTouchEvent", {
            "type": "touchMove" if i else "touchStart", "touchPoints": [point]})
    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    session.detach()
    page.wait_for_function("before => st.percent > before && !drag", arg=after_mouse)
    after_touch = page.evaluate("st.percent")
    page.reload()
    page.wait_for_selector("#tools .selected")
    assert page.evaluate("st.percent") == after_touch
    page.click("#options")
    for name in ["Звук", "Подсказки"]:
        expect(page.locator("dialog button").filter(has_text=name)).to_contain_text("выкл")
    page.keyboard.press("Escape")
    for confirmation in ["Отмена", "Начать заново"]:
        page.click("#pause")
        page.get_by_text("Начать заново", exact=True).click()
        page.get_by_role("button", name=confirmation, exact=True).click()
        assert page.evaluate("st.percent") == (after_touch if confirmation == "Отмена" else 0)
    print("Mouse and touch progress:", after_mouse, after_touch)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    p = browser.new_page(has_touch=True)
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda exc: errors.append(str(exc)))
    if "mock" in sys.argv:
        p.route("**/sprites.js", lambda route: route.fulfill(
            content_type="text/javascript", body=SILHOUETTES))
    p.goto((ROOT / "index.html").as_uri())
    p.wait_for_selector("#tools button")
    overflow = layout(p)
    print("Overflow:", overflow)
    panels(p)
    options(p)
    gestures(p)
    assert not errors, errors
    assert not overflow, overflow
    print("UI checks passed")
    browser.close()

