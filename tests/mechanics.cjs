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
const wash = (id = 0) => createWash(id, { width: 400, height: 1100 });
const hit = (a, i, tool, n = 1) => {
  for (let j = 0; j < n; j++) a.stroke(i % W, Math.floor(i / W), tool);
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
          Math.hypot((j % W) - (i % W), Math.floor(j / W) - Math.floor(i / W)) <
            a.radius[1],
        );
        assert.notEqual(a.z[j], 0);
      }
    }
    hit(a, i, 1, 5);
    assert.equal(a.dirt[i], z ? 0 : before[i]);
  }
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
    const a = wash(),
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
    hit(a, i, tool, 5);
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
  for (let n = 0; n < 20; n++) {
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
    for (let y = 4; y < H; y += 14)
      for (let x = 7; x < W; x += 10) a.stroke(x, y, s.next);
  }
  assert.fail("Hints could not complete the wash: " + tools.join(","));
}

for (let id = 0; id < 8; id++) {
  test("Hints reach 100% on level " + (id + 1), () => {
    const a = wash(id);
    assert.equal(a.status().percent, 0);
    assert.ok(a.kind.includes(special[id]));
    assert.ok(!a.status().checks.some(Boolean));
    followHints(a);
  });
}

for (const layer of ["dirt", "wet", "foam"]) {
  test(
    "Hints recover from faint traces of " + layer + " on tangled hair",
    () => {
      const a = wash();
      a.dirt.fill(0);
      let remaining = 200;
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
  assert.equal(a.stroke(92, 120, 1), true);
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

test("Boosts alter only the intended tool and foam gains area, not diameter", () => {
  for (const [tool, name, multiplier] of [
    [1, "soap", 1.3],
    [4, "shampoo", 1.4],
    [5, "towel", 1.35],
  ]) {
    const a = wash(7),
      i = at(a, tool === 4 ? 0 : 2),
      map = tool === 5 ? a.wet : a.dirt;
    a.kind[i] = 0;
    map[i] = 255;
    a.stroke(i % W, Math.floor(i / W), tool, ["foam"]);
    const plain = 255 - map[i];
    assert.ok(plain > 0);
    map[i] = 255;
    a.stroke(i % W, Math.floor(i / W), tool, [name]);
    assert.ok(Math.abs((255 - map[i]) / plain - multiplier) < 0.02);
  }
  const a = wash();
  assert.ok(
    Math.abs((a.toolRadius(2, ["foam"]) / a.radius[2]) ** 2 - 1.25) < 1e-8,
  );
  const i = 180 * W + 119;
  a.dirt[i] = 255;
  a.stroke(92, 180, 2);
  assert.equal(a.foam[i], 0);
  a.stroke(92, 180, 2, ["foam"]);
  assert.ok(a.foam[i] > 0);
});

test("Guidance avoids blocked cells, even when residual suds trap water", () => {
  const a = wash();
  a.dirt.fill(0);
  a.tangle.fill(0);
  const edge = 180 * W + 92;
  for (let i = edge; i < edge + 50; i++) {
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
    assert.ok(a.stroke(x, y, t));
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
  for (const layer of [a.tangle, a.foam, a.dirt, a.wet]) layer.fill(0);
  a.invalidate();
  a.render(dest);
  assert.ok(!frame.some((v, i) => i % 4 === 3 && v));
});
test("Only highlighted cells of the advertised stain and zone suffice, in step order", () => {
  for (let id = 0; id < 8; id++) {
    const a = wash(id),
      order = [];
    let s = a.status();
    // A stray rinse on clothing can add the towel step during play.
    for (let pass = 0; pass < 70 && !s.finished; pass++) {
      if (order.at(-1) !== s.next) order.push(s.next);
      let moved = false;
      for (let i = 0; i < a.z.length; i++) {
        if (a.z[i] === s.zone && a.kind[i] === s.stain && a.target(i, s)) {
          assert.equal(a.stroke(i % W, Math.floor(i / W), s.next), true);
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
