/** Run with node tests/economy.cjs. No browser, test framework or npm install required. */
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const script = new vm.Script(
  fs.readFileSync(path.resolve(__dirname, "../economy.js"), "utf8") +
    ";economy",
);
const ids = [0, 1, 2, 3, 4, 5, 6, 7];
function memory() {
  const store = new Map();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}
function load(localStorage) {
  return script.runInNewContext({ localStorage, btoa, atob });
}
function checkQueue(e) {
  const { order, done } = e.profile;
  assert.deepEqual([...order].sort(), [...ids, 8]);
  assert.equal(order[8], 8);
  assert.deepEqual([...done], [...order.slice(0, done.length)]);
  assert.equal(e.current(), order[Math.min(done.length, 8)]);
}
function wash(id) {
  return {
    id,
    dirt: Uint8Array.of(0, 220, 0, 45, 0, 21),
    foam: Uint8Array.of(0, 0, 0, 24, 0, 91),
    wet: Uint8Array.of(0, 50, 0, 211, 0, 79),
    tangle: Uint8Array.of(0, 255, 0, 0, 0, 0),
    alpha: Uint8Array.from({ length: 24 }, (_, i) => (i % 8 === 7 ? 255 : 0)),
    z: Uint8Array.of(0, 0, 0, 2, 0, 5),
    dirty: false,
    invalidate() {
      this.dirty = true;
    },
  };
}
const layers = (w) => [w.dirt, w.foam, w.wet, w.tangle].flatMap((a) => [...a]);
function checkCycles() {
  const storage = memory();
  let e = load(storage);
  assert.equal(e.profile.version, 2);
  assert.equal(e.profile.coins, 0);
  assert.equal(e.buy("soap"), false);
  assert.equal(e.use("soap"), false);
  for (let cycle = 0; cycle < 30; cycle++) {
    const order = [...e.profile.order];
    checkQueue(e);
    assert.equal(e.profile.cycle, cycle);
    for (const [i, id] of order.entries()) {
      assert.equal(e.current(), id);
      assert.equal(e.resetCycle(), false);
      assert.equal(e.finish(order[(i + 1) % 9]), 0);
      assert.equal(e.finish(id), i === 8 ? 200 : 50);
      assert.equal(e.finish(id), 0);
      assert.equal(e.advance(), order[Math.min(i + 1, 8)]);
      e = load(storage);
      checkQueue(e);
      assert.deepEqual([...e.profile.order], order);
      assert.equal(e.finish(id), 0);
      assert.equal(
        e.profile.coins,
        cycle * 600 + (i === 8 ? 600 : 50 * (i + 1)),
      );
    }
    assert.equal(e.use("soap"), false);
    assert.equal(e.resetCycle(), true);
    assert.notEqual(e.current(), order[7]);
    assert.notDeepEqual([...e.profile.order], order);
    assert.equal(e.profile.done.length, 0);
  }
  assert.equal(e.profile.coins, 18000);
}
function checkCatalog() {
  const storage = memory();
  let e = load(storage);
  assert.deepEqual(
    Array.from(e.catalog.slice(0, 4), (x) => x.name),
    ["Клубничное мыло", "Густая пена", "Профи-шампунь", "Мягкое полотенце"],
  );
  assert.deepEqual(Object.fromEntries(e.catalog.map((x) => [x.id, x.price])), {
    soap: 15,
    foam: 20,
    shampoo: 25,
    towel: 20,
    pink: 100,
    goth: 150,
    violet: 200,
    neon: 300,
  });
  assert.equal(e.equip("tools", "pink"), false);
  assert.equal(e.equip("room", "default"), true);
  assert.equal(e.equip("coins", "default"), false);
  assert.equal(e.buy("toString"), false);
  assert.equal(e.use("__proto__"), false);
  for (let i = 0; i < 2; i++) {
    for (const id of e.profile.order) e.finish(id);
    e.resetCycle();
  }
  const guest = e.current();
  for (const entry of e.catalog) {
    const { id, price, type } = entry;
    const before = e.profile.coins;
    assert.equal(e.buy(id), true);
    assert.equal(e.profile.coins, before - price);
    if (type === "item") {
      assert.equal(e.buy(id), true);
      assert.equal(e.profile.stock[id], 2);
      assert.equal(e.use(id), true);
      assert.equal(e.use(id), false);
      assert.equal(e.profile.stock[id], 1);
      assert.equal(e.equip("tools", id), false);
    } else {
      assert.equal(e.buy(id), false);
      assert.equal(e.profile.coins, before - price);
      assert.equal(e.equip(type === "tools" ? "room" : "tools", id), false);
      assert.equal(e.equip(type, id), true);
      assert.equal(e.use(id), false);
      assert.equal(e.profile[type], id);
    }
  }
  assert.equal(e.profile.coins, 290);
  e.remember(wash(guest)); // restarting the same guest retains effects
  e = load(storage);
  assert.deepEqual([...e.profile.active], ["soap", "foam", "shampoo", "towel"]);
  assert.equal(e.profile.tools, "goth");
  assert.equal(e.profile.room, "neon");
  assert.equal(e.current(), guest);
  assert.equal(e.finish(guest), 50);
  assert.equal(e.profile.active.length, 0);
  assert.equal(e.use("foam"), true);
  assert.equal(e.profile.stock.foam, 0);
  for (const id of e.profile.order) e.finish(id);
  e.resetCycle();
  e = load(storage);
  assert.equal(e.use("foam"), false);
  assert.equal(e.profile.stock.soap, 1);
  assert.equal(e.profile.coins, 890);
  assert.equal(e.equip("tools", "default"), true);
  assert.equal(e.equip("room", "violet"), true);
}
function checkMigration() {
  const storage = memory();
  storage.setItem(
    "alt-1",
    JSON.stringify({ volume: false, guide: false, done: [0, 1, 2, 2, 10, -1] }),
  );
  const w = wash(3);
  const oldData = btoa(String.fromCharCode(...layers(w)));
  storage.setItem("wash2-3", oldData);
  storage.setItem("wash2-0", oldData);
  let e = load(storage);
  assert.equal(e.current(), 3);
  assert.equal(e.profile.coins, 150);
  assert.equal(e.profile.volume, false);
  assert.equal(e.profile.guide, false);
  assert.equal(storage.getItem("wash2-0"), null);
  const migrated = wash(3);
  migrated.dirt.fill(0);
  assert.equal(e.restore(migrated), true);
  assert.equal(migrated.dirty, true);
  assert.deepEqual(layers(w), layers(migrated));
  assert.equal(storage.getItem("wash2-3"), null);
  assert.ok(
    JSON.parse(storage.getItem("wash-current")).data.length < oldData.length,
  );
  e = load(storage);
  assert.equal(e.profile.coins, 150);
  const previous = wash(1);
  assert.equal(e.restore(previous), true);
  assert.ok(layers(previous).every((x) => x === 0));
  const other = wash(e.profile.order[4]);
  assert.equal(e.remember(other), false);
  assert.equal(e.restore(other), false);
  assert.equal(other.dirty, false);
  w.wet[1] = 7;
  assert.equal(e.remember(w), true);
  const next = wash(3);
  assert.equal(load(storage).restore(next), true);
  assert.deepEqual(layers(w), layers(next));
  const encoded = JSON.parse(storage.getItem("wash-current"));
  for (const mod of [
    { cycle: 99 },
    { id: 4 },
    { hash: encoded.hash + 1 },
    { data: "invalid!" },
    { data: "AAAA" },
  ]) {
    storage.setItem("wash-current", JSON.stringify({ ...encoded, ...mod }));
    const target = wash(3);
    const original = layers(target);
    assert.equal(e.restore(target), false);
    assert.deepEqual(layers(target), original);
  }
  e.finish(3);
  assert.equal(storage.getItem("wash-current"), null);
  const legacy = memory();
  legacy.setItem("alt-1", JSON.stringify({ done: ids }));
  assert.equal(load(legacy).profile.coins, 500);
  assert.equal(load(legacy).finish(7), 0);
  assert.equal(load(legacy).profile.coins, 500);
  const first = memory();
  first.setItem("wash2-0", oldData);
  assert.equal(load(first).current(), 0);
}
function checkResilience() {
  const invalid = memory();
  invalid.setItem("alt-2", "{");
  invalid.setItem("alt-1", "null");
  checkQueue(load(invalid));
  invalid.setItem(
    "alt-2",
    JSON.stringify({
      version: 2,
      coins: -15,
      order: [4, 4, 80],
      stock: { foam: -1 },
      owned: [2, "soap"],
      tools: "goth",
      active: [1, "pink"],
    }),
  );
  const patched = load(invalid);
  checkQueue(patched);
  assert.equal(patched.profile.coins, 0);
  assert.equal(patched.profile.stock.foam, 0);
  assert.equal(patched.profile.tools, "default");
  assert.equal(patched.profile.active.length, 0);
  function denied() {
    throw new Error("storage disabled");
  }
  for (const broken of [
    undefined,
    { getItem: denied, setItem: denied, removeItem: denied },
    { ...memory(), setItem: denied },
  ]) {
    const e = load(broken);
    checkQueue(e);
    assert.equal(e.save(), false);
    assert.equal(e.remember(wash(e.current())), false);
    assert.equal(e.finish(e.current()), 50);
    assert.equal(e.buy("shampoo"), true);
    assert.equal(e.use("shampoo"), true);
  }
}
// Force Fisher-Yates to return 0..7, then 1,0,2..7, and cover both
// rejection conditions without relying on a lucky random draw.
function checkSwap() {
  const swapped = [1, 0, ...ids.slice(2)];
  for (const candidate of [ids, swapped]) {
    for (const previous of [candidate, [...candidate.slice(1), candidate[0]]]) {
      const localStorage = memory();
      localStorage.setItem(
        "alt-2",
        JSON.stringify({
          version: 2,
          order: previous,
          done: [...previous, 8],
          coins: 500,
        }),
      );
      const math = Object.create(Math);
      let step = 0;
      math.random = () => (++step === 7 && candidate === swapped ? 0 : 0.999);
      const e = script.runInNewContext({
        localStorage,
        btoa,
        atob,
        Math: math,
      });
      assert.equal(e.resetCycle(), true);
      assert.deepEqual(
        [...e.profile.order],
        [...(candidate === ids ? swapped : ids), 8],
      );
      assert.notEqual(e.current(), previous[7]);
      assert.notDeepEqual([...e.profile.order], [...previous, 8]);
      checkQueue(e);
    }
  }
}
function checkRewards() {
  const store = memory();
  let e = load(store);
  const id = e.current();
  assert.equal(e.finish(8), 0);
  assert.equal(e.award(8, 80, 10, 3, true), 0);
  assert.equal(e.award(id, 24, 0, 0, false), 0);
  assert.equal(e.award(id, 25, 5, 1, false), 6);
  e = load(store);
  assert.equal(e.award(id, 25, 5, 1, false), 0);
  assert.equal(e.award(id, 50, 10, 3, true), 17);
  assert.equal(e.award(id, 75, 1, 3, false), 5);
  assert.equal(e.award(id, 100, 10, 3, true), 0);
  assert.equal(e.profile.coins, 28);
  assert.equal(e.finish(id), 50);
  e = load(store);
  assert.equal(e.profile.record, 10);
  assert.deepEqual([...e.profile.stars], [id]);
  assert.equal(e.profile.progress.milestones, 0);
  assert.equal(e.profile.coins, 78);
  store.setItem(
    "alt-2",
    JSON.stringify({ version: 2, done: [8, 2, 2, 3], order: [8, 2, 6] }),
  );
  e = load(store);
  checkQueue(e);
  assert.equal(e.current(), 6);
  assert.equal(e.finish(8), 0);
  store.setItem(
    "alt-2",
    JSON.stringify({
      version: 2,
      done: ids,
      coins: 500,
      order: ids,
      stock: { soap: 2 },
    }),
  );
  e = load(store);
  assert.equal(e.current(), 8);
  assert.equal(e.resetCycle(), false);
  assert.equal(e.use("soap"), true);
  assert.equal(load(store).profile.active[0], "soap");
  assert.equal(e.finish(8), 200);
  assert.equal(e.profile.coins, 700);
}
checkRewards();
checkCycles();
checkSwap();
checkCatalog();
checkMigration();
checkResilience();
console.log(
  "Passed: 30 cycles, unique payouts, store, migration, masks and storage failures.",
);
