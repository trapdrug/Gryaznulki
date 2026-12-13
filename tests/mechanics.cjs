// Run with node --test tests/mechanics.cjs. The mask logic is the production
// implementation; only Canvas readback is replaced by a deterministic silhouette.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

function bitmap(w, h) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 5; y < h - 5; y++) {
    const r = y < 80 ? 35 : y < 235 ? 58 : 40;
    for (let x = w / 2 - r; x < w / 2 + r; x++) data[(y * w + x) * 4 + 3] = 255;
  }
  return { data };
}
const mock = {
  createElement: () => ({
    getContext: () => ({
      drawImage() {},
      getImageData: (_, __, w, h) => bitmap(w, h),
      createImageData: bitmap,
    }),
  }),
};
const src = ["geometry.js", "wash.js"]
  .map((file) => readFileSync(join(__dirname, "..", file), "utf8"))
  .join("\n");
const { W, H, createWash, special } = new Function(
  "document",
  src + "\nreturn {W,H,createWash,special}",
)(mock);
const wash = (id = 0, level = id) =>
  createWash(id, { width: 400, height: 1100 }, level);
const hit = (a, i, tool, n = 1) => {
  const x = i % W,
    y = Math.floor(i / W);
  let changed = false;
  for (let j = 0; j < n; j++) {
    a.beginStroke(x - 20, y);
    changed = a.stroke(x + 20, y, tool) || changed;
  }
  return changed;
};
const at = (a, z) =>
  a.z.findIndex(
    (zone, i) => zone === z && a.alpha[i * 4 + 3] && a.dirt[i] > 170,
  );

test("All six regions respond locally. The sponge cannot wash hair.", () => {
  for (let z = 0; z < 6; z++) {
    const a = wash(),
      i = at(a, z);
    assert.ok(i >= 0);
    a.kind[i] = 0;
    const before = a.dirt.slice();
    hit(a, i, 1);
    if (z) assert.ok(a.dirt[i] < before[i] && a.dirt[i] > 0);
    else assert.equal(a.dirt[i], before[i]);
    for (let j = 0; j < before.length; j++) {
      if (before[j] !== a.dirt[j]) {
        assert.ok(
          Math.hypot(
            Math.max(0, Math.abs((j % W) - (i % W)) - 20),
            Math.floor(j / W) - Math.floor(i / W),
          ) <= a.radius[1],
        );
        assert.notEqual(a.z[j], 0);
      }
    }
    hit(a, i, 1, 5);
    assert.equal(a.dirt[i], z ? 0 : before[i]);
  }
});

test("A full pass lightens every crossed mark once, regardless of sampling rate", () => {
  const fast = wash(),
    slow = wash();
  const i = at(fast, 2),
    x = i % W,
    y = Math.floor(i / W);
  const initial = fast.dirt[i];
  for (const a of [fast, slow]) {
    a.kind[i] = 0;
    a.beginStroke(x, y);
    for (let j = 0; j < 100; j++) {
      assert.equal(a.stroke(x, y, 1), false);
      assert.equal(a.stroke(x + (j % 4), y, 1), false);
    }
    assert.equal(a.dirt[i], initial);
    a.beginStroke(x - 45, y);
  }
  for (let pass = 1; pass <= 3; pass++) {
    const direction = pass % 2 ? 1 : -1;
    fast.stroke(x + 45 * direction, y, 1);
    for (let step = -44.75; step <= 45; step += 0.25)
      slow.stroke(x + step * direction, y, 1);
    assert.deepEqual(fast.dirt, slow.dirt);
    assert.equal(
      fast.dirt[i],
      Math.max(0, initial - Math.ceil(initial / 3) * pass),
    );
    if (pass === 3) assert.ok(fast.status().cleaned > 0);
    else assert.equal(fast.status().cleaned, 0);
  }
});

test("Holding inside an active stroke does not remove another layer", () => {
  const a = wash(),
    i = at(a, 2),
    x = i % W,
    y = Math.floor(i / W);
  a.kind[i] = 0;
  a.beginStroke(x - 30, y);
  assert.ok(a.stroke(x, y, 1));
  const first = a.dirt[i];
  for (let j = 0; j < 100; j++) {
    assert.equal(a.stroke(x, y, 1), false);
    a.stroke(x + 1, y + 1, 1);
    a.stroke(x, y, 1);
  }
  assert.equal(a.dirt[i], first);
});

