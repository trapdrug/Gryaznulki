// Сетка состояния в координатах спрайта. Цвет и альфа силуэта берутся с оригинала.
const W = 184,
  H = 440,
  N = W * H;
const colors = [
  [121, 74, 44],
  [26, 18, 29],
  [194, 55, 121],
  [169, 147, 141],
  [102, 121, 52],
  [167, 42, 71],
];
const names = ["Лика", "Ася", "Рина", "Мора", "Кира", "Злата", "Ника", "Яна"];
const special = [2, 4, 1, 5, 2, 4, 5, 1];
const tasks = [
  "Оттереть грязь",
  "Удалить масло",
  "Счистить краску",
  "Убрать пыль",
  "Счистить траву",
  "Смыть косметику",
];
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function rng(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function field(random, size) {
  const stride = Math.ceil(W / size) + 1;
  const a = Float32Array.from(
    { length: stride * (Math.ceil(H / size) + 1) },
    random,
  );
  return (x, y) => {
    x /= size;
    y /= size;
    let i = Math.floor(x) + Math.floor(y) * stride,
      u = x % 1,
      v = y % 1;
    return (
      (a[i] * (1 - u) + a[i + 1] * u) * (1 - v) +
      (a[i + stride] * (1 - u) + a[i + stride + 1] * u) * v
    );
  };
}
const byte = () => new Uint8Array(N);
// 0 волосы, 1 лицо, 2 корпус, 3 руки, 4 ноги, 5 обувь
function zone(id, x, y) {
  const [cx, cy, r, bottom, shoe] = geometry[id];
  // Хвост Киры спускается по левому краю, у Златы две длинные косы.
  if (id === 4 && y < 158 && x < 82 - y * 0.265) return 0;
  if (id === 6 && y < 63 && x < 107 - y * 0.36) return 0;
  if (((x - cx) / r) ** 2 + ((y - cy) / (r * 1.1)) ** 2 < 1) return 1;
  if (
    y < cy + r * 1.15 ||
    (y < bottom && Math.abs(x - cx) < r * 1.75 && Math.abs(x - cx) > r * 0.8)
  )
    return 0;
  if (y >= shoe) return 5;
  if (y > 118 && y < 250 && Math.abs(x - 92) > 40) return 3;
  return y < 236 ? 2 : 4;
}
function createWash(id, img) {
  const base = canvas(460, 1100),
    b = base.getContext("2d");
  const s = Math.min(450 / img.width, 1080 / img.height);
  b.drawImage(
    img,
    (460 - s * img.width) / 2,
    (1100 - s * img.height) / 2,
    s * img.width,
    s * img.height,
  );
  const layer = canvas(W, H),
    g = layer.getContext("2d", { willReadFrequently: true });
  g.drawImage(base, 0, 0, W, H);
  const alpha = g.getImageData(0, 0, W, H).data,
    pixels = g.createImageData(W, H);
  const z = byte(),
    kind = byte(),
    dirt = byte(),
    foam = byte(),
    wet = byte(),
    tangle = byte(),
    grain = byte();
  // The surface detail is deterministic and computed just once per sprite.
  const crust = byte(),
    strands = byte(),
    shine = byte();
  const random = rng(521 + id * 563),
    big = field(random, 20),
    small = field(random, 5),
    fine = field(random, 2);
  const spots = [
    [68 + random() * 48, 143 + random() * 54, special[id], 22],
    [94, 295 + random() * 33, 3, 26],
  ];
  for (let j = 0; j < id + 2; j++)
    spots.push([
      53 + random() * 78,
      103 + random() * 311,
      [0, 3, special[id], 4, 1, 2][j % 6],
      9 + random() * 12,
    ]);
  const [cx, cy, faceR] = geometry[id];
  if (special[id] === 5)
    spots.push([
      cx + (id % 2 ? 1 : -1) * faceR * 0.35,
      cy + faceR * 0.45,
      5,
      faceR * 0.63,
    ]);
  const splashes = spots.map(([x, y, t, r]) => {
    const angle = (random() - 0.5) * 0.95;
    return { x, y, t, r, s: Math.sin(angle), c: Math.cos(angle) };
  });
  const initial = new Float64Array(6);
  for (let i = 0; i < N; i++) {
    if (alpha[i * 4 + 3] < 100) continue;
    let x = i % W,
      y = (i / W) | 0,
      area = (z[i] = zone(id, x, y)),
      v = random();
    const wide = big(x, y),
      mid = small(x, y),
      chip = fine(x, y);
    // Patches of dried mud with scattered droplets and a lighter granular edge.
    let m = 0.46 * wide + 0.35 * mid + 0.15 * chip + 0.04 * v;
    let amount =
      Math.max(0, Math.min(255, (m - 0.445) * 1720)) +
      22 * Math.max(0, wide - 0.25);
    if (v > 0.962 && m > 0.32) amount += 160;
    if (area === 1) {
      const cheek = (x - cx) / faceR + (id % 2 ? -0.43 : 0.43),
        row = (y - cy) / faceR;
      const splash =
        (0.38 -
          cheek * cheek -
          (row - 0.22) ** 2 +
          (chip - 0.5) * 0.49 +
          (mid - 0.5) * 0.5) *
        720;
      const eyes = Math.min(1, Math.abs(row + 0.14) * 3.2);
      amount = Math.max(amount, splash) * (0.24 + 0.76 * eyes);
    }
    grain[i] = random() * 255;
    if (area === 0) {
      tangle[i] = 255;
      // Loops of uneven strands cross the underlying painted hair until combed.
      const phase = x + Math.sin(y * 0.19 + wide * 9) * 3.2 + mid * 3;
      const curve =
        Math.sin(phase * 1.1 + y * 0.26) +
        0.53 * Math.sin(x * 0.48 - y * 0.42 + wide * 12);
      strands[i] = Math.round(255 * Math.exp(-curve * curve * 5));
      amount = amount * 0.71 + 48;
    }
    let type = 0;
    if (area !== 0)
      for (const { x: a, y: b, t, r, s, c } of splashes) {
        if (Math.abs(x - a) > 2 * r || Math.abs(y - b) > 2 * r) continue;
        let u = ((x - a) * c + (y - b) * s) / r,
          q = ((y - b) * c - (x - a) * s) / r;
        // Lipstick smears and grass streaks have a direction, unlike dust.
        if (t === 5) {
          q = (q + 0.16 * u * u) * 2.65;
          u *= 0.8;
        }
        if (t === 4) {
          u = u * 1.33 + 0.13 * Math.sin(y * 0.3);
          q *= 0.8;
        }
        const edge =
          1 - u * u - q * q + (mid - 0.5) * 1.13 + (chip - 0.5) * 0.72;
        if (edge < 0 && !(edge > -0.94 && v > 0.955)) continue;
        type = t;
        const strength =
          t === 5
            ? 0.77 + 0.22 * Math.sin(q * 16)
            : t === 4
              ? 0.8 + 0.18 * Math.sin(u * 48)
              : 1;
        amount = (edge < 0 ? 156 : Math.min(255, 154 + edge * 220)) * strength;
        if (t === 1)
          shine[i] = Math.round(
            165 * Math.exp(-((edge - 0.19) ** 2) * 44) +
              76 * Math.max(0, mid - 0.3),
          );
      }
    kind[i] = type;
    crust[i] = Math.round(255 * (0.41 * mid + 0.39 * chip + 0.2 * v));
    dirt[i] = Math.max(0, Math.min(255, Math.round(amount)));
    initial[type] += dirt[i];
  }
  function paint() {
    const d = pixels.data;
    for (let i = 0; i < N; i++) {
      const j = i * 4,
        t = kind[i],
        n = grain[i],
        f = foam[i] / 255,
        w = wet[i] / 255,
        k = dirt[i] / 255;
      let a = k * (t === 0 ? 0.68 : t === 3 ? 0.5 : 0.84),
        color = colors[t],
        light = (crust[i] - 129) * 0.35 + (n - 120) * 0.095;
      let r = color[0] + light,
        h = color[1] + light,
        l = color[2] + light;
      if (t === 1) {
        const glint = shine[i];
        r = 20 + glint * 0.56;
        h = 15 + glint * 0.46;
        l = 24 + glint * 0.66;
      } else if (t === 0 && dirt[i] && dirt[i] < 145) {
        r += 28;
        h += 19;
        l += 9;
      }
      if (tangle[i]) {
        const o = 0.12 + strands[i] * 0.002;
        const strand = alpha[j] + alpha[j + 1] + alpha[j + 2] > 320 ? 36 : 116;
        a = a * (1 - o) + o;
        r = r * (1 - o / a) + ((strand + 10) * o) / a;
        h = h * (1 - o / a) + ((strand - 7) * o) / a;
        l = l * (1 - o / a) + ((strand + 8) * o) / a;
      }
      if (w) {
        let o = w * (n > 247 ? 0.77 : 0.32);
        a = a * (1 - o) + o;
        let v = n > 247 ? 200 : 17;
        r = r * (1 - o / a) + (v * o) / a;
        h = h * (1 - o / a) + ((v + 23) * o) / a;
        l = l * (1 - o / a) + ((v + 55) * o) / a;
      }
      if (f) {
        let o = f * (0.62 + n * 0.00138);
        a = a * (1 - o) + o;
        const v = 190 + n * 0.25;
        r = r * (1 - o / a) + (v * o) / a;
        h = h * (1 - o / a) + ((v - 6) * o) / a;
        l = l * (1 - o / a) + ((v + 9) * o) / a;
      }
      d[j] = r;
      d[j + 1] = h;
      d[j + 2] = l;
      d[j + 3] = a * alpha[j + 3];
    }
    g.putImageData(pixels, 0, 0);
  }
  function render(target) {
    paint();
    const ctx = target.getContext("2d");
    ctx.clearRect(0, 0, target.width, target.height);
    for (const src of [base, layer])
      ctx.drawImage(src, 0, 0, target.width, target.height);
  }
  const radius = [28, 25, 26, 21, 24, 32, 31, 23];
  function stroke(x, y, tool) {
    let r = radius[tool];
    for (
      let j = Math.max(0, Math.floor(y - r));
      j <= Math.min(H - 1, y + r);
      j++
    )
      for (
        let k = Math.max(0, Math.floor(x - r));
        k <= Math.min(W - 1, x + r);
        k++
      ) {
        let i = j * W + k;
        if (alpha[i * 4 + 3] < 100) continue;
        let strength = Math.min(
          1,
          (1 - ((x - k) ** 2 + (y - j) ** 2) / r ** 2) * 1.6,
        );
        if (strength <= 0) continue;
        let power = Math.ceil((strength * 112) / (1 + id * 0.085)),
          hair = z[i] === 0,
          t = kind[i];
        const remove = (map, amount) =>
          (map[i] = Math.max(0, map[i] - Math.ceil(amount)));
        switch (tool) {
          case 0:
            if (dirt[i] || foam[i] || wet[i])
              wet[i] = Math.max(wet[i], strength * 255);
            if (
              !hair &&
              (t === 3 ||
                (t === 0 && dirt[i] < 155) ||
                (t === 1 && foam[i] > 0))
            )
              remove(dirt, power * 1.4);
            remove(foam, power);
            break;
          case 1:
            if (!hair && [0, 3, 5].includes(t))
              remove(dirt, power * (foam[i] ? 2 : 1));
            break;
          case 2:
            if (!hair && dirt[i]) foam[i] = Math.min(255, foam[i] + power * 2);
            break;
          case 3:
            if (!hair && (t === 0 || t === 4 || (t === 2 && foam[i])))
              remove(dirt, power * 1.3);
            break;
          case 4:
            if (hair && dirt[i]) {
              foam[i] = Math.min(255, foam[i] + power * 2);
              remove(dirt, power);
            }
            break;
          case 5:
            if (!hair && !foam[i]) remove(wet, power * 2);
            break;
          case 6:
            if (hair && !foam[i]) remove(wet, power * 1.5);
            break;
          case 7:
            if (hair && !dirt[i] && !wet[i] && !foam[i]) tangle[i] = 0;
            break;
        }
      }
  }
  const total = initial.reduce((a, b) => a + b);
  const hairTotal = tangle.reduce((a, b) => a + b);
  function status() {
    const left = new Float64Array(6),
      bare = new Float64Array(6);
    let hair = 0,
      water = 0,
      trapped = 0,
      soap = 0,
      knots = 0,
      headWet = 0,
      headFoam = 0,
      hairCount = 0,
      soapCount = 0,
      wetCount = 0;
    for (let i = 0; i < N; i++) {
      if (z[i] === 0) {
        hair += dirt[i];
        headWet += wet[i];
        headFoam += foam[i];
        if (dirt[i]) hairCount++;
        if (foam[i]) soapCount++;
        if (wet[i]) wetCount++;
      } else {
        left[kind[i]] += dirt[i];
        water += wet[i];
        if (foam[i]) trapped += wet[i];
        if (!foam[i]) bare[kind[i]] += dirt[i];
      }
      soap += foam[i];
      knots += tangle[i];
    }
    // Допуск на мелкие края силуэта, чтобы не требовать попиксельного поиска.
    const tol = total * 0.001;
    const clean = left.map((n, t) => +(n <= Math.min(tol, initial[t] * 0.025)));
    const limit = (hairTotal / 255) * 0.003,
      washed = hair <= tol && hairCount <= limit,
      rinsed = soap <= tol && soapCount <= limit,
      blown = headWet <= tol && wetCount <= limit,
      dry = water <= tol && blown && rinsed,
      styled = knots <= hairTotal * 0.012;
    const finished = clean.every(Boolean) && washed && dry && styled;
    const remain = (left.reduce((a, b) => a + b) + hair) / total;
    const percent = finished
      ? 100
      : Math.max(
          0,
          Math.min(
            99,
            Math.floor(
              90 * (1 - remain) +
                10 * (1 - knots / hairTotal) -
                Math.min(12, ((soap + headWet + water) * 20) / total),
            ),
          ),
        );
    const next =
      !clean[0] || !clean[3] || !clean[5]
        ? 1
        : (!clean[2] && bare[2] > 0) || (!clean[1] && bare[1] > 0)
          ? 2
          : !clean[2] || !clean[4]
            ? 3
            : !washed
              ? 4
              : !rinsed || !clean[1] || trapped > tol
                ? 0
                : water > tol
                  ? 5
                  : !blown
                    ? 6
                    : 7;
    return {
      percent,
      next,
      finished,
      checks: [
        !!clean[0],
        !!clean[special[id]],
        washed && headFoam <= tol && soapCount <= limit,
        clean.every(Boolean) && dry,
        finished,
      ],
    };
  }
  return {
    id,
    base,
    render,
    stroke,
    status,
    dirt,
    foam,
    wet,
    tangle,
    z,
    kind,
    alpha,
    radius,
  };
}
