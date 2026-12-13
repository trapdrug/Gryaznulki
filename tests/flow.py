"""Run python tests/flow.py for a complete Chrome playthrough and shop checks."""

from pathlib import Path
import sys

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
MOCK = """
const sprites = Array(9).fill('data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="1080">' +
  '<rect x="4" y="12" width="352" height="1060" rx="80" fill="#655263"/></svg>'
))
"""

# Accelerate repetitive strokes, keeping the game's normal tool selection,
# progress calculation, victory callback, timers and persistence.
SWEEP = """
() => {
    const seq = [];
    for (let pass = 0; pass < 32 && !st.finished; ++pass) {
        const tool = st.next;
        seq.push(tool);
        document.querySelectorAll('#tools button')[tool].click();
        for(let y=5; y<H; y+=14) {
            state.beginStroke(-5,y);
            state.stroke(W+5, y, selected, profile.active);
        }
        update();
    }
    return [state.id, st.percent, st.checks.every(Boolean), seq];
}
"""


def open_game(p):
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    if "mock" in sys.argv:
        p.route("**/sprites.js", lambda route: route.fulfill(
            content_type="text/javascript", body=MOCK))
    p.set_default_timeout(10000)
    p.goto((ROOT / "index.html").as_uri())
    p.wait_for_selector("#tools button")
    assert not errors, errors
    return errors


def snapshot(p):
    return p.evaluate("""() => ({
        id: state.id, percent: st.percent, profile: economy.profile,
        masks: [state.dirt, state.foam, state.wet, state.tangle].map(layer =>
            layer.reduce((hash, v) => Math.imul(hash ^ v, 16777619), 2166136261))
    })""")


def reload_and_compare(p):
    prior = snapshot(p)
    p.reload()
    p.wait_for_selector("#tools button")
    current = snapshot(p)
    assert prior == current, (prior, current)