test("Old work in progress uses the previous eight deterministic masks byte for byte", () => {
  const hash = require("node:crypto").createHash("sha256");
  for (let id = 0; id < 8; id++) {
    const a = wash(id, -1);
    hash.update(a.kind);
    hash.update(a.dirt);
  }
  assert.equal(
    hash.digest("hex"),
    "d784ae4bad6dd1ecd9120415e6ddc34e786b11fc06fb30252fb861ea2ed1cbbe",
  );
});

test("Each stain has a removal method. Oil and paint require foam.", () => {
  for (const [type, tool] of [
    [0, 3],
    [1, 0],
    [2, 3],
    [3, 1],
    [4, 3],
    [5, 1],
  ]) {
    const a = wash(0, 8),
      i = at(a, 2);
    a.kind[i] = type;
    const initial = a.dirt[i];
    hit(a, i, 4);
    assert.equal(a.dirt[i], initial);
    if (type === 1 || type === 2) {
      hit(a, i, tool, 5);
      assert.equal(a.dirt[i], initial);
      hit(a, i, 2, 3);
      assert.ok(a.foam[i] > 0);
    }
    const n = [1, 2, 4].includes(type) ? 5 : 3;
    for (let j = 1; j <= n; j++) {
      const before = a.dirt[i];
      hit(a, i, tool);
      assert.ok(a.dirt[i] < before);
      assert.equal(a.dirt[i] === 0, j === n);
    }
    assert.equal(a.dirt[i], 0);
  }
});

test("Rinsing removes light dirt and soap. Drying tools target different surfaces.", () => {
  const a = wash(),
    i = at(a, 2);
  a.kind[i] = 0;
  a.dirt[i] = 100;
  hit(a, i, 0);
  assert.equal(a.dirt[i], 0);
  hit(a, i, 6, 5);
  assert.ok(a.wet[i] > 0);
  hit(a, i, 5, 5);
  assert.equal(a.wet[i], 0);
  const h = at(a, 0);
  hit(a, h, 4, 5);
  assert.equal(a.dirt[h], 0);
  assert.ok(a.foam[h] > 0);
  hit(a, h, 7);
  assert.ok(a.tangle[h] > 0);
  hit(a, h, 0, 5);
  assert.equal(a.foam[h], 0);
  hit(a, h, 5, 5);
  assert.ok(a.wet[h] > 0);
  hit(a, h, 6, 5);
  hit(a, h, 7);
  assert.ok(a.tangle[h] > 0 && a.tangle[h] < 255);
  hit(a, h, 7);
  assert.equal(a.wet[h] + a.tangle[h], 0);
});

function followHints(a) {
  const tools = [];
  for (let n = 0; n < 28; n++) {
    const s = a.status();
    if (s.finished) {
      assert.equal(s.percent, 100);
      assert.ok(s.checks.every(Boolean));
      return;
    }
    assert.ok(s.percent >= 0 && s.percent < 100);
    assert.ok(s.steps.includes(s.next));
    assert.ok(s.zone >= 0 && s.zone <= 5 && s.stain >= 0 && s.stain <= 5);
    assert.ok(s.stepProgress >= 0 && s.stepProgress < 100);
    assert.ok(
      a.z.some(
        (zone, i) => zone === s.zone && a.kind[i] === s.stain && a.target(i, s),
      ),
      "advertised target must exist",
    );
    tools.push(s.next);
    for (let y = 4; y < H; y += 14) {
      a.beginStroke(0, y);
      a.stroke(W, y, s.next);
    }
  }
  assert.fail("Hints could not complete the wash: " + tools.join(","));
}

for (let id = 0; id < 9; id++) {
  test("Hints reach 100% on level " + (id + 1), () => {
    const a = wash(id);
    assert.equal(a.status().percent, 0);
    assert.ok(a.kind.includes(special[id]));
    assert.ok(!a.status().checks.some(Boolean));
    assert.ok(!a.status().zones.some(Boolean));
    followHints(a);
    assert.ok(a.status().zones.every(Boolean));
  });
}

