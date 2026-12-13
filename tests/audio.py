"""Exercise the production Web Audio nodes in Chrome. Run python tests/audio.py."""

import base64
import hashlib
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
VOICE_SHA256 = "754ecd32dc3cee69bae9a3c671d265d0ce7f12bb32af1c213df6b3db90ed3c77"

# Keep the real audio methods and observe connections, starts and stops.
OBSERVE = """
window.probe = {
  links: new Map(), voices: [], music: [], chimes: 0,
  gain() { return this.links.get(this.music[0]).gain.value; },
  monitor(node) {
    this.meter = node.context.createAnalyser();
    this.meter.fftSize = 4096;
    node.connect(this.meter);
  },
  rms() {
    const data = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(data);
    return Math.sqrt(data.reduce((s,x) => s+x*x, 0) / data.length);
  },
};
function observe(proto, name, inspect) {
  const real = proto[name];
  proto[name] = function(...args) {
    const result = real.apply(this, args);
    inspect(this, ...args);
    return result;
  };
}
observe(AudioNode.prototype, "connect", (n, to) => {
  if (!(to instanceof AnalyserNode)) probe.links.set(n, to);
});
observe(AudioBufferSourceNode.prototype, "start", (node, when, offset) => {
  if (node.context instanceof OfflineAudioContext) return;
  if (node.loop) {
    probe.music.push(node);
    node.startOffset = offset;
  }
  else if (node.buffer.duration > 180) probe.voices.push({node, offset});
});
observe(AudioBufferSourceNode.prototype, "stop", node => {
  if (node.loop) node.stopped = true;
  const v = probe.voices.find(item => item.node === node);
  if (v) v.stopped = true;
});
observe(OscillatorNode.prototype, "start", () => probe.chimes++);
"""

# Replay the whole decoded voice through the actual gain, compressor and
# soft ceiling settings in an offline context. The live test covers timing.
PEAKS = """
async () => {
  const source = probe.voices[0].node;
  const gain = probe.links.get(source), limit = probe.links.get(gain);
  const ceiling = probe.links.get(limit), buf = source.buffer;
  const ctx = new OfflineAudioContext(buf.numberOfChannels, buf.length, buf.sampleRate);
  const mp3 = new AudioBufferSourceNode(ctx, {buffer: buf});
  const amp = new GainNode(ctx, { gain: gain.gain.value });
  const params = Object.fromEntries(["threshold","knee","ratio","attack","release"]
      .map(k => [k, limit[k].value]));
  const compressor = new DynamicsCompressorNode(ctx, params);
  const output = new WaveShaperNode(ctx, {curve: ceiling.curve});
  mp3.connect(amp).connect(compressor).connect(output).connect(ctx.destination);
  mp3.start();
  const data = (await ctx.startRendering()).getChannelData(0);
  let peak = 0, power = 0;
  for (const x of data) {
    peak = Math.max(peak, Math.abs(x));
    power += x * x;
  }
  return { peak, rms: Math.sqrt(power/data.length), duration: buf.duration };
}
"""


