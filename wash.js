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
const names = [
  "Лика",
  "Ася",
  "Рина",
  "Мора",
  "Кира",
  "Злата",
  "Ника",
  "Яна",
  "Луна",
];
const special = [2, 4, 1, 5, 2, 4, 5, 1, 2];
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
function surfaceMap(id) {
  const shape = contours[id],
    z = byte();
  z.fill(2);
  function fill(points, zone) {
    // Scan-convert the hand traced outlines once, independent of screen scale.
    for (let y = 0; y < H; y++) {
      const scan = y + 0.5,
        crossings = [];
      for (let a = 0, b = points.length - 2; a < points.length; b = a, a += 2) {
        const y1 = points[a + 1],
          y2 = points[b + 1];
        if (y1 > scan === y2 > scan) continue;
        crossings.push(
          points[a] + ((scan - y1) * (points[b] - points[a])) / (y2 - y1),
        );
      }
      crossings.sort((a, b) => a - b);
      for (let i = 0; i < crossings.length; i += 2)
        z.fill(
          zone,
          y * W + Math.round(crossings[i]),
          y * W + Math.round(crossings[i + 1]),
        );
    }
  }
  fill([...shape.hem, W, H, 0, H], 4);
  fill([...shape.boots, W, H, 0, H], 5);
  for (const [side, x] of [
    [shape.armL, 0],
    [shape.armR, W],
  ])
    fill([x, side[1], ...side, x, side.at(-1)], 3);
  for (const outline of shape.hair) fill(outline, 0);
  fill(shape.face, 1);
  return z;
}
const all = { x: 0, y: 0, right: W, bottom: H };
// Separable binomial blur with support of two mask cells. Logical tool masks
// and counters never sample neighbouring zones. Only the overlay is softened.
function feather(src, dest, tmp, box = all) {
  const { x, y, right, bottom } = box;
  for (let row = Math.max(y - 2, 0); row < Math.min(H, bottom + 2); row++) {
    for (let i = row * W + x, stop = row * W + right; i < stop; i++) {
      const a = i % W;
      tmp[i] =
        ((a >= 2 ? src[i - 2] : 0) +
          4 * (a ? src[i - 1] : 0) +
          6 * src[i] +
          4 * (a < W - 1 ? src[i + 1] : 0) +
          (a < W - 2 ? src[i + 2] : 0) +
          8) >>
        4;
    }
  }
  for (let row = y; row < bottom; row++)
    for (let i = row * W + x, stop = row * W + right; i < stop; i++)
      dest[i] =
        ((row >= 2 ? tmp[i - W * 2] : 0) +
          4 * (row ? tmp[i - W] : 0) +
          6 * tmp[i] +
          4 * (row < H - 1 ? tmp[i + W] : 0) +
          (row < H - 2 ? tmp[i + 2 * W] : 0) +
          8) >>
        4;
}
// Old saves only store intensities. Recreate their original stain types and
// noise by consuming the exact same sequence of random numbers as version 2.
function legacySpots(id, random) {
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
  return spots;
}

function levelSpots(id, level, alpha, z) {
  const random = rng(3012 + id * 457);
  const visible = [];
  for (let i = 0; i < N; i++)
    if (alpha[i * 4 + 3] >= 100 && z[i] > 1) visible.push(i);
  const [cx, cy, r] = geometry[id];
  const spots =
    special[id] === 5 ? [[cx - r * 0.35, cy + r * 0.45, 5, r * 0.63]] : [];
  // Spread the new marks over the actual silhouette. Add two resistant
  // patches per level, with another five in the shorter final silhouette.
  const types = [special[id], 3, 0, 3];
  const count = 4 + level * 2 + (level === 8 ? 5 : 0);
  while (spots.length < count && visible.length) {
    let best = -1,
      x,
      y;
    for (let n = 0; n < 36; n++) {
      const i = visible[Math.floor(random() * visible.length)];
      const u = i % W,
        v = Math.floor(i / W);
      let distance = Infinity;
      for (const [a, b] of spots)
        distance = Math.min(distance, (a - u) ** 2 + (b - v) ** 2);
      if (distance > best) {
        best = distance;
        x = u;
        y = v;
      }
    }
    const j = spots.length;
    const type = types[j] ?? [4, 2, 1, 4, 1, 2][(j - 4) % 6];
    spots.push([x, y, type, 12 + random() * 5 + level * 0.4]);
  }
  if (level === 8 && special[id] !== 5)
    spots.unshift([cx - r * 0.35, cy + r * 0.45, 5, r * 0.63]);
  return spots.reverse();
}

