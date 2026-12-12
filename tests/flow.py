"""Play the entire queue in Chrome. Run python tests/flow.py [mock]."""

from pathlib import Path
import sys

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
MOCK = """
const sprites = Array(8).fill('data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="1080">' +
  '<rect x="4" y="12" width="352" height="1060" rx="80" fill="#655263"/></svg>'
))
"""

# Accelerate repetitive strokes. Do not select characters, set progress,
# invoke victory(), edit stored data or trigger queue navigation from the test.
SWEEP = """
() => {
    const seq = [];
    for (let pass = 0; pass < 18 && !st.finished; ++pass) {
        const tool = st.next;
        seq.push(tool);
        document.querySelectorAll('#tools button')[tool].click();
        for (let i = 0; i < 2; ++i)
            for (let y = 5; y < H; y += 17)
                for (let x = 10; x < W; x += 9)
                    state.stroke(x, y, selected);
        update();
    }
    return [state.id, st.percent, st.checks.every(Boolean), seq];
}
"""


def snapshot(p):
    return p.evaluate("""() => [
        state.id, st.percent, [...done],
        ...[state.dirt, state.foam, state.wet, state.tangle].map(layer =>
            layer.reduce((hash, v) => Math.imul(hash ^ v, 16777619), 2166136261))
    ]""")


def reload_and_compare(p):
    prior = snapshot(p)
    p.reload()
    p.wait_for_selector("#tools button")
    current = snapshot(p)
    assert prior == current, (prior, current)


def run(p):
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    if "mock" in sys.argv:
        p.route("**/sprites.js", lambda route: route.fulfill(
            content_type="text/javascript", body=MOCK))
    p.goto((ROOT / "index.html").as_uri())
    p.wait_for_selector("#tools button")
    initial = snapshot(p)
    assert initial[:3] == [0, 0, []], initial
    guests = []
    for i in range(8):
        assert snapshot(p)[:3] == [i, 0, list(range(i))], snapshot(p)
        assert not p.locator("dialog").is_visible()
        guests.append(p.locator("#badge").inner_text())

        # Try skipping to another queue page using each preview row.
        if i in (0, 4):
            p.click("#next")
            for row in ("#before", "#after"):
                p.locator(row + " canvas").last.evaluate("c => c.click()")
                assert snapshot(p)[:3] == [i, 0, list(range(i))]
            p.click("#prev")

        box = p.locator("#model").bounding_box()
        x = box["x"] + box["width"] / 2
        y = box["y"] + box["height"] * 0.30
        if i in (0, 4, 7):
            p.mouse.move(x, y)
            p.mouse.down()
            p.mouse.move(x, y + box["height"] * 0.4, steps=14)
            p.mouse.up()
            p.wait_for_function("() => !drag && st.percent > 0 && st.percent < 100")
            reload_and_compare(p)

        # Keep a real pointer captured through the final cleaning stroke.
        p.mouse.move(x, y)
        p.mouse.down()
        result = p.evaluate(SWEEP)
        p.mouse.up()
        assert result[:3] == [i, 100, True], result
        print(f"Level {i + 1} cleared with {result[3]}", flush=True)
        if i < 7:
            p.wait_for_function("id => state.id === id", arg=i + 1, timeout=10000)
        else:
            p.wait_for_selector("dialog[open] button", timeout=10000)
            assert snapshot(p)[:3] == [7, 100, list(range(8))]
    assert len(set(guests)) == 8
    p.locator("dialog button").first.click()
    p.wait_for_function("() => state.id === 0 && st.percent === 0")
    assert snapshot(p) == initial
    reload_and_compare(p)
    assert not errors, errors
    print("Queue, previews, reload and replay passed.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        run(browser.new_page(viewport={"width": 1440, "height": 900}))
        browser.close()