def test_audio(browser, mobile):
    p = browser.new_page(has_touch=mobile, is_mobile=mobile,
                         viewport={"width": 390, "height": 844} if mobile else
                                  {"width": 1280, "height": 720})
    p.set_default_timeout(12000)
    p.add_init_script(OBSERVE)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: errors.append(m.text) if m.type == "warning" else None)
    url = (ROOT / "index.html").as_uri()
    p.goto(url)
    p.wait_for_selector("#tools .selected")
    click = p.tap if mobile else p.click
    assert p.evaluate("!probe.music.length && !probe.voices.length")
    click("#options")
    assert p.locator("#music").input_value() == "100"
    assert p.evaluate("!probe.music.length")
    p.keyboard.press("Escape")
    assert p.locator("#song .slash").is_visible()
    click("#song")
    p.wait_for_function("probe.music.length === 1 && probe.gain() > .47")
    assert not p.locator("#song .slash").is_visible()
    assert p.evaluate("""() => {
        const loop = probe.music[0];
        probe.monitor(probe.links.get(loop));
        return loop.loop && loop.startOffset === 36 && loop.loopStart === 36 &&
               loop.loopEnd === loop.buffer.duration && loop.context.state === "running";
    }""")
    p.wait_for_function("probe.rms() > .01")
    default_gain = p.evaluate("probe.gain()")
    click("#options")

    def change_music(n):
        p.locator("#music").fill(str(n))
        p.wait_for_function("n => profile.music === n/100", arg=n)

    change_music(0)
    p.wait_for_function("probe.gain() < .00001 && probe.rms() < .0001")
    change_music(70)
    p.wait_for_function("probe.gain() > .33 && probe.rms() > .02")
    full = p.evaluate("probe.gain()")
    assert abs(full - .7 * default_gain) < .04
    p.evaluate("sound.zone(3); sound.celebrate()")
    assert p.evaluate("probe.chimes") >= 9
    p.locator("dialog button").filter(has_text="Звук").click()
    before = p.evaluate("probe.chimes")
    p.evaluate("sound.zone(2); sound.celebrate()")
    assert p.evaluate("probe.chimes") == before
    p.keyboard.press("Escape")
    snapshot = p.evaluate("JSON.stringify(profile)")
    click("#listen")
    # Two more requests while the first decode can still be in flight.
    p.evaluate("document.querySelector('#listen').click(); document.querySelector('#listen').click()")
    p.wait_for_selector("#listen.playing")
    p.wait_for_function("probe.gain() < .05")
    assert p.evaluate("""() => {
        const voice = probe.voices.at(-1).node;
        const amp = probe.links.get(voice);
        const limiter = probe.links.get(amp);
        const ceiling = probe.links.get(limiter);
        const connected = probe.links.get(ceiling) === voice.context.destination;
        probe.monitor(limiter);
        return amp.gain.value === 5 && limiter.ratio.value === 20 && connected;
    }""")
    p.wait_for_function("probe.rms() > .025")
    count = p.evaluate("probe.voices.length")
    assert p.evaluate("navigator.mediaSession.playbackState") == "playing"
    p.evaluate("probe.music[0].context.suspend()")
    paused = p.evaluate("probe.music[0].context.currentTime")
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    p.wait_for_function("t => probe.music[0].context.currentTime > t + .2 && probe.rms() > .01",
                        arg=paused)
    assert p.evaluate("probe.music.length === 1 && !probe.voices.at(-1).stopped")
    assert p.evaluate("probe.voices.length") == count
    click("#listen")
    p.wait_for_function("n => probe.voices.length === n+1", arg=count)
    assert p.evaluate("""probe.voices.every((v,i,a) =>
        v.offset === 0 && v.node.buffer === a[0].node.buffer &&
        !!v.stopped === (i < a.length-1))""")
    assert p.url == url and snapshot == p.evaluate("JSON.stringify(profile)")
    click("#options")
    change_music(0)
    p.wait_for_function("probe.gain() < .00001")
    change_music(70)
    p.wait_for_function("probe.gain() > .04 && probe.gain() < .05")
    p.keyboard.press("Escape")
    if not mobile:
        stats = p.evaluate(PEAKS)
        print("Full voice:", stats)
        assert .5 < stats["peak"] < .95 and .15 < stats["rms"] < .5
        assert abs(stats["duration"] - 185.7) < .1
    # Accelerate real playback past the loop boundary and voice's natural end.
    p.evaluate("""() => {
        const loop = probe.music[0];
        probe.monitor(probe.links.get(loop));
        loop.playbackRate.value = 32;
        probe.began = loop.context.currentTime;
        probe.voices.at(-1).node.playbackRate.value = 64;
    }""")
    p.wait_for_selector("#listen.playing", state="detached")
    p.wait_for_function("probe.gain() > .33 && probe.music[0].context.currentTime - probe.began > 2.2")
    p.evaluate("probe.music[0].playbackRate.value = 1")
    p.wait_for_function("probe.rms() > .02")
    assert p.evaluate("probe.music.length === 1")
    click("#song")
    assert p.locator("#song .slash").is_visible()
    p.wait_for_function("probe.music[0].stopped && probe.rms() < .0001")
    assert p.evaluate("navigator.mediaSession.playbackState") == "none"
    click("#song")
    p.wait_for_function("probe.music.length === 2 && probe.music[1].startOffset === 36 && probe.rms() > .01")
    p.reload()
    p.wait_for_selector("#tools .selected")
    assert p.locator("#song .slash").is_visible()
    click("#song")
    click("#options")
    assert p.locator("#music").input_value() == "70"
    assert p.evaluate("!volume && !probe.voices.length")
    p.wait_for_function("probe.music.length === 1 && probe.gain() > .33")
    click("#listen")
    p.wait_for_function("probe.gain() < .05")
    click("#stopVoice")
    p.wait_for_function("probe.gain() > .33 && probe.voices[0].stopped")
    assert not p.locator("#stopVoice").is_visible()
    assert not errors, errors
    print("Audio passed:", "touch" if mobile else "mouse")
    p.close()


if __name__ == "__main__":
    song = (ROOT / "assets" / "song.js").read_text(encoding="ascii").split('"')[1]
    assert hashlib.sha256(base64.b64decode(song)).hexdigest() == "97fafa540f8db50c1b2fd2382aee4c35fe4a99095c8de488e240352f9d40ec24"
    voice = (ROOT / "assets" / "voice.js").read_text(encoding="ascii").split('"')[1]
    assert hashlib.sha256(base64.b64decode(voice)).hexdigest() == VOICE_SHA256
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        for mobile in (False, True):
            test_audio(browser, mobile)
        browser.close()
