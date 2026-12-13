"""Browser input and layout checks. Use python tests/ui.py [mock]."""

import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
SILHOUETTES = """
const sprites=Array(9).fill('data:image/svg+xml,'+encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="1080">' +
    '<rect x="4" y="12" width="352" height="1060" rx="80" fill="#655263"/></svg>'))
"""


def layout(page):
    results = []
    for w, h in [(1920, 1080), (1536, 1024), (1280, 720), (1024, 768),
                 (932, 430), (844, 390), (740, 360), (667, 375), (568, 320),
                 (320, 568), (360, 640), (390, 844), (428, 926), (768, 1024)]:
        page.set_viewport_size({"width": w, "height": h})
        mobile = w <= 960 or h <= 640 or h >= w
        assert page.locator("#mobileNav").is_visible() == mobile
        assert page.locator("#gallery").is_visible() != mobile
        expect(page.locator("#guide")).to_be_visible()
        expect(page.locator("#model")).to_be_visible()
        model = page.locator("#model").bounding_box()
        assert abs(model["x"] + model["width"] / 2 - w / 2) < 1, (w, h)
        buttons = [b.bounding_box() for b in page.locator("#tools button").all()]
        assert len(buttons) == 8
        for selector in ("#bar", "#guide", "#hint", "#stepProgress"):
            assert page.locator(selector).bounding_box()["y"] >= model["y"] + model["height"] - 1
        for left, right in zip(buttons[:4], buttons[4:]):
            assert abs(left["width"] - right["width"]) < 1
            assert abs(left["height"] - right["height"]) < 1
            assert right["x"] >= model["x"] + model["width"] - 1
            assert left["x"] + left["width"] <= model["x"]
            assert abs(left["x"] + right["x"] + right["width"] - w) < 1
            assert left["y"] == right["y"]
        gaps = [b["y"] - a["y"] - a["height"] for a, b in zip(buttons, buttons[1:4])]
        assert min(gaps) > 0 and max(gaps) - min(gaps) < 1
        if (w, h) in [(320, 568), (390, 844), (568, 320), (844, 390)]:
            for tool in page.locator("#tools button").all():
                tool.tap()
                expect(tool).to_have_attribute("aria-pressed", "true")
            page.locator("#tools button").nth(1).tap()
        for panel in (["main", "Gallery", "Tasks"] if mobile else ["main"]):
            if panel != "main":
                page.tap("#open" + panel)
                expect(page.locator(".closePanel:visible")).to_have_count(1)
            issues = page.evaluate("""
          () => {
            const problems = [];
            for (const e of document.querySelectorAll(
                'main,header,article,section,button,#model,#hint,#tasks,#badge,#stepText'
            )) {
                const rect=e.getBoundingClientRect();
                if (!rect.width) continue;
                if ((e.tagName === "BUTTON" && (rect.width<44 || rect.height<44)) ||
                    rect.left<0 || rect.top<0 || rect.bottom>innerHeight+1 ||
                    rect.right>innerWidth+1 || e.clientWidth+2<e.scrollWidth ||
                    e.clientHeight+2<e.scrollHeight) {
                    problems.push([e.id||e.innerText.slice(0,20),
                        rect.width, rect.height, e.scrollWidth-e.clientWidth,
                        e.scrollHeight-e.clientHeight]);
                }
            }
            return problems;
          }
        """)
            if issues:
                results.append((w, h, panel, issues))
            if panel != "main":
                page.tap(".closePanel:visible")
    page.set_viewport_size({"width": 1280, "height": 720})
    expect(page.locator("#rotate, #faces")).to_have_count(0)
    return results