def check_gallery(p, index):
    # A future slot contains no portrait, name, title or active button.
    assert p.locator("#keyCount").inner_text() == f"{index}/8"
    assert p.locator("#keys .lit").count() == index
    if index<8:
        assert p.locator("#secret canvas").count() == 1
        assert p.locator("#secret img").count() == 0
        assert p.locator("#secretHint").inner_text()=="Отмой всех, чтобы увидеть 👙"
        assert p.evaluate("economy.finish(8)") == 0
    else:
        assert p.locator("#secret.unlocked img").count()==1
        assert p.evaluate("!st.finished && state.id===8 && state.dirt.some(Boolean)")
    first=min(index//4,1)
    for expected in [first, 1-first]:
        assert p.evaluate("page") == expected
        for row in ("before", "after"):
            cards = p.locator("#" + row + " button").evaluate_all("""buttons =>
                buttons.map(b => [
                    b.disabled, b.querySelectorAll('img,canvas').length,
                    b.textContent.trim(), b.title, b.getAttribute('aria-label')
                ])""")
            assert len(cards) == 4
            for offset, card in enumerate(cards):
                pos = expected * 4 + offset
                if pos > index or pos == index and row == "after":
                    assert card == [True, 0, "?", "", "Пока закрыто"], card
                else:
                    assert card[:2] == [False, 1], card
        if index > 0 and expected == 0:
            previous = snapshot(p)
            p.locator("#after button").first.click()
            p.wait_for_selector("#studio canvas")
            p.keyboard.press("Escape")
            p.wait_for_selector("#studio", state="detached")
            assert previous == snapshot(p)
        p.click("#next")


def play(p):
    errors = open_game(p)
    order = snapshot(p)["profile"]["order"]
    assert sorted(order[:8]) == list(range(8)) and order[8] == 8
    balance = 0
    for pos, guest in enumerate(order):
        s = snapshot(p)
        assert s["profile"]["order"] == order
        assert s["profile"]["done"] == order[:pos]
        assert s["profile"]["coins"] == balance
        assert (s["id"], s["percent"]) == (guest, 0)
        assert not p.locator("dialog").is_visible()
        check_gallery(p, pos)

        if pos in (0, 4, 7, 8):
            box = p.locator("#model").bounding_box()
            x = box["x"] + box["width"] / 2
            y = box["y"] + box["height"] * 0.30
            p.mouse.move(x, y)
            p.mouse.down()
            for dx in (0.05, -0.07, 0.06):
                p.mouse.move(x+box["height"]*dx, y+box["height"]*.48,steps=6)
                p.mouse.move(x,y,steps=6)
            p.mouse.up()
            p.wait_for_function("() => !drag && st.percent > 0 && st.percent < 100")
            reload_and_compare(p)

        p.evaluate("""() => {
            if(!("dings" in window)){
                const ding=sound.zone;
                sound.zone = n => {dings++; ding(n)};
            }
            window.dings = 0;
        }""")
        expected=p.evaluate("st.zones.filter(v=>!v).length")
        result = p.evaluate(SWEEP)
        assert p.evaluate("dings") == expected, (p.evaluate("dings"),expected,result)
        assert result[:3] == [guest, 100, True], result
        print(f"Level {pos + 1} (guest {guest}) cleared with {result[3]}", flush=True)
        p.wait_for_selector("dialog.result[open] .reward")
        prize = 200 if pos == 8 else 50
        if pos in (7,8):
            assert p.locator(".confetti i").count() > 0
        if pos == 7:
            assert p.locator(".unveil").count()==1
        assert f"+{prize} " in p.locator(".reward").inner_text()
        assert p.locator(".compare img").count() == 2
        assert snapshot(p)["profile"]["coins"] >= balance+prize+15
        balance = snapshot(p)["profile"]["coins"]
        assert snapshot(p)["profile"]["coins"] == balance
        assert p.locator("#coins").inner_text() == str(balance)
        if pos < 8:
            p.wait_for_function("id => state.id === id", arg=order[pos + 1])

    assert snapshot(p)["profile"]["done"] == order
    reload_and_compare(p)
    assert p.locator("dialog.result[open] .reward").count() == 0
    previous = snapshot(p)
    p.locator("dialog.result").get_by_text("Коллекция", exact=True).click()
    guests = p.locator(".guestGrid button")
    assert guests.count() == 9
    guests.last.click()
    p.locator("#studio canvas").click()
    assert p.evaluate("!!localStorage.getItem('gallery-mud-v1-8')")
    p.get_by_text("← Коллекция").click()
    p.get_by_text("К итогам").click()
    assert previous == snapshot(p)
    p.get_by_role("button", name="Начать заново", exact=True).click()
    s = snapshot(p)
    profile = s["profile"]
    assert profile["cycle"] == 1 and not profile["done"]
    assert sorted(profile["order"]) == sorted(order)
    assert profile["order"] != order
    assert s["id"] == profile["order"][0] != order[-1]
    assert s["percent"] == 0 and profile["coins"] == balance
    check_gallery(p, 0)
    reload_and_compare(p)
    assert p.evaluate(SWEEP)[:3] == [s["id"], 100, True]
    p.wait_for_selector("dialog.result[open] .reward")
    total = snapshot(p)["profile"]["coins"]
    assert total >= balance+65
    # Reload during the transition. No replay of the previous payment.
    p.reload()
    p.wait_for_selector("#tools button")
    assert snapshot(p)["profile"]["coins"] == total
    assert snapshot(p)["id"] == profile["order"][1]
    assert not errors, errors
    print("Queue, previews, bonuses, reload and replay passed.", flush=True)


def bonuses(p):
    errors = open_game(p)
    # Guest 4's star is awarded for cleaning hair before the other zones.
    p.evaluate("""() => {
        profile.order=[4,0,1,2,3,5,6,7,8];
        economy.save();
        restart();
        choose(4);
        for(let pass=0; pass<3; pass++) {
            for(let y=5; y<H; y+=14) {
                state.beginStroke(-5,y);
                state.stroke(W+5,y,4);
            }
            update();
        }
        economy.remember(state);
    }""")
    assert p.evaluate("st.zones[0] && profile.progress.star")
    p.evaluate("""() => {
        choose(1);
        for(let pass=0; pass<3; pass++) {
            for(let y=5; y<H; y+=14) {
                state.beginStroke(-5,y);
                state.stroke(W+5,y,1);
            }
            update();
        }
        economy.remember(state);
    }""")
    assert p.locator("#streak.hot").is_visible()
    assert p.locator("#challenge").is_hidden()
    assert p.evaluate("profile.progress.comboCoins === 2*Math.floor(run.combo/5)-1")
    assert p.evaluate("profile.coins === 10+profile.progress.comboCoins+5*profile.progress.milestones")
    balance = p.evaluate("profile.coins")
    reload_and_compare(p)
    assert p.evaluate("profile.coins") == balance
    result = p.evaluate(SWEEP)
    assert result[:3] == [4,100,True]
    assert p.evaluate("profile.stars.includes(4)")
    assert not errors, errors
    print("Gold zone, double bonus and reload passed.")


def shop(p):
    errors = open_game(p)

    def action(sku, command):
        return p.locator(f'[data-sku="{sku}"] [data-action="{command}"]')

    def check_coins(n):
        assert snapshot(p)["profile"]["coins"] == n
        assert p.locator("#coins").inner_text() == str(n)

    p.click("#shop")
    for sku in ("soap", "foam", "shampoo", "towel"):
        assert action(sku, "buy").is_disabled()
    p.click("#leaveShop")
    check_coins(0)
    # This profile is isolated from the real playthrough's browser context.
    p.evaluate("() => { economy.profile.coins = 380; economy.save() }")
    reload_and_compare(p)
    check_coins(380)
    tools_before = p.locator("#tools").inner_html()
    room_before = p.locator("#room").evaluate("el => getComputedStyle(el).backgroundImage")
    p.click("#shop")
    for sku in ("soap", "foam", "shampoo", "towel"):
        action(sku, "buy").click()
    check_coins(300)
    assert not snapshot(p)["profile"]["active"]
    assert list(snapshot(p)["profile"]["stock"].values()) == [1] * 4
    p.click("#leaveShop")
    reload_and_compare(p)
    p.click("#shop")
    action("soap", "use").click()
    assert action("soap", "use").is_disabled()
    assert snapshot(p)["profile"]["active"] == ["soap"]
    assert snapshot(p)["profile"]["stock"]["soap"] == 0
    p.click("#leaveShop")
    assert p.locator("#tools .boost").count() == 1
    # Keep the active marker constant when checking that a skin changed the SVG.
    active_tools = p.locator("#tools").inner_html()
    assert active_tools != tools_before
    p.click("#shop")
    p.get_by_role("button", name="Оформление", exact=True).click()
    for sku, balance in (("pink", 200), ("violet", 0)):
        action(sku, "buy").click()
        assert action(sku, "buy").count() == 0
        check_coins(balance)
        action(sku, "equip").click()
        assert action(sku, "equip").inner_text() == "Снять"
    assert action("neon", "buy").is_disabled()
    assert action("goth", "buy").is_disabled()
    p.click("#leaveShop")
    reload_and_compare(p)
    profile = snapshot(p)["profile"]
    assert profile["active"] == ["soap"]
    assert (profile["room"], profile["tools"]) == ("violet", "pink")
    assert p.locator("#tools").inner_html() != active_tools
    assert p.locator("#room").get_attribute("data-theme") == "violet"
    assert p.locator("#room").evaluate("el => getComputedStyle(el).backgroundImage") != room_before
    p.click("#pause")
    for _ in range(2):
        p.get_by_role("button", name="Начать заново", exact=True).click()
    assert snapshot(p)["profile"] == profile
    assert p.evaluate(SWEEP)[1:3] == [100, True]
    p.wait_for_function("id => state.id === id", arg=profile["order"][1])
    check_coins(snapshot(p)["profile"]["coins"])
    assert snapshot(p)["profile"]["coins"] >= 65
    assert snapshot(p)["profile"]["active"] == []
    assert p.locator("#tools .boost").count() == 0
    assert not errors, errors
    print("Shop, inventory, boosts, affordability and styles passed.", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        for scenario in (bonuses, play, shop):
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            scenario(page)
            page.close()
        browser.close()
