/* Lower-body costume pieces. Coordinates are in the same 184×440 frame as
 * the portrait. Each shoe points slightly outwards. Keep the line weights at
 * illustration scale; the caller can rasterize the finished sheet at any size.
 */
module.exports = function legs(id) {
  const N = "legs" + id + "-";
  const ink = "#171419",
    shadow = "#100f16",
    shine = "#ffe4cf";
  const [base, light, dark, accent, shoe] = [
    ["#363038", "#554953", "#1d1b23", "#bb7896", "#342a2b"],
    ["#534f51", "#70686a", "#2e2a2f", "#c4bcb6", "#332e30"],
    ["#434551", "#656471", "#272835", "#bd7c90", "#3f3639"],
    ["#2d2534", "#534055", "#171420", "#9868a8", "#28202b"],
    ["#344451", "#52636f", "#1f2531", "#7ed0be", "#252830"],
    ["#936439", "#c38e4f", "#4c322c", "#b96b4a", "#54352d"],
    ["#40374b", "#5b5068", "#231f30", "#9f7cbd", "#302938"],
    ["#595648", "#746e58", "#36342c", "#b3926c", "#412f29"],
  ][id];
  const skirt = [0, 3, 5].includes(id);
  const long = id === 3;
  const cyber = id === 4;
  const cargo = [1, 4, 7].includes(id);
  const sneaker = id === 2;
  const steel = cyber ? "#93a5b1" : "#b4a39a";
  const sole = sneaker ? "#988575" : cyber ? "#393644" : "#211c20";
  const arr = (count, fn) =>
    Array.from({ length: count }, (_, i) => fn(i)).join("");
  const url = (key) => "url(#" + N + key + ")";
  const grad = (key, colors, vertical = false) =>
    `<linearGradient id="${N + key}" ${vertical ? 'x2="0" y2="100%"' : ""}>${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`;
  const group = (s, transform = "", opacity = 1) =>
    `<g transform="${transform}" opacity="${opacity}">${s}</g>`;
  const path = (d, fill = "none", s = ink, w = 0.8, a = 1, extra = "") =>
    `<path d="${d}" fill="${fill}" stroke="${s}" stroke-width="${w}" opacity="${a}" ${extra}/>`;
  const paint = (d, c, a = 1) => path(d, c, "none", 0, a);
  const line = (d, c = ink, w = 0.6, a = 1, extra = "") =>
    path(d, "none", c, w, a, extra);
  const dot = (x, y, r, c, s = ink, w = 0.45) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
  const rect = (x, y, w, h, c, s = ink, r = 0, sw = 0.75) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${s}" stroke-width="${sw}"/>`;
  const seam = (d, c = shine, w = 0.48, a = 0.36) =>
    line(d, c, w, a, 'stroke-dasharray="1.5 1.1"');
  const clip = (key, d, content) =>
    `<defs><clipPath id="${N + key}"><path d="${d}"/></clipPath></defs><g clip-path="${url(key)}">${content}</g>`;
  const buckle = (x, y, scale = 1) =>
    group(
      rect(-5, -3, 10, 6, "#302831", ink, 1, 1.9) +
        rect(-5, -3, 10, 6, "none", steel, 1, 0.95) +
        line("M-4 -2.7H3 M-5 -2V2", shine, 0.45, 0.8) +
        line("M0 0H6", steel, 1) +
        dot(-2, 0, 0.7, ink),
      `translate(${x} ${y}) scale(${scale})`,
    );
  const defs = `<defs>
    ${grad("cloth", [dark, base, light, base, dark])}
    ${grad("sole", [ink, sole, sole, ink])}
    ${grad("shoe", [ink, shoe, shoe, ink])}
    ${grad("toe", [ink, shoe, sneaker ? "#a99685" : id === 5 ? "#775046" : "#594b48", shoe], true)}
    ${grad("leg", [ink, "#332d37", id === 5 ? "#524142" : long ? "#3e333f" : "#50404a", "#382c38", ink])}
    ${grad("drape", [dark, base, base, light], true)}
    <pattern id="${N}plaid" width="21" height="21" patternUnits="userSpaceOnUse" patternTransform="rotate(-5)">
      ${rect(0, 0, 21, 21, base, "none") + line("M6 0V21M0 6H21", "#422728", 6, 0.7) + line("M15 0V21M0 15H21", "#db9d56", 4, 0.5) + line("M2 0V21M0 2H21", "#eab970", 0.8, 0.85) + line("M12 0V21M0 12H21", "#472626", 1, 0.8)}
    </pattern>
    <pattern id="${N}twill" width="4" height="4" patternUnits="userSpaceOnUse">
      ${line("M-1 1L1 -1M-1 5L5 -1M3 5L5 3", ink, 0.48, 0.42) + line("M0 2L2 0M2 4L4 2", shine, 0.33, 0.15)}
    </pattern>
    <pattern id="${N}mesh" width="4" height="5" patternUnits="userSpaceOnUse">
      ${line("M0 0L4 5M0 5L4 0", ink, 0.6, 0.7) + dot(2, 2.5, 0.4, "#352935")}
    </pattern>
  </defs>`;
  // Both footwear types share the outer welt and heel silhouette.
  function boot(right) {
    const y = [332, 361, 371, 321, 346, 351, 358, 358][id];
    const rows = Math.floor((397 - y) / 6);
    const head = y + 3;
    const laces = arr(rows, (j) => {
      const row = head + j * 6 + 5;
      const x = 56 - (j / rows) ** 3 * 2;
      const wire = sneaker ? "#c1ab96" : cyber ? "#739b99" : "#675958";
      const d = `M${x - 6} ${row}l12 6m-12 0l12 -6`;
      return (
        dot(x - 6, row, 1.55, steel) +
        dot(x + 6, row, 1.55, steel) +
        dot(x - 6, row, 0.82, shadow) +
        dot(x + 6, row, 0.82, shadow) +
        line(d, ink, 2.35) +
        line(d, wire, 1) +
        line(`M${x - 5} ${row - 0.3}l8 4`, shine, 0.32, 0.5)
      );
    });
    let boot = path(
      "M29 414Q25 422 28 431Q40 438 70 435L79 432L78 412Z",
      url("sole"),
      shadow,
      1.55,
    );
    boot += paint("M28 427Q50 433 78 426V432Q55 441 28 431Z", shadow, 0.58);
    boot += arr(9, (j) =>
      group(
        line("M0 0l1 5", shadow, 2.1) + line("M1.5 1l.5 3", shine, 0.4, 0.32),
        `translate(${30 + j * 5.6} ${429.7 - (j - 4) ** 2 * 0.18})`,
      ),
    );
    boot += path(
      `M38 ${head}Q37 ${y + 15} 39 378L38 387L32 397Q26 401 28 414Q41 424 62 420L77 416Q80 401 73 386Q76 363 74 ${head}L61 ${y - 1}Z`,
      url("shoe"),
      shadow,
      1.5,
    );
    boot += path(`M46 ${y}Q56 ${y - 4} 66 ${y}L65 393L44 397Z`, ink);
    boot += path(
      `M35 ${y}Q51 ${y + 3} 76 ${y - 1}L75 ${y + 6}Q58 ${y + 11} 36 ${y + 7}Z`,
      shoe,
      ink,
      1.2,
    );
    boot += line(`M36 ${y + 1}Q54 ${y + 4} 75 ${y}`, shine, 0.7, 0.42);
    boot += line(
      `M47 ${y + 8}L46 380L42 394M66 ${y + 7}L65 382L68 398`,
      ink,
      1.3,
    );
    boot += seam(`M44 ${y + 8}L43 378L39 394M68 ${y + 7}L68 382L71 396`);
    boot += paint(
      `M40 ${y + 9}L42 ${y + 9}L42 373L39 386L38 382Z`,
      shine,
      0.17,
    );
    boot += laces;
    boot += path(
      "M28 409Q31 393 44 391Q62 387 68 400Q72 407 68 415Q41 422 28 412Z",
      sneaker ? "#af9b86" : url("toe"),
    );
    boot += line(
      "M30 405Q38 390 57 394M32 407Q41 403 48 404M65 403L67 407",
      shine,
      0.72,
      0.19,
    );
    boot += seam("M30 401Q38 390 48 390Q65 388 71 403");
    boot += path(
      "M26 412Q47 423 79 413L79 419Q51 428 26 417Z",
      sole,
      ink,
      1.15,
    );
    boot += seam("M28 415Q47 425 78 416", shine, 0.82, 0.6);
    boot += line(
      "M31 423L42 425M46 425L57 425M62 424L71 422",
      shine,
      0.72,
      0.19,
    );
    if (!sneaker) {
      for (const row of skirt ? [y + 13, 379] : [382]) {
        boot += group(
          path("M-17 1Q0 -1 19 -6L20 1Q4 6 -17 8Z", shoe, ink, 1.2) +
            line("M-16 2Q3 0 18 -5", cyber ? accent : shine, 0.65, 0.38) +
            dot(-12, 4, 0.85, ink, steel) +
            dot(3, 2, 0.75, ink, steel) +
            dot(8, 1, 0.75, ink, steel) +
            buckle(-5, 3),
          `translate(55 ${row}) rotate(${right ? 4 : -2})`,
        );
      }
    } else {
      boot += path("M68 378L75 382L72 390L69 386L67 390Z", accent, ink);
      boot += line("M30 413Q41 418 56 416", "#5e423c", 1);
    }
    if (cyber)
      boot +=
        line("M33 421L48 424L61 423M71 392L74 397L75 405", accent, 1.9) +
        path("M31 404L38 398L54 397L64 402L67 411L54 413L31 411Z", dark, ink) +
        line("M35 405L39 401L53 400L61 404", light, 1.6) +
        line("M43 408H53", accent, 1.2);
    if (id === 1 || id === 7)
      boot +=
        line("M35 399Q48 391 61 397L64 401", ink, 0.95) +
        seam("M34 401Q48 393 60 399L63 403", shine, 0.65, 0.53) +
        arr(7, (i) =>
          line(`M${32 + i * 5} ${410 + (i % 3) * 1.25}l2 -3`, ink, 0.63, 0.54),
        );
    if (id === 6)
      boot +=
        line("M30 415Q49 422 76 416", accent, 1.1, 0.79) +
        group(
          path("M0 -7L2 -2L7 0L2 1L0 6L-2 2L-7 0L-1 -2Z", accent, ink, 0.6),
          "translate(50 404) rotate(-8)",
          0.65,
        );
    if (long)
      boot += line("M38 376L38 351M35 405Q43 399 55 402", accent, 1, 0.52);
    return boot;
  }
  function tights(right) {
    const d =
      "M48 211Q42 243 45 259Q47 282 44 297Q37 320 44 346L47 379H66Q67 358 72 332Q76 312 74 297Q72 282 82 256L88 211Z";
    return (
      path(d, url("leg"), ink, 1.2) +
      paint(d, url("mesh"), id === 0 ? 0.81 : 0.37) +
      paint(
        "M50 261Q50 283 47 294L44 320L47 333L50 311Q57 282 50 261Z",
        shine,
        0.1,
      ) +
      paint("M45 265Q61 274 76 267Q74 276 59 278Q51 276 45 265Z", ink, 0.27) +
      line(
        "M49 288Q54 284 63 286M49 285L59 283M45 319L46 311",
        shine,
        0.55,
        0.13,
      ) +
      paint(
        `M44 219L85 217L79 ${long ? 270 : 250}L46 ${long ? 265 : 247}Z`,
        shadow,
        0.34,
      ) +
      (right && id === 0
        ? group(
            path("M0 -7L2 -2L7 0L2 1L0 6L-2 2L-7 0L-1 -2Z", accent, ink, 0.6),
            "translate(58 262) rotate(-8)",
            0.65,
          )
        : "")
    );
  }
  function dress() {
    const h = [239, 0, 0, 258, 0, 245][id];
    const d = `M55 165L129 165Q139 183 150 ${h - 7}Q96 ${h + 8} 34 ${h - 6}Q46 180 55 165Z`;
    let fabric = path(d, id === 5 ? url("plaid") : url("drape"), ink, 1.45);
    fabric += clip(
      "pleats",
      d,
      arr(11, (i) => {
        const x = 38 + 10.7 * i,
          y = h - 6 + 8 * Math.sin((i / 10) * 3.14);
        const u = 55 + i * 7.4;
        return (
          paint(`M${u} 170L${x - 3} ${y}L${x + 4} ${y}Z`, shadow, 0.65) +
          line(`M${u} 174L${x} ${y}l4 -1`, ink, 0.85, 0.77) +
          paint(`M${u + 4} 183L${x + 4} ${y - 3}L${x + 8} ${y}Z`, shine, 0.16)
        );
      }) +
        paint(d, url("twill"), 0.6) +
        paint("M40 172L142 166L142 203Q96 191 42 204Z", ink, 0.37),
    );
    fabric += line(`M35 ${h - 11}Q92 ${h + 2} 149 ${h - 12}`, ink, 1.7);
    fabric += seam(`M35 ${h - 9}Q92 ${h + 5} 149 ${h - 10}`, shine, 0.55, 0.65);
    if (long) {
      fabric += line("M41 239Q89 254 145 238", accent, 2.45, 0.65);
      fabric += line("M42 235Q90 249 144 234", ink, 2.7);
      fabric += arr(24, (i) => {
        const x = 36 + i * 4.86,
          y = 251 + 7 * Math.sin((i / 23) * Math.PI);
        return group(
          path("M-3 -1Q-5 5 0 7Q5 5 3 -1Z", dark, ink, 0.7) +
            line("M-2 1Q0 7 2 1", accent, 0.7, 0.67) +
            dot(0, 1, 0.8, steel),
          `translate(${x} ${y})`,
        );
      });
      fabric += path(
        "M62 189Q68 216 89 224Q99 211 126 197Q89 206 62 189Z",
        dark,
        ink,
        0.9,
      );
      fabric += line("M67 198Q74 214 89 220L117 202", accent, 1.1, 0.78);
      fabric += group(
        path("M0 -7L5 -1L0 7L-5 -1Z", accent, steel, 1) +
          line("M0 5V21M-5 11H5", ink, 3.8) +
          line("M0 5V21M-5 11H5", steel, 2),
        "translate(89 220)",
      );
    }
    return fabric;
  }
  function chain(x, y, w, drop) {
    const count = Math.ceil(Math.hypot(w, drop * 2) / 3.2);
    return group(
      arr(count + 1, (i) => {
        const t = i / count;
        const angle = (Math.atan2(4 * drop * (1 - 2 * t), w) * 180) / Math.PI;
        return group(
          rect(-2.2, -1.2, 4.4, 2.4, "none", ink, 1, 1.9) +
            rect(-2.2, -1.2, 4.4, 2.4, "none", steel, 1, 0.86) +
            line("M-1 -1H1", shine, 0.48),
          `translate(${w * t} ${4 * t * (1 - t) * drop}) rotate(${angle}) scale(1 ${i % 2 ? 0.54 : 1})`,
        );
      }) +
        dot(0, 0, 2, steel, ink) +
        dot(w, 0, 2, steel, ink),
      `translate(${x} ${y})`,
    );
  }
  function pocket(right) {
    const textile = cyber ? dark : base;
    return group(
      paint("M2 -1H29V46L2 41Z", ink, 0.48) +
        path("M0 4H26L25 42L-2 38Z", textile, ink, 1.25) +
        path("M3 10H22L23 38L1 36Z", url("cloth"), ink, 0.72) +
        paint("M6 17L10 19L10 34L14 36L12 16Z", ink, 0.52) +
        line("M3 12L3 35L20 37", shine, 0.65, 0.25) +
        path("M-1 -1H27V13L15 17L-2 11Z", textile, ink, 1.15) +
        seam("M1 1L24 1L24 11L15 15L1 10Z") +
        dot(14, 11, 1.7, steel) +
        dot(14, 11, 0.81, ink) +
        (cyber
          ? line("M2 5H17M19 5H23", accent, 1.8)
          : line("M3 5L8 4M19 5H25", light, 0.8)),
      `translate(${cargo ? 33 : 39} ${right ? 241 : 249}) rotate(${right ? 6 : 2})`,
    );
  }
  function distress(x, y, scale, angle) {
    return group(
      path(
        "M-13 0L-8 -3L-2 -2L1 -5L6 -3L14 -5L11 1L13 5L8 5L4 8L0 6L-7 9L-8 6L-14 7L-10 3Z",
        dark,
        light,
        0.87,
      ) +
        paint("M-10 0L9 -2L11 4L-8 6Z", ink) +
        arr(9, (i) =>
          line(
            `M${-17 + (i % 4)} ${i * 1.6 - 5}q${14 + (i % 3)} ${(i % 3) * 1.5} ${28 + Math.sin(i) * 4} -1`,
            i % 3 ? "#ac9c90" : "#6d696b",
            i % 2 ? 0.5 : 0.84,
            0.72,
          ),
        ) +
        line("M-13 4L-17 10M5 6L7 12M-4 9L-2 14M15 0L17 -6", shine, 0.5, 0.5),
      `translate(${x} ${y}) rotate(${angle}) scale(${scale})`,
    );
  }
  function pants(right) {
    const edge = cyber ? 359 : sneaker ? 373 : id === 6 ? 381 : 371;
    const d = `M55 165L93 165L93 214L89 235Q90 253 86 274L88 290L85 298L88 324L85 341L88 346L83 ${edge - 8}Q86 ${edge + 6} 73 ${edge + 7}Q50 ${edge + 14} 33 ${edge + 4}L29 ${edge - 5}L33 ${edge - 11}L28 345L32 336L29 314L34 289L32 279L37 257L40 218Q44 184 55 165Z`;
    let fabric = path(d, url("cloth"), ink, 1.45);
    let marks =
      paint(
        "M37 249L55 219L52 282L44 300L44 338L32 343L40 310Z",
        shadow,
        0.37,
      ) +
      paint(
        "M73 221L71 267L83 280L83 319L76 339L75 358L65 348L72 314L64 288Z",
        shadow,
        0.35,
      ) +
      paint("M57 242L62 257L54 288L64 309L54 330L51 282Z", shine, 0.09) +
      line(
        "M47 194L40 274L35 304L36 340L39 353M87 228L82 289L84 326L78 349",
        ink,
        0.93,
        0.72,
      ) +
      seam("M49 195L42 274L37 304L38 340L41 353M85 228L80 289L82 326L76 349") +
      path("M44 195Q62 199 65 193Q61 219 39 228Z", base, ink, 0.98) +
      seam("M42 224Q56 218 63 198") +
      paint("M44 211Q56 206 59 199L43 202Z", shadow, 0.41) +
      line("M44 213L50 211M55 205L58 201", light, 0.75);
    for (const [x, y, size, flip] of [
      [35, 282, 30, 1],
      [84, 293, 25, -1],
      [32, 324, 26, 1],
      [87, 337, 32, -1],
      [30, edge - 21, 36, 1],
      [83, edge - 11, 34, -1],
      [32, edge - 9, 24, 1],
      [80, edge + 3, 32, -1],
      [89, 218, 25, -1],
    ]) {
      const offset = right ? 2 * Math.sin(y) * 3 : 0;
      marks += group(
        paint("M-2 -6Q9 -3 25 8L11 4L19 9L-3 3Z", shadow, 0.51) +
          line("M-1 -3Q9 0 25 8M0 4L7 6", ink, 0.73, 0.77) +
          line("M2 -5Q14 0 16 1M-1 6L9 8", shine, 0.75, 0.19),
        `translate(${x} ${y + offset}) scale(${(size / 25) * flip} 1)`,
      );
    }
    marks += paint(d, url("twill"), 0.59);
    if (cyber) {
      marks +=
        path("M46 282L66 277L79 284L76 316L63 327L41 317Z", dark, ink, 1.5) +
        path("M47 288L63 284L74 289L72 311L62 319L46 312Z", base, ink) +
        line("M48 291L65 287L73 291M46 309L63 314L70 309", light, 1.3) +
        line("M42 303V315L52 320M78 290L77 301M44 212L41 237", accent, 1.8) +
        path("M35 221L88 238V246L35 229Z", ink, ink) +
        buckle(66, 235) +
        line("M45 228L55 231", accent, 1.25);
    }
    if (sneaker) {
      marks += right
        ? distress(67, 254, 0.78, 11) +
          distress(57, 278, 1.25, -8) +
          distress(50, 318, 0.9, 4)
        : distress(57, 239, 0.91, -9) +
          distress(55, 262, 0.6, 13) +
          distress(60, 300, 1.31, -8) +
          distress(69, 322, 0.54, 4);
    }
    if (id === 6) {
      marks +=
        line("M46 221L36 293L35 331L39 357", accent, 1.6, 0.65) +
        path("M37 275L76 264L79 272L34 284Z", dark) +
        buckle(65, 272) +
        line("M41 278L53 275", accent, 1.1);
    }
    marks +=
      path(
        `M29 ${edge - 3}Q60 ${edge + 8} 86 ${edge - 4}L86 ${edge + 10}H29Z`,
        base,
        ink,
        1.1,
      ) + seam(`M30 ${edge}Q60 ${edge + 11} 84 ${edge - 1}`);
    fabric += clip("fold" + Number(right), d, marks);
    if (cargo) fabric += pocket(right);
    if (id === 7 && !right)
      fabric += group(pocket(false), "translate(11 161) scale(.67)");
    if ((id === 1 || id === 6 || id === 7) && !right) {
      fabric += chain(44, 205, 36, 29);
      if (id !== 7) fabric += chain(42, 205, 30, 38);
    }
    return fabric;
  }
  const both = arr(2, (i) => {
    const right = i === 1;
    return group(
      skirt ? tights(right) + boot(right) : boot(right) + pants(right),
      right ? "translate(184 0) scale(-1 1)" : "translate(0 0)",
    );
  });
  const lower = skirt
    ? dress()
    : path("M55 165H129L137 190Q93 198 47 190Z", dark, ink) +
      path("M89 190L100 190L99 211L93 219L88 215Z", base, ink) +
      line("M92 205L92 220", shadow, 0.98) +
      seam("M96 193L96 210L92 215") +
      buckle(92, 185, 1.4);
  return `<g stroke-linecap="round" stroke-linejoin="round">${defs + both + lower}</g>`;
};