function createWash(id, img, level = id, freePaint = false) {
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
  const z = surfaceMap(id),
    kind = byte(),
    dirt = byte(),
    foam = byte(),
    wet = byte(),
    tangle = byte(),
    grain = byte();
  const scratch = byte(),
    hairEdge = byte(),
    faceEdge = byte();
  feather(
    z.map((v) => (v === 0 ? 255 : 0)),
    hairEdge,
    scratch,
  );
  feather(
    z.map((v) => (v === 1 ? 255 : 0)),
    faceEdge,
    scratch,
  );
  // The surface detail is deterministic and computed just once per sprite.
  const crust = byte(),
    strands = byte(),
    shine = byte();
  const random = rng(521 + id * 563),
    big = field(random, 20),
    small = field(random, 5),
    fine = field(random, 2);
  const spots =
    level < 0 ? legacySpots(id, random) : levelSpots(id, level, alpha, z);
  const [cx, cy, faceR] = geometry[id];
  const splashes = spots.map(([x, y, t, r]) => {
    const angle = (random() - 0.5) * 0.95;
    return { x, y, t, r, s: Math.sin(angle), c: Math.cos(angle) };
  });
  const initial = new Float64Array(6);
  const initialZones = Array(6).fill(0);
  const threshold = level < 0 ? 0.445 : 0.49 - 0.013 * level;
  for (let i = 0; i < N; i++) {
    if (alpha[i * 4 + 3] < 100) continue;
    let x = i % W,
      y = (i / W) | 0,
      area = z[i],
      v = random();
    const wide = big(x, y),
      mid = small(x, y),
      chip = fine(x, y);
    // Patches of dried mud with scattered droplets and a lighter granular edge.
    let m = 0.46 * wide + 0.35 * mid + 0.15 * chip + 0.04 * v;
    let amount =
      Math.max(0, Math.min(255, (m - threshold) * 1720)) +
      22 * Math.max(0, wide - 0.25);
    if (v > 0.962 && m > 0.32) amount += 160;
    if (faceEdge[i]) {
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
      amount +=
        ((Math.max(amount, splash) * (0.24 + 0.76 * eyes) - amount) *
          faceEdge[i]) /
        255;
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
    }
    amount += ((48 - 0.29 * amount) * hairEdge[i]) / 255;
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
    dirt[i] =
      level >= 0 && amount < 24
        ? 0
        : Math.max(0, Math.min(255, Math.round(amount)));
    initial[type] += dirt[i];
    initialZones[area] += dirt[i];
  }
  if (freePaint) {
    kind.fill(0);
    dirt.fill(0);
    tangle.fill(0);
  }
  const original = dirt.slice(),
    baseline = byte(),
    softDirt = byte(),
    softFoam = byte(),
    softWet = byte(),
    softTangle = byte();
  feather(original, baseline, scratch);
  let dirty = all,
    lastTarget = null;
  function invalidate() {
    dirty = all;
    for (let i = 0; i < N; i++) {
      if (alpha[4 * i + 3] < 100) {
        dirt[i] = foam[i] = wet[i] = tangle[i] = 0;
      }
      if (z[i] !== 0) tangle[i] = 0;
    }
  }
  invalidate();
  function paint(box) {
    const d = pixels.data;
    feather(dirt, softDirt, scratch, box);
    feather(foam, softFoam, scratch, box);
    feather(wet, softWet, scratch, box);
    feather(tangle, softTangle, scratch, box);
    for (let y = box.y; y < box.bottom; y++)
      for (let i = y * W + box.x, stop = y * W + box.right; i < stop; i++) {
        if (alpha[4 * i + 3] < 100) continue;
        const j = i * 4,
          t = kind[i],
          n = grain[i],
          f = softFoam[i] / 255,
          w = softWet[i] / 255,
          k = freePaint
            ? softDirt[i] / 255
            : (0.44 * dirt[i] +
                0.56 *
                  original[i] *
                  Math.min(1, softDirt[i] / Math.max(1, baseline[i]))) /
              255;
        let a = k * (freePaint ? 0.93 : t === 0 ? 0.68 : t === 3 ? 0.5 : 0.84),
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
        if (softTangle[i] && hairEdge[i]) {
          const o =
            ((((0.08 + strands[i] * 0.0017) * softTangle[i]) / 255) *
              hairEdge[i]) /
            255;
          const strand =
            alpha[j] + alpha[j + 1] + alpha[j + 2] > 320 ? 36 : 116;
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
    g.putImageData(
      pixels,
      0,
      0,
      box.x,
      box.y,
      box.right - box.x,
      box.bottom - box.y,
    );
  }
  function render(target) {
    if (dirty) paint(dirty);
    const box = lastTarget === target ? dirty : all;
    dirty = null;
    if (!box) return;
    lastTarget = target;
    const sx = target.width / W,
      sy = target.height / H;
    const x = Math.max(0, Math.floor((box.x - 1) * sx)),
      y = Math.max(0, Math.floor((box.y - 1) * sy));
    const width = Math.min(target.width, Math.ceil((box.right + 1) * sx)) - x;
    const height =
      Math.min(target.height, Math.ceil((box.bottom + 1) * sy)) - y;
    const ctx = target.getContext("2d");
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    ctx.clearRect(x, y, width, height);
    for (const src of [base, layer])
      ctx.drawImage(src, 0, 0, target.width, target.height);
    ctx.restore();
  }
  const difficulty = level < 0 ? id : level;
  const radius = [16, 13, 15, 13, 13, 16, 16, 13].map(
    (r) => r - difficulty * 0.5,
  );
  const boostsByTool = [null, "soap", "foam", null, "shampoo", "towel"];
  const scales = [1, 1.3, Math.sqrt(1.25), 1, 1.4, 1.35, 1, 1];
  function toolRadius(tool, boosts = []) {
    return (
      radius[tool] * (boosts.includes(boostsByTool[tool]) ? scales[tool] : 1)
    );
  }

  // A single eligibility check is shared by the brush and the guide.
  function canUse(i, tool) {
    const hair = z[i] === 0,
      t = kind[i],
      d = dirt[i],
      f = foam[i],
      w = wet[i];
    switch (tool) {
      case 0:
        return f > 0 || (!hair && d > 0 && (t === 3 || (t === 0 && d < 155)));
      case 1:
        return d > 0 && !hair && (t === 0 || t === 3 || t === 5);
      case 2:
        return d > 0 && !hair && !f && (t === 1 || t === 2);
      case 3:
        return d > 0 && !hair && (t === 0 || t === 4 || (t === 2 && f > 0));
      case 4:
        return hair && d > 0;
      case 5:
        return !hair && !f && w > 0;
      case 6:
        return hair && !f && w > 0;
      case 7:
        return hair && !d && !w && !f && tangle[i] > 0;
      default:
        return false;
    }
  }
  function target(i, st) {
    if (st.finished || !canUse(i, st.next)) return false;
    if (st.next === 3) return kind[i] !== 0;
    if (st.next === 0) return foam[i] > 0;
    return true;
  }
  const toughPasses = difficulty < 3 ? 4 : 5;
  const passes = [3, toughPasses, toughPasses, 3, toughPasses, 3];
  const lather = 160;
  let cleaned = 0;
  function apply(i, tool) {
    const d = dirt[i],
      t = kind[i];
    // Relative to the initial density, even a faint mark takes the same
    // number of passes. The four saved layers still suffice on reload.
    const dose = Math.ceil(Math.max(d, original[i]) / passes[t]);
    switch (tool) {
      case 0:
        wet[i] = 255;
        if (t === 1 && d) {
          dirt[i] = Math.max(0, d - dose);
          foam[i] = dirt[i] ? Math.max(48, foam[i] - 25) : 0;
        } else {
          if (z[i] !== 0 && (t === 3 || (t === 0 && d < 155))) dirt[i] = 0;
          foam[i] = Math.max(0, foam[i] - lather / 2);
        }
        break;
      case 1:
      case 3:
        dirt[i] = Math.max(0, d - dose);
        break;
      case 2:
        foam[i] = lather;
        break;
      case 4:
        dirt[i] = Math.max(0, d - dose);
        foam[i] = dirt[i] ? 88 : lather;
        break;
      case 5:
      case 6:
        wet[i] = Math.max(0, wet[i] - 128);
        break;
      case 7:
        tangle[i] = Math.max(0, tangle[i] - 128);
        break;
    }
    if (d && !dirt[i]) cleaned++;
  }

  // A contact belongs to one pass until the tool actually leaves the cell.
  // Segment IDs avoid a full mask clear on every pointermove. The small
  // release margin absorbs trembling fingers near the rim of the brush.
  const contact = new Uint32Array(N);
  let segment = 1,
    startX,
    startY,
    moving = false;
  function beginStroke(x, y) {
    startX = x;
    startY = y;
    moving = false;
    segment++;
  }
  function stroke(x, y, tool, boosts = []) {
    if (startX === undefined) {
      beginStroke(x, y);
      return false;
    }
    const r = toolRadius(tool, boosts);
    const ax = startX,
      ay = startY;
    const dx = x - ax,
      dy = y - ay,
      length2 = dx * dx + dy * dy;
    // A tap, a hold or sub-radius jitter cannot start a pass.
    if (!length2 || (!moving && length2 < r * r)) return false;
    moving = true;
    startX = x;
    startY = y;
    segment++;
    const margin = r + 2.5;
    const left = Math.max(0, Math.ceil(Math.min(ax, x) - margin));
    const right = Math.min(W - 1, Math.max(ax, x) + margin);
    const top = Math.max(0, Math.ceil(Math.min(ay, y) - margin));
    const bottom = Math.min(H - 1, Math.max(ay, y) + margin);
    let x0 = W,
      y0 = H,
      x1 = 0,
      y1 = 0;
    for (let j = top; j <= bottom; j++)
      for (let k = left; k <= right; k++) {
        const i = j * W + k;
        if (alpha[i * 4 + 3] < 100 || !canUse(i, tool)) continue;
        const held = (x - k) ** 2 + (y - j) ** 2 <= margin * margin;
        if (contact[i] === segment - 1) {
          if (held) contact[i] = segment;
          continue;
        }
        // Closest point on the swept segment. A single fast event and
        // hundreds of slow events cover identical cells without gaps.
        const u = Math.max(
          0,
          Math.min(1, ((k - ax) * dx + (j - ay) * dy) / length2),
        );
        if ((ax + dx * u - k) ** 2 + (ay + dy * u - j) ** 2 > r * r + 1e-8)
          continue;
        if (held) contact[i] = segment;
        apply(i, tool);
        x0 = Math.min(k, x0);
        x1 = Math.max(k, x1);
        y0 = Math.min(j, y0);
        y1 = Math.max(j, y1);
      }
    if (x0 > x1) return false;
    if (!dirty) dirty = { x: W, y: H, right: 0, bottom: 0 };
    if (dirty !== all) {
      dirty.x = Math.max(0, Math.min(x0 - 2, dirty.x));
      dirty.y = Math.max(0, Math.min(y0 - 2, dirty.y));
      dirty.right = Math.min(W, Math.max(x1 + 3, dirty.right));
      dirty.bottom = Math.min(H, Math.max(y1 + 3, dirty.bottom));
    }
    return true;
  }
  const total = initial.reduce((a, b) => a + b);
  const hairTotal = tangle.reduce((a, b) => a + b);
  const initialHair = original.reduce((n, v, i) => n + (z[i] === 0 ? v : 0), 0);
  // Reserve the rinse and drying work up front. Correctly applying foam or
  // shampoo should advance the meter even though it also creates suds.
  function workLeft(i) {
    const t = kind[i],
      d = dirt[i],
      f = foam[i];
    let remaining = 2 * tangle[i];
    if (d) {
      remaining += Math.round((255 * passes[t] * d) / Math.max(original[i], d));
      if ((t === 1 || t === 2) && !f) remaining += 255;
      if (t === 1) return remaining + 2 * 255;
      if (t === 2 || z[i] === 0) return remaining + 4 * 255;
    }
    return remaining + (f ? 510 + Math.round((510 * f) / lather) : 2 * wet[i]);
  }
  let totalWork = 0;
  for (let i = 0; i < N; i++) totalWork += workLeft(i);
  const maxima = [
    0,
    initial[0] - initialHair + initial[3] + initial[5],
    initial[1] + initial[2],
    initial[2] + initial[4],
    initialHair,
    0,
    0,
    hairTotal,
  ];
  const order = [1, 2, 3, 4, 0, 5, 6, 7];
  const zoneWeights = new Float64Array(36);
  function status() {
    const left = new Float64Array(6),
      bare = new Float64Array(6),
      zoneLeft = new Float64Array(6);
    let work = 0;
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
      if (!(dirt[i] || foam[i] || wet[i] || tangle[i])) continue;
      work += workLeft(i);
      zoneLeft[z[i]] += dirt[i];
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
    const allowance = (t) => Math.min(tol, initial[t] * 0.025);
    const clean = left.map((n, t) => +(n <= allowance(t)));
    const limit = (hairTotal / 255) * 0.003,
      washed = hair <= tol && hairCount <= limit,
      rinsed = soap <= tol && soapCount <= limit,
      blown = headWet <= tol && wetCount <= limit,
      dry = water <= tol && blown && rinsed,
      styled = knots <= hairTotal * 0.012;
    const finished =
      work * 100 <= totalWork ||
      (clean.every(Boolean) && washed && dry && styled);
    if (finished && work) {
      for (const layer of [dirt, foam, wet, tangle]) layer.fill(0);
      dirty = all;
    }
    const percent = finished
      ? 100
      : Math.max(0, Math.floor((100 * (totalWork - work)) / totalWork));
    const next =
      !clean[0] || !clean[3] || !clean[5]
        ? 1
        : bare[2] > allowance(2) || bare[1] > allowance(1)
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
    // Each phase tracks the amount left, not the number of pointer events.
    // Foaming and rinsing generate new work, so their peaks are measured live.
    maxima[0] = Math.max(maxima[0], soap + left[1]);
    maxima[5] = Math.max(maxima[5], water);
    maxima[6] = Math.max(maxima[6], headWet);
    const loads = [
      soap + left[1],
      left[0] + left[3] + left[5],
      bare[1] + bare[2],
      left[2] + left[4],
      hair,
      water,
      headWet,
      knots,
    ];
    const steps = order.filter(
      (t) =>
        (t !== 2 && t !== 3 && t !== 5) ||
        maxima[t] > 0 ||
        (t === 5 && maxima[2] > 0) ||
        t === next,
    );
    const stepProgress = finished
      ? 100
      : Math.max(
          0,
          Math.min(
            99,
            Math.floor(100 * (1 - loads[next] / Math.max(1, maxima[next]))),
          ),
        );
    const step = { next, finished };
    zoneWeights.fill(0);
    if (!finished)
      for (let i = 0; i < N; i++) {
        if (!target(i, step)) continue;
        const weight =
          next === 0
            ? foam[i]
            : next === 5 || next === 6
              ? wet[i]
              : next === 7
                ? tangle[i]
                : dirt[i];
        zoneWeights[z[i] * 6 + kind[i]] += weight;
      }
    const winner = zoneWeights.indexOf(Math.max(...zoneWeights));
    return {
      zones: initialZones.map(
        (n, zone) => finished || zoneLeft[zone] <= n * 0.01,
      ),
      cleaned,
      zone: Math.floor(winner / 6),
      stain: winner % 6,
      stepProgress,
      steps,
      percent,
      next,
      finished,
      checks: finished
        ? Array(5).fill(true)
        : [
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
    level,
    base,
    render,
    beginStroke,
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
    invalidate,
    toolRadius,
    target,
    peaks: maxima,
  };
}