for (const layer of ["dirt", "wet", "foam"]) {
  test(
    "Hints recover from faint traces of " + layer + " on tangled hair",
    () => {
      const a = wash();
      a.dirt.fill(0);
      let remaining = 1800;
      for (let i = 0; i < a.tangle.length; i++) {
        if (a.tangle[i] && remaining-- > 0) a[layer][i] = 1;
        else a.tangle[i] = 0;
      }
      followHints(a);
    },
  );
}
test("Only valid strokes return true and consume the suggested work", () => {
  const a = wash();
  assert.equal(a.stroke(-100, -100, 1), false);
  const s = a.status();
  assert.equal(s.stepProgress, 0);
  assert.equal(hit(a, W * 120 + 92, 1), true);
  assert.ok(a.status().stepProgress > s.stepProgress);
  a.dirt.fill(0);
  a.wet.fill(0);
  a.tangle.fill(0);
  a.foam.fill(0);
  a.invalidate();
  assert.equal(a.stroke(92, 185, 1), false);
  assert.equal(a.status().stepProgress, 100);
  assert.ok(a.status().finished);
});

test("Upgrades widen only the corresponding tool and preserve the pass count", () => {
  for (const [tool, name, multiplier] of [
    [1, "soap", 1.3],
    [2, "foam", Math.sqrt(1.25)],
    [4, "shampoo", 1.4],
    [5, "towel", 1.35],
  ]) {
    const a = wash(7);
    for (let t = 0; t < 8; t++)
      assert.equal(
        a.toolRadius(t, [name]),
        a.radius[t] * (tool === t ? multiplier : 1),
      );
    const i = at(a, tool === 4 ? 0 : 2),
      x = i % W,
      y = Math.floor(i / W) + a.radius[tool] + 1,
      map = tool === 5 ? a.wet : tool === 2 ? a.foam : a.dirt;
    a.kind[i] = tool === 2 ? 2 : 0;
    if (tool === 5) map[i] = 255;
    const start = map[i];
    a.beginStroke(x - 20, y);
    a.stroke(x + 20, y, tool);
    assert.equal(map[i], start);
    a.beginStroke(x - 20, y);
    a.stroke(x + 20, y, tool, [name]);
    assert.notEqual(map[i], start);
    if (tool === 1) assert.equal(map[i], start - Math.ceil(start / 3));
  }
});

test("Progression follows queue position on the same sprite", () => {
  for (let id = 0; id < 8; id++) {
    const early = wash(id, 0),
      late = wash(id, 7);
    const marked = (a) => a.dirt.filter(Boolean).length;
    const tough = (a) =>
      a.kind.filter((t) => t === 1 || t === 2 || t === 4).length;
    assert.ok(marked(late) > marked(early));
    assert.ok(tough(late) > tough(early));
    assert.ok(late.radius[1] < early.radius[1]);
  }
  assert.equal(new Set(wash(8).kind).size, 6);
});

test("Each zone reports its own completion while other dirt remains", () => {
  for (let zone = 0; zone < 6; zone++) {
    const a = wash(8);
    a.dirt.forEach((v, i) => {
      if (a.z[i] === zone) a.dirt[i] = 0;
    });
    const s = a.status();
    assert.equal(s.finished, false);
    assert.deepEqual(
      s.zones,
      Array.from({ length: 6 }, (_, z) => z === zone),
    );
  }
});

test("The last 1% clears the actual masks, but a 98% wash is playable", () => {
  const a = wash();
  // Reconstruct the initial amount of work independently in pass units.
  let passes = 0;
  a.dirt.forEach((d, i) => {
    if (!d) return;
    passes += a.z[i] === 0 ? 9 : [3, 7, 9, 3, 4, 3][a.kind[i]];
  });
  const hair = Array.from(a.tangle.keys()).filter((i) => a.tangle[i]);
  a.dirt.fill(0);
  a.tangle.fill(0);
  const boundary = Math.floor(passes / 200);
  assert.ok(hair.length > boundary);
  for (let j = 0; j <= boundary; j++) a.tangle[hair[j]] = 255;
  assert.equal(a.status().percent, 98);
  assert.ok(!a.status().finished);
  a.tangle[hair[boundary]] = 0;
  const s = a.status();
  assert.ok(s.finished);
  assert.ok(s.checks.every(Boolean));
  assert.equal(s.percent, 100);
  assert.ok(!a.tangle.some(Boolean));
  assert.equal(a.status().percent, 100);
});