def panels(page):
    for selector, count in [("#before img", 1), ("#after img", 0),
                            ("#gallery button.locked:disabled", 7), ("#tools button", 8),
                            ("#stains button", 6), ("#tasks div", 5)]:
        expect(page.locator(selector)).to_have_count(count)
    expect(page.locator("#tools button")).to_have_text([
        "Душ", "Губка", "Пена", "Щётка", "Шампунь", "Полотенце", "Фен", "Расчёска"
    ])
    badge = page.locator("#badge").inner_text()
    page.click("#next")
    expect(page.locator("#gallery img")).to_have_count(0)
    expect(page.locator("#gallery button.locked:disabled")).to_have_count(8)
    for tile in page.locator("#gallery button.locked").all():
        expect(tile).to_have_text("?")
        assert not tile.get_attribute("title")
    expect(page.locator("#badge")).to_have_text(badge, use_inner_text=True)
    page.click("#prev")
    expect(page.locator("#before img")).to_have_count(1)
    expect(page.locator("#stepTitle")).to_contain_text("Губка")
    expect(page.locator("#stepText")).not_to_be_empty()
    expect(page.locator("#tools .suggested")).to_have_text("Губка")
    cursors, hints, descriptions = set(), set(), set()
    for i in range(8):
        tool = page.locator("#tools button").nth(i)
        tool.click()
        expect(tool).to_have_attribute("aria-pressed", "true")
        expect(page.locator("#tools .selected")).to_have_count(1)
        hints.add(page.locator("#hint").inner_text())
        cursors.add(page.locator("#cursor path").last.get_attribute("d"))
    assert len(cursors) == len(hints) == 8
    for i in range(6):
        page.locator("#stains button").nth(i).hover()
        expect(page.locator("output")).to_be_visible()
        descriptions.add(page.locator("output").inner_text())
    assert len(descriptions) == 6
    page.click("#locate")
    expect(page.locator("output")).to_be_visible()
    page.locator("output").click()
    expect(page.locator("output")).to_be_hidden()
    page.wait_for_function("getComputedStyle(document.querySelector('#glow')).opacity > 0")
    assert page.locator("#model").bounding_box() == page.locator("#glow").bounding_box()
    page.keyboard.press("2")
    expect(page.locator("#tools .selected")).to_have_text("Губка")


def dismiss_popups(page):
    page.locator("#challenge b").tap()
    expect(page.locator("#challenge")).to_be_hidden()
    page.evaluate("fx.notice('A'); fx.notice('B')")
    page.locator("#notices div").first.tap()
    expect(page.locator("#notices div")).to_have_text("B")
    page.locator("#notices div").click()
    expect(page.locator("#notices div")).to_have_count(0)
    page.evaluate("run.update({...st, cleaned: st.cleaned + 440}, st)")
    page.locator("#streak b").click()
    expect(page.locator("#streak")).to_be_hidden()
    page.evaluate("run.update({...st, cleaned: st.cleaned + 440}, st)")
    assert page.evaluate("run.combo") == 2
    expect(page.locator("#streak")).to_be_hidden()


def options(page):
    page.click("#options")
    expect(page.locator("#music")).to_have_value("100")
    for name in ["Звук", "Подсказки"]:
        expect(page.get_by_text(name + " · вкл", exact=True)).to_be_visible()
    box = page.locator("dialog").bounding_box()
    page.mouse.click(box["x"] + 6, box["y"] + box["height"] / 2)
    expect(page.locator("#music")).to_be_visible()
    slider = page.locator("#music").bounding_box()
    page.mouse.move(slider["x"] + slider["width"] / 2, slider["y"] + slider["height"] / 2)
    page.mouse.down()
    page.mouse.move(3, 3, steps=5)
    page.mouse.up()
    expect(page.locator("#music")).to_be_visible()
    page.locator("#music").fill("65")
    page.mouse.click(3, 3)
    expect(page.locator("dialog")).not_to_be_visible()
    page.click("#options")
    for name in ["Звук", "Подсказки"]:
        page.locator("dialog button").filter(has_text=name).click()
        expect(page.locator("dialog button").filter(has_text=name)).to_contain_text("выкл")
    page.get_by_text("Вернуться", exact=True).click()
    expect(page.locator("#locate")).to_be_hidden()
    expect(page.locator("#tools .suggested")).to_have_count(0)
    page.keyboard.press("Escape")
    expect(page.locator("dialog h1")).to_have_text("Пауза")
    page.mouse.click(3, 3)
    expect(page.locator("dialog h1")).to_have_text("Пауза")
    page.keyboard.press("1")
    expect(page.locator("#tools .selected")).to_have_text("Губка")
    page.locator("dialog").get_by_text("Как играть", exact=True).click()
    expect(page.locator("dialog h1")).to_have_text("Как играть")
    page.keyboard.press("Escape")
    expect(page.locator("dialog")).not_to_be_visible()


