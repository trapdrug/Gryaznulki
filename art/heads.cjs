/* Layers for the portrait and full-height sprites. Origin of the face is
   (92, 43). Side locks, fringes and accessories are separate from the skin. */
module.exports = function head(id) {
  let seed = 1968 + id * 3;
  const random = () => (seed = Math.imul(48271, seed) >>> 0) / 4294967296;
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const mirror = (content) =>
    '<g transform="translate(184 0) scale(-1 1)">' + content + "</g>";
  const pair = (content) => content + mirror(content);
  const tr = (t, s) => '<g transform="' + t + '">' + s + "</g>";
  const p = (d, c, edge = "none", w = 0.55, a = 1) =>
    '<path d="' +
    d +
    '" fill="' +
    c +
    '" stroke="' +
    edge +
    '" stroke-width="' +
    w +
    '" opacity="' +
    a +
    '"/>';
  const l = (d, c, w = 0.42, a = 1) => p(d, "none", c, w, a);
  const oval = (x, y, rx, ry, c, a = 1) =>
    '<ellipse cx="' +
    x +
    '" cy="' +
    y +
    '" rx="' +
    rx +
    '" ry="' +
    ry +
    '" fill="' +
    c +
    '" opacity="' +
    a +
    '"/>';
  const dot = (x, y, r, c, a) => oval(x, y, r, r, c, a);
  const ink = "#180f18",
    bone = "#fff2dc",
    skin = id === 4 ? "#a56b51" : "#e4b7a3";
  const [hair, deep, light, sheen, iris, lips] = [
    ["#342a30", "#17141a", "#56423f", "#8d7165", "#836654", "#733d43"],
    ["#d0b59b", "#715450", "#efd6b8", "#fff1d2", "#8d9374", "#9d4c50"],
    ["#85304d", "#381932", "#aa4464", "#e88b9b", "#9d8058", "#802740"],
    ["#2e2634", "#110e18", "#4b4153", "#98859b", "#749294", "#351828"],
    ["#458f82", "#162539", "#73baa2", "#d6f5c2", "#cfa262", "#743340"],
    ["#a95831", "#4d2723", "#c47c4c", "#ffbf6b", "#7c8e5e", "#9c4644"],
    ["#643f74", "#271b3b", "#9360a4", "#cd9cce", "#8e72a2", "#643150"],
    ["#2b4740", "#0f2022", "#466459", "#8caa86", "#a59066", "#86404b"],
  ][id];
  const prefix = "portrait" + id;
  let defs = "";
  function gradient(name, colors, radial = false) {
    const tag = radial ? "radialGradient" : "linearGradient";
    const attrs = radial
      ? ' cx="47%" cy="47%" r="62%"'
      : ' x1="0" x2="0" y1="0" y2="1"';
    defs +=
      "<" +
      tag +
      ' id="' +
      prefix +
      name +
      '"' +
      attrs +
      ">" +
      colors
        .map(
          (c, i) =>
            '<stop offset="' +
            i / (colors.length - 1) +
            '" stop-color="' +
            c +
            '"/>',
        )
        .join("") +
      "</" +
      tag +
      ">";
    return "url(#" + prefix + name + ")";
  }
  const facePaint = gradient(
    "skin",
    id === 4 ? ["#cf916f", skin, "#754038"] : ["#ffe0c4", skin, "#aa7267"],
    true,
  );
  const irisPaint = gradient("iris", [ink, "#342033", iris]);
  const hairPaint = gradient("hair", [deep, hair, light, hair, hair, deep]);
  const silver = gradient("silver", [
    "#685366",
    "#f9eee2",
    "#887284",
    "#eee3cf",
    "#312c39",
  ]);
  const darkEye = [3, 6, 7].includes(id);
  const shine = (x, y, r) =>
    dot(x, y, r, ink) +
    dot(x, y, r * 0.79, silver) +
    dot(x - r * 0.3, y - r * 0.42, r * 0.27, bone);
  const cheek = pair(
    repeat(5, (n) =>
      oval(78, 45, 7 - n * 0.8, 4 - n * 0.39, "#a52e45", 0.055),
    ) +
      repeat(6, (n) =>
        l("M" + (73 + n * 1.35) + " 46l1-2", "#7b3644", 0.19, 0.47),
      ) +
      l("M75 41Q79 47 86 43.5", "#672939", 0.28, 0.6) +
      p("M85 42Q90 44 89 47L88 43Z", "#802846", "none", 0, 0.15),
  );
  function eye(right) {
    const tilt = [-4, -6, 1, 5, 0, -3, -9, 4][id];
    const y = [0.94, 1.05, 0.92, 0.89, 0.98, 0.96, 1.04, 0.8][id];
    const color = darkEye ? "#432137" : "#864147";
    const cx =
      (right ? 82.8 : 83.1) +
      (right ? 1 : -1) * [0, 0.62, -0.48, 0.2, 0, -0.8, 0.46, -0.32][id];
    const shape = "M76 39.25Q81 34.8 88 40.2Q83 45.4 76 39.25Z";
    const key = prefix + (right ? "R" : "L");
    defs += '<clipPath id="' + key + '">' + p(shape, "#fff") + "</clipPath>";
    const eyePaint =
      oval(81, 39, 9, 5.4, color, 0.18) +
      p("M73.2 34Q82 30 88.8 40L80 41L75 43Z", color, "none", 0, 0.29) +
      p("M73 33Q78 30 82 31.7L89 34L88.4 35.2C83 34 80 32 73 33Z", deep) +
      l("M76 32L82 31.7L88 34.2", ink, 0.42, 0.8) +
      repeat(6, (n) =>
        l(
          "M" + (85 + n * 0.6) + " " + (33 + n * 0.35) + "l-.9 -1.6",
          deep,
          0.19,
        ),
      ) +
      p("M74 37Q83 31.5 88.7 39.9Q83 33.4 74 37", ink) +
      p("M75 41Q79 45 87 42L88 41Q82 45 75 40Z", "#743e45") +
      p(shape, "#f5dcd3", ink, 0.65) +
      '<g clip-path="url(#' +
      key +
      ')">' +
      oval(cx, 39.6, 3.8, 4.6, ink) +
      oval(cx, 39.8, 3.15, 3.3, irisPaint) +
      repeat(11, (n) =>
        tr(
          "rotate(" + (n * 14 - 70) + " " + cx + " 39.8)",
          l("M" + cx + " 41.3v1.56", bone, 0.22, 0.46),
        ),
      ) +
      oval(cx, 39.45, 1.5, 2.13, ink) +
      p("M73 35H89V40Q82 38 73 40Z", ink, "none", 0, 0.28) +
      dot(cx + (right ? 1.3 : -1.3), 38.7, 1.02, "#fffdf4") +
      dot(cx + (right ? -1.5 : 1.5), 41.18, 0.54, bone) +
      dot(cx + (right ? 0.36 : -0.36), 40.95, 0.26, bone) +
      "</g>" +
      p(
        "M89 40.7C84 36.3 80 36.2 76 40L71 35.4L76.5 37C82 34.3 86.5 36.7 89 40.7Z",
        ink,
      ) +
      p("M73 38L77 39L80 41Q75 40 73 38Z", ink) +
      l("M77 40.5Q81 44 87 41.4", ink, 0.38) +
      repeat(6, (n) =>
        l(
          "M" +
            (75.5 + n * 0.93) +
            " " +
            (38.1 - n * 0.25) +
            "q-1.6-1.4 -1.7-" +
            (2.5 - n * 0.22),
          ink,
          0.44,
        ),
      ) +
      repeat(6, (n) =>
        l(
          "M" +
            (75.5 + n) +
            " " +
            (40 + n * 0.43) +
            "l-" +
            (1.3 - n * 0.13) +
            " 1.4",
          ink,
          0.32,
        ),
      ) +
      l("M83 43.25l2.2-.8", bone, 0.36, 0.83);
    return tr(
      "translate(82 40) rotate(" +
        tilt +
        ") scale(1 " +
        y +
        ") translate(-82 -40)",
      eyePaint,
    );
  }
  const freckles = repeat([4, 8, 7, 0, 9, 43, 4, 14][id], (n) => {
    const x = 75 + random() * 34;
    return dot(x, 44 + random() * 4, random() * 0.38 + 0.11, "#652e2a", 0.53);
  });
  const nose =
    p("M91 41L89.2 48.5L92.6 50L95 48.5L92 48Z", "#914e45", "none", 0, 0.48) +
    l("M89 48.9L90.3 49.3M92.5 49.4L94.6 48.5", "#622f33", 0.55) +
    oval(91.4, 47.55, 1.12, 0.53, bone, 0.77) +
    l("M92 44V46", bone, 0.6, 0.75) +
    p("M91 50.8L92.5 53L93.5 50.1Z", "#9c6054", "none", 0, 0.38);
  const mouth = tr(
    "translate(92 54) scale(" +
      [0.91, 0.96, 1.1, 1.04, 1.08, 0.94, 0.9, 1][id] +
      " 1) translate(-92 -54)",
    p(
      "M85 54Q87 54 90.5 52.38L92 53L93.6 52.38L98.6 54Q96 55 95 56Q92 58 89.2 56.4Z",
      lips,
    ) +
      p("M88 54.5Q92 55.8 96 54.4Q92 58 88 54.5", bone, "none", 0, 0.24) +
      l("M85 54Q88.5 53.7 91 54.1L93 54.1L99 53.9", ink, 0.48) +
      l("M90 55.7l2 .15m1 0h.65", bone, 0.53, 0.85) +
      l("M90 57.8Q92 58.5 94 57.8", "#96534e", 0.38, 0.8),
  );
  const piercings = [
    shine(78.1, 31.1, 0.69) + shine(78.5, 33.6, 0.68) + dot(103, 46, 0.58, ink),
    shine(95.2, 48.5, 0.65),
    shine(88, 56.2, 0.72) + shine(93.7, 57, 0.7),
    dot(100, 45, 0.58, ink) + shine(91.8, 58.8, 0.85),
    shine(76, 31, 0.74) + shine(76.5, 34, 0.68) + shine(92, 50.4, 0.74),
    shine(88.5, 49, 0.55),
    shine(92, 58, 0.78) + shine(105, 33, 0.64),
    shine(91.7, 58, 0.58) + l("M90 49Q91 52 93 49", silver, 0.8),
  ][id];
  const face =
    pair(
      p("M75 41Q67 33 68 43Q69 51 77 51Z", skin, ink) +
        l("M70 41L74 43L72 46", "#7b4540", 1.3) +
        shine(71, 48.5, 1.2) +
        oval(71, 51, 2, 3, silver) +
        oval(71, 51, 1.3, 2.5, deep),
    ) +
    p(
      "M72 31Q73 10 92 11Q111 10 112 31L111 45Q111 51 106 55L95 63Q92 65 89 63L78 55Q73 51 73 45Z",
      facePaint,
      ink,
      0.84,
    ) +
    pair(
      p(
        "M73 29L79 25Q71 42 79 53L91 63L77 54Q72 50 73 29Z",
        "#823948",
        "none",
        0,
        0.34,
      ),
    ) +
    pair(p("M73 38L74 17L92 9V19Q82 25 73 38Z", "#562a38", "none", 0, 0.14)) +
    (id === 0
      ? p(
          "M73 24L111 23L111 37L102 32L101 34L90 32L83 34L83 32L73 35Z",
          "#422131",
          "none",
          0,
          0.29,
        )
      : "") +
    cheek +
    eye(false) +
    mirror(eye(true)) +
    freckles +
    nose +
    mouth +
    piercings;
  // Each lock is a tapered ribbon with a split tip. The smaller curves
  // follow the two edges so the hair catches light along its flow.
  function lock(x, y, b, c, d, e, u, v, w, color = hairPaint, glow = sheen) {
    const path = (r, s) =>
      "M" +
      x +
      " " +
      y +
      "C" +
      (b + r * w) +
      " " +
      c +
      " " +
      (d + s * w) +
      " " +
      e +
      " " +
      u +
      " " +
      v;
    let out = p(
      path(-0.55, -0.58) +
        "C" +
        (d + 0.65 * w) +
        " " +
        e +
        " " +
        (b + 0.7 * w) +
        " " +
        c +
        " " +
        x +
        " " +
        y +
        "Z",
      color,
      ink,
      0.44,
    );
    out +=
      l(path(-0.37, -0.43), deep, w * 0.09, 0.53) +
      l(path(0.48, 0.43), ink, 0.34, 0.58);
    for (let n = 0; n < 6; n++) {
      const r = random() - 0.53;
      out += l(
        path(r, r + random() * 0.18),
        n % 3 === 1 ? glow : ink,
        0.16 + random() * 0.29,
        0.16 + random() * 0.32,
      );
    }
    const a = path(-0.21, 0.1);
    out +=
      '<path d="' +
      a +
      '" fill="none" stroke="' +
      glow +
      '" stroke-width="' +
      (0.62 + w * 0.044) +
      '" stroke-dasharray="' +
      (5 + random() * 5) +
      ' 1 1 100" stroke-dashoffset="-' +
      (3 + random() * 7) +
      '" opacity=".56"/>';
    return out;
  }
  const cap =
    p("M66 47Q60 7 92 5Q126 6 118 48L108 38L92 16L74 43Z", hairPaint, ink, 1) +
    pair(
      repeat(12, (i) =>
        l(
          "M92 7Q" +
            (60 + i * 0.6) +
            " " +
            (7 + i * 1.1) +
            " " +
            (67 + i * 0.3) +
            " 45",
          i % 3 ? ink : sheen,
          0.33,
          0.32,
        ),
      ),
    );
  const side = (length, amp = 0) =>
    repeat(5, (i) =>
      lock(
        89 - i * 3,
        8 + i,
        56 - i + amp,
        18 + i * 5,
        74 - i * 3 - amp,
        49 + i * 5,
        70 - i * 2.7 + Math.sin(i) * 3,
        length - i * 3,
        10 + i * 0.5,
      ),
    );
  const shortSide = repeat(5, (i) =>
    lock(
      85 - i * 2,
      9 + i * 2,
      54 - i,
      16 + i * 7,
      77 - i * 4,
      50 + i * 0.5,
      66 + Math.sin(i * 2) * 8,
      57 + i * 2,
      11,
    ),
  );
  function waves(left) {
    return repeat(5, (i) =>
      tr(
        "translate(" + (i * 3 - 10) + " " + i * 2 + ")",
        repeat(3, (n) => {
          const y = 20 + n * 23;
          const x = 69 + (n % 2) * 2 + (left ? 2 : 0);
          return (
            lock(x, y, 54, y + 9, 76, y + 13, 61 + random() * 5, y + 32, 11) +
            lock(x - 5, y + 6, 53, y + 19, 75, y + 20, 63, y + 28, 7)
          );
        }),
      ),
    );
  }
  const bangs = () =>
    repeat(9, (i) => {
      const x = 73 + i * 4.65;
      const dx = (x - 92) * 0.26;
      const end = 30.5 + random() * 2;
      return (
        p(
          "M" +
            (92 + dx * 0.2) +
            " 7Q" +
            (x - 4) +
            " 8 " +
            (x - 3) +
            " " +
            end +
            "L" +
            (x + 2.6) +
            " " +
            (end - 0.45) +
            "Q" +
            (x + 2.1) +
            " 11 " +
            (92 + dx * 0.2) +
            " 7",
          hairPaint,
          deep,
          0.39,
        ) +
        l(
          "M92 8Q" + (x + 1) + " 12 " + (x + 0.5) + " " + (end - 0.5),
          ink,
          0.37,
          0.45,
        ) +
        l(
          "M" + (x - 1) + " " + (22 + random() * 3) + "l0.5 3",
          sheen,
          0.76,
          0.53,
        ) +
        l("M" + (x + 1.4) + " 26l0.5 1.1", sheen, 0.56, 0.45)
      );
    });
  const bun = tr(
    "translate(61 18)",
    dot(0, 0, 13, deep) +
      repeat(18, (i) =>
        tr("rotate(" + i * 20 + ")", lock(0, -2, -6, -10, 2, -16, 7, -10, 8)),
      ) +
      repeat(9, (i) =>
        tr("rotate(" + i * 40 + ")", lock(0, -2, -4, -7, 7, -9, 4, 0, 6)),
      ) +
      repeat(8, (i) =>
        tr("rotate(" + i * 45 + ")", l("M2 -1Q-15 -16 8 -14", hair, 0.52)),
      ),
  );
  const braid = tr(
    "rotate(-5 67 54)",
    l("M67 37Q64 53 67 86", deep, 11) +
      repeat(9, (i) =>
        tr(
          "translate(66 " + (43 + i * 4.75) + ")",
          p("M-3 -7Q-12 0 2 6Q5 1 -3 -7Z", hairPaint, ink, 0.62) +
            p("M5 -5Q10 -1 -2 9Q-4 3 5 -5Z", hairPaint, ink, 0.62) +
            l("M-4 -1l2 2M4 -2L0 3", sheen, 1, 0.65),
        ),
      ) +
      lock(67, 85, 63, 90, 74, 95, 66, 100, 11) +
      l("M62 86L71 85", ink, 3) +
      l("M63 85L70 84", silver, 1.5),
  );
  const wool =
    p("M64 29Q59 3 92 3Q121 2 120 29Z", "#2b2428", ink, 1) +
    repeat(15, (i) =>
      l(
        "M" +
          (80 + i * 1.8) +
          " 5Q" +
          (59 + i * 4.6) +
          " 10 " +
          (65 + i * 3.8) +
          " 24",
        ink,
        0.7,
        0.87,
      ),
    ) +
    p("M62 24Q91 8 121 23L121 34Q90 21 62 35Z", "#362d34", ink, 0.96) +
    repeat(25, (i) =>
      l(
        "M" + (64 + i * 2.28) + " " + (18 + (i - 12) ** 2 * 0.041) + "l.4 8",
        i % 2 ? ink : "#7d6159",
        0.71,
        0.76,
      ),
    ) +
    tr(
      "rotate(16 110 24)",
      p("M106 20h9v9h-9Z", "#8b5260", ink) +
        l("M108 22l5 5m0-5l-5 5", bone, 0.8),
    );
  const headphones = pair(
    l("M92 5Q61 5 64 43", ink, 3.8) +
      l("M92 4Q62 4 63 43", silver, 1) +
      tr(
        "rotate(-10 66 44)",
        p("M64 28H70Q75 29 74 56Q69 61 63 58L60 49Z", deep, ink, 1) +
          oval(63, 44, 7.3, 13, ink) +
          oval(63, 44, 6, 12, silver) +
          oval(63, 44, 5, 10, deep) +
          oval(63, 44, 3.5, 8, hair) +
          l("M62 40L65 43L61 46L64 48", "#f7cde2", 1.3) +
          l("M70 31L71 53", light, 1.7),
      ),
  );
  const layers = [
    () =>
      pair(side(102) + lock(78, 17, 60, 38, 86, 60, 67, 86, 8)) +
      bangs() +
      tr(
        "rotate(-28 111 27)",
        l("M106 26h11M107 29h9", ink, 2.4) +
          l("M106 26h11M107 29h9", "#d59b9d", 1.2) +
          shine(116, 26, 0.76),
      ),
    () =>
      pair(
        bun +
          lock(91, 9, 65, 13, 59, 46, 74, 71, 12) +
          lock(82, 15, 54, 30, 85, 46, 68, 61, 6) +
          lock(92, 9, 68, 12, 78, 31, 71, 38, 13) +
          lock(91, 11, 83, 20, 78, 24, 85, 34, 11) +
          lock(89, 9, 93, 15, 86, 26, 91, 32, 8),
      ),
    () =>
      waves(true) +
      mirror(waves(false)) +
      lock(96, 15, 83, 21, 89, 33, 73, 36, 13) +
      lock(101, 16, 85, 34, 98, 31, 87, 35, 10) +
      mirror(lock(89, 16, 76, 20, 82, 32, 67, 38, 13)) +
      wool,
    () =>
      pair(side(67) + lock(73, 24, 65, 46, 83, 57, 74, 69, 11)) +
      lock(92, 8, 82, 7, 82, 28, 66, 38, 17) +
      mirror(
        lock(92, 8, 69, 11, 90, 35, 66, 46, 16) +
          lock(92, 9, 75, 12, 85, 35, 66, 43, 9, "#d1c5b6", bone) +
          lock(91, 9, 90, 14, 81, 24, 80, 32, 6, "#d1c5b6", bone),
      ),
    () =>
      pair(lock(92, 8, 84, 5, 61, 13, 67, 44, 13)) +
      lock(96, 7, 61, 2, 91, 26, 66, 45, 19) +
      lock(99, 7, 77, 12, 93, 25, 76, 32, 13) +
      mirror(lock(93, 7, 72, 8, 84, 20, 69, 33, 14)) +
      tr(
        "rotate(16 113 29)",
        l("M109 26h9M109 29h9M109 32h9", ink, 2.8) +
          l("M109 26h9M109 29h9M109 32h9", "#c8efb5", 1.3),
      ) +
      pair(
        shine(70, 49, 1.4) +
          l("M70 51v5", silver, 1.1) +
          dot(70, 57, 1.3, "#a2ffe5"),
      ),
    () =>
      pair(
        braid +
          lock(92, 7, 69, 8, 61, 28, 71, 47, 15) +
          lock(91, 9, 79, 15, 85, 30, 67, 35, 14) +
          lock(84, 11, 72, 33, 76, 45, 69, 58, 4) +
          lock(92, 8, 86, 19, 88, 24, 84, 30, 9),
      ) + repeat(5, (i) => shine(69 + i * 1.8, 25 - i * 2, 1.3)),
    () =>
      pair(shortSide) +
      lock(103, 9, 86, 11, 80, 25, 65, 35, 19) +
      lock(102, 10, 87, 21, 87, 32, 66, 42, 13) +
      lock(102, 10, 87, 20, 90, 35, 73, 41, 9) +
      mirror(lock(82, 10, 70, 17, 73, 49, 65, 69, 10)) +
      headphones,
    () =>
      p("M70 31Q92 -8 114 31L105 11L93 7L77 11Z", deep) +
      pair(
        shortSide +
          lock(92, 8, 69, 7, 68, 16, 60, 30, 16) +
          lock(83, 18, 70, 19, 77, 43, 65, 54, 9),
      ) +
      repeat(7, (i) =>
        lock(
          92 + (i - 3),
          8,
          78 + i * 3,
          19,
          85 + i * 3,
          23,
          70 + i * 5 + (i % 2) * 5,
          32 + random() * 6,
          9,
        ),
      ) +
      repeat(3, (i) => shine(68 + i * 0.8, 24 + i * 2.5, 1.2)),
  ];
  const back =
    id === 4
      ? repeat(6, (i) =>
          lock(
            91,
            11,
            132 + i * 4,
            0,
            103 + i * 6,
            61,
            125 + Math.sin(i) * 9,
            80 - i * 5,
            19,
          ),
        ) + lock(90, 9, 101, 2, 131, 7, 143, 29, 14)
      : "";

  const flyaways = pair(
    repeat(id === 4 ? 0 : id === 1 ? 4 : 9, (i) => {
      const len = [95, 63, 92, 65, 39, 65, 63, 62][id] - random() * 12;
      const start = 68 + random() * 5,
        dx = random() * 8 - 4;
      return l(
        "M" +
          (75 + dx) +
          " " +
          ((id === 2 ? 31 : 11) + random() * 9) +
          "C" +
          (54 + dx) +
          " " +
          (id === 2 ? 40 : 30) +
          " " +
          (start + dx * 2) +
          " 39 " +
          (start + dx) +
          " " +
          len,
        i % 3 ? ink : light,
        0.16 + random() * 0.23,
        0.6,
      );
    }),
  );
  const streaks = pair(
    repeat(id === 2 ? 0 : 15, (i) => {
      const x = 65 + random() * 11;
      const y = 18 + random() * 12;
      return l(
        "M" + x + " " + y + "l-.7 " + random() * 3,
        i % 3 ? ink : sheen,
        0.33,
        0.31,
      );
    }),
  );
  const front = layers[id]() + flyaways + streaks;
  return (
    '<g stroke-linecap="round" stroke-linejoin="round"><defs>' +
    defs +
    "</defs>" +
    back +
    cap +
    tr(
      "translate(92 0) scale(" +
        [1, 0.965, 1.03, 0.96, 1.04, 0.98, 1, 1.02][id] +
        " 1) translate(-92 0)",
      face,
    ) +
    front +
    "</g>"
  );
};