test("Guidance avoids blocked cells, even when residual suds trap water", () => {
  const a = wash();
  a.dirt.fill(0);
  a.tangle.fill(0);
  const edge = 180 * W + 92;
  for (let i = edge; i < edge + 1250; i++) {
    if (a.alpha[4 * i + 3] < 100) continue;
    a.foam[i] = 1;
    a.wet[i] = 255;
  }
  assert.equal(a.status().next, 0);
  assert.equal(a.target(edge, { next: 5 }), false);
  assert.ok(a.target(edge, a.status()));
  followHints(a);
});

test("Incremental paint is clipped and agrees with a full composite", () => {
  let frame,
    rectangle,
    uploads = 0;
  const getContext = () => ({
    drawImage() {},
    getImageData: (_, __, w, h) => bitmap(w, h),
    createImageData: bitmap,
    putImageData: ({ data }, dx, dy, x, y, width, height) => {
      frame = data.slice();
      rectangle = { x, y, width, height };
      uploads++;
    },
  });
  const { createWash } = new Function(
    "document",
    src + "\nreturn {createWash}",
  )({ createElement: () => ({ getContext }) });
  const a = createWash(0, { width: 400, height: 1100 });
  const dest = {
    width: 460,
    height: 1100,
    getContext: () => ({
      beginPath() {},
      save() {},
      restore() {},
      clip() {},
      rect() {},
      clearRect() {},
      drawImage() {},
    }),
  };
  a.kind[187 * W + 92] = 2;
  a.dirt[187 * W + 92] = 200;
  a.render(dest);
  assert.equal(rectangle.width, W);
  a.render(dest);
  assert.equal(uploads, 1);
  for (const [x, y, t] of [
    [92, 180, 1],
    [92, 187, 2],
    [92, 189, 0],
    [92, 33, 4],
    [90, 31, 0],
  ]) {
    const prev = frame;
    assert.ok(hit(a, y * W + x, t));
    a.render(dest);
    const next = frame;
    assert.ok(rectangle.width < W && rectangle.height < H);
    const box = rectangle;
    a.invalidate();
    a.render(dest);
    assert.deepEqual(next, frame);
    for (let i = 0; i < W * H; i++) {
      if (!a.alpha[i * 4 + 3]) assert.equal(frame[i * 4 + 3], 0);
      if (prev[i * 4 + 3] !== frame[i * 4 + 3])
        assert.ok(
          i % W >= box.x &&
            i % W < box.x + box.width &&
            Math.floor(i / W) >= box.y &&
            Math.floor(i / W) < box.y + box.height,
        );
    }
  }
  const i = a.dirt.findIndex(
    (v, i) => v > 200 && a.z[i] === 4 && a.kind[i] === 0,
  );
  assert.ok(i >= 0);
  let opacity = frame[4 * i + 3];
  for (let n = 0; n < 3; n++) {
    hit(a, i, 1);
    a.render(dest);
    const next = frame[4 * i + 3];
    assert.ok(
      opacity - next > 20,
      "each sponge pass should visibly lighten the mark",
    );
    opacity = next;
  }
  assert.equal(opacity, 0);
  for (const layer of [a.tangle, a.foam, a.dirt, a.wet]) layer.fill(0);
  a.invalidate();
  a.render(dest);
  assert.ok(!frame.some((v, i) => i % 4 === 3 && v));
});
test("Only highlighted cells of the advertised stain and zone suffice, in step order", () => {
  for (let id = 0; id < 9; id++) {
    const a = wash(id),
      order = [];
    let s = a.status();
    // A stray rinse on clothing can add the towel step during play.
    for (let pass = 0; pass < 120 && !s.finished; pass++) {
      if (order.at(-1) !== s.next) order.push(s.next);
      let moved = false;
      for (let i = 0; i < a.z.length; i++) {
        if (a.z[i] === s.zone && a.kind[i] === s.stain && a.target(i, s)) {
          assert.equal(hit(a, i, s.next), true);
          moved = true;
        }
      }
      assert.ok(moved);
      s = a.status();
    }
    assert.equal(s.percent, 100);
    assert.deepEqual(order, s.steps);
  }
});
