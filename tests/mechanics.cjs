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
