// Browser script. The profile is independent of the canvas and image loader.
function createEconomy() {
  const PROFILE = "alt-2",
    MASK = "wash-current";
  const ids = [0, 1, 2, 3, 4, 5, 6, 7];
  const catalog = [
    {
      id: "soap",
      type: "item",
      name: "Клубничное мыло",
      price: 15,
      description: "Полоса очистки губкой шире на 30%.",
    },
    {
      id: "foam",
      type: "item",
      name: "Густая пена",
      price: 20,
      description: "Пена покрывает на 25% больше площади.",
    },
    {
      id: "shampoo",
      type: "item",
      name: "Профи-шампунь",
      price: 25,
      description: "Полоса нанесения шире на 40%.",
    },
    {
      id: "towel",
      type: "item",
      name: "Мягкое полотенце",
      price: 20,
      description: "Полотенце вытирает на 35% шире.",
    },
    {
      id: "pink",
      type: "tools",
      name: "Пыльная роза",
      price: 100,
      description: "Розовый набор инструментов.",
    },
    {
      id: "goth",
      type: "tools",
      name: "Готика",
      price: 150,
      description: "Тёмный набор инструментов.",
    },
    {
      id: "violet",
      type: "room",
      name: "Фиолетовый сумрак",
      price: 200,
      description: "Мягкий фиолетовый свет в мойке.",
    },
    {
      id: "neon",
      type: "room",
      name: "Ночной неон",
      price: 300,
      description: "Неоновое освещение мойки.",
    },
  ];
  const byId = (id) => catalog.find((entry) => entry.id === id);
  const items = catalog.filter((entry) => entry.type === "item");
  const distinct = (value) => (Array.isArray(value) ? [...new Set(value)] : []);
  const validIds = (value) => distinct(value).filter((id) => ids.includes(id));
  const count = (value) =>
    Number.isSafeInteger(value) && value >= 0 ? value : 0;
  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  function json(key) {
    try {
      return JSON.parse(read(key));
    } catch {
      return null;
    }
  }
  function write(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* Storage may be disabled. */
    }
  }
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  const stored = json(PROFILE);
  const modern = stored?.version === 2;
  const legacy = modern ? null : json("alt-1");
  const old = modern ? stored : {};
  const source = modern ? stored : legacy;
  const done = validIds(source?.done);
  // Only a complete set of ordinary guests can unlock the last slot.
  if (done.length === 8 && modern && old.done.includes(8)) done.push(8);
  const tail = validIds(old.order).filter((id) => !done.includes(id));
  const missing = ids.filter((id) => !done.includes(id) && !tail.includes(id));
  // Older saves used natural order. Preserve the active guest and shuffle only
  // those still waiting. A partial first wash may exist without any settings.
  if (!modern && missing.length && (legacy || read("wash2-" + missing[0]))) {
    tail.push(missing.shift());
  }
  const owned = distinct(old.owned).filter((id) =>
    ["tools", "room"].includes(byId(id)?.type),
  );
  const selectedStyle = (type) =>
    owned.includes(old[type]) && byId(old[type]).type === type
      ? old[type]
      : "default";
  const profile = {
    version: 2,
    volume: source?.volume !== false,
    music: Number.isFinite(old.music)
      ? Math.max(0, Math.min(1, old.music))
      : source?.volume === false
        ? 0
        : 0.35,
    guide: source?.guide !== false,
    cycle: count(old.cycle),
    order: done.slice(0, 8).concat(tail, shuffle(missing), 8),
    done,
    stars: distinct(old.stars).filter((id) => done.includes(id)),
    record: count(old.record),
    progress: {
      milestones: Math.min(3, count(old.progress?.milestones)),
      comboCoins: count(old.progress?.comboCoins),
      best: count(old.progress?.best),
      star: old.progress?.star === true,
    },
    coins: modern
      ? count(old.coins)
      : 50 * done.length + (done.length === 8 ? 100 : 0),
    owned,
    stock: Object.fromEntries(
      items.map(({ id }) => [id, count(old.stock?.[id])]),
    ),
    active:
      done.length === 9
        ? []
        : distinct(old.active).filter((id) => byId(id)?.type === "item"),
    tools: selectedStyle("tools"),
    room: selectedStyle("room"),
  };
  function current() {
    return profile.order[Math.min(8, profile.done.length)];
  }
  function save() {
    return write(PROFILE, profile);
  }
  const oldMask = (id) => "wash2-" + id;
  // Do not discard any old progress before the new profile is durable.
  if (save()) {
    remove("alt-1");
    for (const id of ids)
      if (profile.cycle || id !== current() || done.includes(id))
        remove(oldMask(id));
  }

  function buy(id) {
    const entry = byId(id);
    if (!entry || profile.coins < entry.price || profile.owned.includes(id))
      return false;
    profile.coins -= entry.price;
    if (entry.type === "item") profile.stock[id]++;
    else profile.owned.push(id);
    save();
    return true;
  }
  function use(id) {
    if (
      byId(id)?.type !== "item" ||
      profile.done.length === 9 ||
      !profile.stock[id] ||
      profile.active.includes(id)
    )
      return false;
    profile.stock[id]--;
    profile.active.push(id);
    save();
    return true;
  }
  function equip(type, id) {
    if (type !== "tools" && type !== "room") return false;
    if (
      id !== "default" &&
      (!profile.owned.includes(id) || byId(id)?.type !== type)
    )
      return false;
    profile[type] = id;
    save();
    return true;
  }
  // Checkpoints and high-water marks survive retries. The same work never
  // pays twice, even if a tab is closed before the next mask is written.
  function award(id, percent, combo, earned, star) {
    if (current() !== id || profile.done.includes(id)) return 0;
    const p = profile.progress;
    const milestones = Math.min(3, Math.floor(percent / 25));
    const bonus =
      5 * Math.max(0, milestones - p.milestones) +
      Math.max(0, earned - p.comboCoins) +
      (star && !p.star ? 10 : 0);
    if (!bonus && combo <= p.best) return 0;
    p.milestones = Math.max(p.milestones, milestones);
    p.comboCoins = Math.max(p.comboCoins, earned);
    p.best = Math.max(p.best, combo);
    p.star ||= star;
    profile.record = Math.max(profile.record, combo);
    profile.coins += bonus;
    save();
    return bonus;
  }
  function finish(id) {
    if (current() !== id || profile.done.includes(id)) return 0;
    profile.done.push(id);
    const prize = id === 8 ? 200 : 50;
    profile.coins += prize;
    if (profile.progress.star) profile.stars.push(id);
    profile.progress = { milestones: 0, comboCoins: 0, best: 0, star: false };
    profile.active.length = 0;
    // The payout and its receipt (done) live in a single localStorage entry.
    if (save()) {
      remove(MASK);
      remove(oldMask(id));
    }
    return prize;
  }
  function resetCycle() {
    if (profile.done.length !== 9) return false;
    const last = profile.order[7];
    const order = shuffle(ids.slice());
    if (order[0] === last || order.every((v, i) => v === profile.order[i])) {
      [order[0], order[1]] = [order[1], order[0]];
    }
    profile.order = order.concat(8);
    profile.done.length = 0;
    profile.stars.length = 0;
    profile.active.length = 0;
    profile.cycle++;
    if (save()) remove(MASK);
    return true;
  }

  // Pack visible pixels only. Record a silhouette fingerprint so an asset
  // change cannot shift one guest's packed pixels onto unrelated body parts.
  const layers = (w) => [w.dirt, w.foam, w.wet, w.tangle];
  function silhouette(w) {
    const indices = new Uint32Array(w.dirt.length);
    let len = 0,
      hash = 2166136261;
    for (let i = 0; i < indices.length; i++) {
      if (w.alpha[4 * i + 3] < 100) continue;
      indices[len++] = i;
      hash = Math.imul(hash ^ i, 16777619);
    }
    return { hash, pixels: indices.subarray(0, len) };
  }
  function maskLevel(id, level) {
    const mask = json(MASK);
    if (mask?.id === id && mask.cycle === profile.cycle)
      return mask.level === undefined || mask.level === -1 ? -1 : level;
    return !profile.cycle && read(oldMask(id)) ? -1 : level;
  }
  function remember(w) {
    if (w.id !== current() || profile.done.includes(w.id)) return false;
    try {
      const { pixels, hash } = silhouette(w);
      const packed = new Uint8Array(pixels.length * 4);
      let offset = 0;
      for (const layer of layers(w))
        for (const i of pixels) packed[offset++] = layer[i];
      let raw = "";
      for (let i = 0; i < packed.length; i += 8192)
        raw += String.fromCharCode(...packed.subarray(i, i + 8192));
      if (
        !write(MASK, {
          cycle: profile.cycle,
          id: w.id,
          level: w.level,
          comboCoins: w.comboCoins,
          hash,
          peaks: w.peaks,
          data: btoa(raw),
        })
      )
        return false;
      remove(oldMask(w.id));
      return true;
    } catch {
      return false;
    }
  }
  function restore(w) {
    const maps = layers(w);
    if (profile.done.includes(w.id)) {
      for (const layer of maps) layer.fill(0);
      w.invalidate?.();
      return true;
    }
    if (w.id !== current()) return false;
    const mask = json(MASK);
    const { pixels, hash } = silhouette(w);
    const packed =
      mask?.id === w.id && mask.cycle === profile.cycle && mask.hash === hash;
    const data = packed
      ? mask.data
      : profile.cycle === 0 && read(oldMask(w.id));
    if (!data || typeof data !== "string") return false;
    let raw;
    try {
      raw = atob(data);
    } catch {
      return false;
    }
    const stride = packed ? pixels.length : w.dirt.length;
    if (raw.length !== stride * 4) return false;
    if (packed) w.comboCoins = count(mask.comboCoins);
    for (let j = 0; j < 4; j++) {
      maps[j].fill(0);
      for (let k = 0; k < pixels.length; k++) {
        const i = pixels[k];
        if (j === 3 && w.z[i] !== 0) continue;
        maps[j][i] = raw.charCodeAt(stride * j + (packed ? k : i));
      }
    }
    if (packed && w.peaks && Array.isArray(mask.peaks)) {
      for (const i of [0, 5, 6]) {
        w.peaks[i] = Math.max(
          w.peaks[i],
          Math.min(510 * w.dirt.length, count(mask.peaks[i])),
        );
      }
    }
    w.invalidate?.();
    if (!packed) remember(w);
    return true;
  }
  return {
    profile,
    catalog,
    buy,
    use,
    equip,
    save,
    award,
    maskLevel,
    finish,
    advance: current,
    resetCycle,
    current,
    remember,
    restore,
  };
}
const economy = createEconomy();