def mobile_menus(page):
    for width, height in [(390, 844), (740, 360)]:
        page.set_viewport_size({"width": width, "height": height})
        page.tap("#options")
        page.locator("dialog h1").tap()
        expect(page.locator("#music")).to_be_visible()
        page.touchscreen.tap(3, 3)
        expect(page.locator("dialog")).not_to_be_visible()
        page.tap("#openHelp")
        expect(page.locator("dialog h1")).to_have_text("Как играть")
        page.get_by_text("Понятно").tap()
        page.tap("#openTasks")
        page.locator("#stains button").first.tap()
        expect(page.locator("output")).to_contain_text("губка")
        page.tap("#journal .closePanel")
        page.tap("#shop")
        expect(page.locator("dialog h1")).to_have_text("Магазин")
        expect(page.locator(".shopTabs button")).to_have_count(2)
        page.locator(".shopTabs button").last.tap()
        expect(page.locator("#products [data-sku]").first).to_be_visible()
        page.tap("#leaveShop")
        expect(page.locator("dialog")).not_to_be_visible()
    page.set_viewport_size({"width": 1280, "height": 720})


def gestures(page):
    area = page.locator("#model").bounding_box()
    x = area["x"] + area["width"] / 2
    y = area["y"] + area["height"] * 0.3
    page.mouse.move(x, y)
    expect(page.locator("#cursor")).to_be_visible()
    # A single pass may clear less than one displayed percent.
    for _ in range(3):
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x, y + area["height"] * 0.35, steps=14)
        page.mouse.up()
    page.wait_for_function("st.percent > 0 && !drag")
    after_mouse = page.evaluate("st.percent")
    page.click("#pause")
    page.get_by_text("Продолжить", exact=True).click()
    assert page.evaluate("st.percent") == after_mouse
    session = page.context.new_cdp_session(page)
    for width, height, side in [(844, 390, -1), (390, 844, 1)]:
        page.set_viewport_size({"width": width, "height": height})
        page.locator("#tools button").nth(1).tap()
        area = page.locator("#model").bounding_box()
        before = page.evaluate("st.percent")
        for _ in range(3):
            for i in range(15):
                point = {"x": area["x"] + area["width"] * .5 + side * area["height"] * .065,
                         "y": area["y"] + area["height"] * (.56 + .024 * i)}
                session.send("Input.dispatchTouchEvent", {
                    "type": "touchMove" if i else "touchStart", "touchPoints": [point]})
            assert page.locator("#cursor.touch").evaluate("e => getComputedStyle(e).borderWidth === '0px'")
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        page.wait_for_function("before => st.percent > before && !drag", arg=before)
        expect(page.locator("#cursor")).to_be_hidden()
    session.detach()
    page.wait_for_function("before => st.percent > before && !drag", arg=after_mouse)
    after_touch = page.evaluate("st.percent")
    page.reload()
    page.wait_for_selector("#tools .selected")
    assert page.evaluate("st.percent") == after_touch
    page.click("#options")
    expect(page.locator("#music")).to_have_value("65")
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
    dismiss_popups(p)
    mobile_menus(p)
    options(p)
    gestures(p)
    assert not errors, errors
    assert not overflow, overflow
    print("UI checks passed")
    browser.close()
