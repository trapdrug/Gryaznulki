/* Hand-drawn tool silhouettes. A tiny, fixed grain tile avoids noisy animated
   textures while moving the cursor. Every SVG has its own paint references. */
const icons = (() => {
  const repeat = (count, draw) =>
    Array.from({ length: count }, (_, n) => draw(n)).join("");
  const fill = (d, color, width = 2) =>
    `<path d="${d}" fill="${color}" stroke-width="${width}"/>`;
  const line = (d, color, width = 1.5) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
  const dot = (x, y, r, c) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="none"/>`;
  const paint = (d, color = "url(#_base)") =>
    fill(d, color) + fill(d, "url(#_grain)", 0);
  const rotate = (angle, content) =>
    `<g transform="rotate(${angle} 50 42)">${content}</g>`;
  const glint = "#fff4e5";
  const shade = "#532d43";
  return [
    // Metal spray head and uneven jets
    paint(
      "M9 73L23 31C28 19 39 15 46 21L53 29L45 36L40 30Q36 27 33 34L20 77Z",
    ) +
      line("M14 68L26 32Q28 25 36 23", glint, 2) +
      line("M19 48L27 51M18 53L25 56M16 58L24 61", shade) +
      fill("M8 68L22 72L20 79L6 75Z", "#97788e") +
      rotate(
        -29,
        paint("M34 30Q36 12 49 11Q70 8 77 30Z") +
          line("M40 23Q44 14 54 14", glint, 2.5) +
          fill("M31 29Q54 18 80 28L79 36Q59 45 32 36Z", "#d4bbc6") +
          fill("M32 34C32 26 79 25 79 34C79 44 31 44 32 34Z", "#65546d") +
          repeat(7, (i) => dot(39 + i * 5.5, 34 + (i % 2) * 2, 1.3, glint)) +
          `<g stroke-dasharray="4 5 7 6">` +
          repeat(6, (i) =>
            line(
              `M${40 + 6 * i} ${37 + (i % 3) * 3}l${i * 4 - 10} ${34 + (i % 3) * 3}`,
              "#adcbdf",
              2.2,
            ),
          ) +
          "</g>",
      ),

    // Sponge with recessed pores and a darker side face
    rotate(
      -31,
      paint(
        "M10 28L91 30L91 48Q90 67 72 66Q51 61 24 66Q10 66 8 54Z",
        "#af6836",
      ) +
        line("M13 57Q16 62 25 62L34 60M59 57L75 61Q84 61 86 55", "#e6a154", 2) +
        paint(
          "M8 32Q8 14 24 14Q49 21 73 14Q90 12 91 29L90 41Q88 56 73 55Q48 50 24 55Q8 56 8 41Z",
        ) +
        line(
          "M12 34Q13 16 24 18L41 21M62 20L76 18Q82 17 85 23",
          "#ffe4a3",
          2.5,
        ) +
        repeat(42, (n) => {
          const x = 14 + ((n * 31) % 72),
            y = 22 + ((n * n + 13 * n) % 27),
            r = 0.7 + ((n * 17) % 8) * 0.21;
          return dot(x, y + 1, r, "#fff0ab88") + dot(x, y, r, "#89431d94");
        }),
    ),

    // Foam dispenser with star label
    fill("M51 19V10H37L28 14L26 10L37 5H65V11H58V20Z", "#dfccd5") +
      fill("M43 17H65L66 26H42Z", "#816079") +
      line("M46 20V23M50 20V23M54 20V23M58 20V23", glint, 1) +
      paint(
        "M42 25Q54 23 67 25Q78 27 78 39L77 71Q76 80 54 79Q31 79 30 72L29 37Q30 27 42 25Z",
      ) +
      line("M34 41Q33 31 43 29M34 69L35 73", glint, 3) +
      fill("M36 40Q54 43 71 40L71 67Q56 71 36 67Z", "#e7d6d7", 0.6) +
      fill(
        "M54 43L57 51L66 51L59 57L61 65L54 60L46 65L48 57L42 51L51 51Z",
        "#779b98",
        1,
      ) +
      [
        [22, 27, 6],
        [14, 20, 4],
        [12, 36, 3],
        [22, 40, 4],
      ]
        .map(
          ([x, y, r]) =>
            dot(x, y, r, "#d4c8dd") + dot(x - 1, y - 2, r * 0.37, glint),
        )
        .join(""),

    // Wooden scrub brush with individually inked tufts
    rotate(
      -23,
      paint("M14 38H87V57Q84 72 67 71H26Q11 69 14 56Z", "#936850") +
        repeat(14, (i) => {
          const x = 14 + i * 5,
            y = 65 + [0, 3, 2, 4, 0][i % 5];
          return (
            fill(`M${x} 41l-2 ${y - 43}l5 2l2 -3l3 -23Z`, "#cfad86", 1.3) +
            line(`M${x + 4} 50l-3 11`, "#f3d9b4", 1.6)
          );
        }) +
        paint(
          "M8 30Q8 15 26 15H71Q91 16 91 30V39Q89 52 72 53H25Q8 52 8 40Z",
          "#a87869",
        ) +
        paint(
          "M8 28Q10 13 27 13L69 14Q90 13 91 28Q90 42 73 42L24 43Q9 42 8 28Z",
        ) +
        fill(
          "M23 27Q25 20 48 20Q76 19 76 27Q75 34 48 35Q23 34 23 27Z",
          "#ae7e71",
          1,
        ) +
        line("M24 28Q39 34 72 29M16 22Q21 17 35 17", glint, 1.8),
    ),

    // Slim shampoo bottle with flip cap and crescent
    paint("M39 9Q41 4 51 4Q64 4 64 9L63 19H39Z", "#393041") +
      line("M41 10L62 10M44 7H51", "#d19eb9") +
      paint(
        "M39 17H63L64 25Q76 34 70 48Q67 54 71 67Q75 80 51 79Q28 80 31 68Q35 55 31 45Q28 34 38 25Z",
      ) +
      line("M39 32Q34 37 37 47M40 28L42 25M36 67L36 71", glint, 2.4) +
      fill("M40 36Q50 29 63 36L64 61Q53 68 39 61Z", "#503348", 0.8) +
      fill(
        "M58 42C51 32 37 46 46 55Q53 61 61 52C51 56 48 42 58 42Z",
        "#ffdaaa",
        0.3,
      ) +
      line("M59 44v5M57 47h4M45 61h14", "#f6d5bd", 1),

    // Towel stack, folded edges and stitching
    rotate(
      15,
      paint(
        "M16 53L27 16L82 11L87 50Q89 61 81 65L32 75Q14 79 16 53Z",
        "#95627f",
      ) +
        paint(
          "M16 56L21 33L77 25Q86 39 82 54L83 62L28 73Q15 73 16 56Z",
          "#c99ab3",
        ) +
        line("M25 67L74 57Q80 56 79 51L78 47", shade, 2) +
        line("M22 62L76 52", glint, 1.3) +
        paint(
          "M16 52L24 24Q25 17 34 16L76 7Q84 6 85 16L86 37Q85 43 77 44L28 55Q21 57 23 61L26 64Q14 65 16 52Z",
        ) +
        line("M22 41L77 30Q82 29 85 26M21 45L77 34Q83 33 85 30", "#ac788e") +
        line("M25 32L29 23L72 13M25 49L72 39", glint, 1.8) +
        `<g stroke-dasharray="2 3">` +
        line("M24 38L80 26", glint, 1.5) +
        "</g>",
    ),

    // Dryer with ribbed grille, switch and strain relief
    rotate(
      9,
      fill("M42 69L53 69L54 77H43Z", "#39283d") +
        line("M48 77Q53 82 61 79", "#201a24", 3) +
        paint("M29 36H53Q55 62 57 70Q51 75 40 73L34 53Z") +
        line("M41 50L45 69", "#f3bdc9", 2.3) +
        fill("M52 48H57V59H53Z", "#64425e", 1.3) +
        paint("M23 11Q48 9 77 20L78 39Q54 51 24 52Q10 50 10 31Q10 14 23 11Z") +
        fill("M75 19L92 15L92 43L75 39Z", "#7a5069") +
        line("M80 24L87 22M43 16L67 21", "#fad2de", 2) +
        fill("M10 31C10 6 37 3 37 31C37 58 10 58 10 31Z", "#db94b3", 1.5) +
        fill("M15 31C15 12 31 12 31 31C31 50 15 50 15 31Z", "#4d3048", 1.1) +
        line(
          "M19 22L27 22M16 27H30M16 32H30M17 37H29M20 42H26",
          "#c97f99",
          1.6,
        ) +
        line("M60 32H67M58 36H65M56 40H62", shade, 1.8),
    ),

    // Comb, widely spaced teeth and cutout handle
    rotate(
      -42,
      repeat(10, (i) =>
        fill(
          `M${35 + i * 6} 35l1 ${i === 9 ? 25 : 22}q2 3 3 0l1 -23Z`,
          "#e499b1",
          1.5,
        ),
      ) +
        paint(
          "M4 34Q4 28 11 28L92 28Q97 28 94 38L34 38Q21 47 7 41Q4 40 4 34Z",
        ) +
        line("M9 32L68 31M77 31L91 31", "#ffcfda", 1.8) +
        dot(13, 36, 3, shade) +
        line("M21 35H29M21 38H26", shade, 1.2),
    ),
  ];
})();

const toolPaint = [
  ["#f1d8da", "#ab8298", "#634b60"],
  ["#ffda80", "#e6a647", "#c78332"],
  ["#fff0e8", "#dbadc4", "#916582"],
  ["#fbe6da", "#d6b69f", "#b68170"],
  ["#ebbbd7", "#c080ac", "#7e4c77"],
  ["#fae0dc", "#d8afc6", "#b1829f"],
  ["#f4b4c6", "#db7eab", "#944c78"],
  ["#ffc8d4", "#d86a98", "#993d6b"],
];
let toolStamp = 0;
function icon(i, style = "default") {
  const [light, mid, dark] =
    style === "pink"
      ? ["#ffd7e2", "#dc739e", "#913259"]
      : style === "goth"
        ? ["#b49bbd", "#59405f", "#201829"]
        : toolPaint[i];
  const charm =
    style === "pink"
      ? '<path fill="#ffe7eb" stroke="#984668" d="M75 68Q55 50 68 48Q72 47 75 52Q80 44 86 50Q91 56 75 68Z"/>'
      : style === "goth"
        ? '<path stroke="#302539" fill="#d4becb" d="M72 44h6v7h7v6h-7v14h-6V57h-7v-6h7Z"/>'
        : "";
  const prefix = "paint" + toolStamp++;
  return `<svg viewBox="0 0 100 82" aria-hidden="true" stroke="#311e2b" stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <linearGradient id="${prefix}base" x2=".28" y2="1">
        <stop stop-color="${light}"/><stop offset=".62" stop-color="${mid}"/>
        <stop offset="1" stop-color="${dark}"/>
      </linearGradient>
      <pattern id="${prefix}grain" width="13" height="11" patternUnits="userSpaceOnUse" stroke-width="1.2">
        <path stroke="#53253845" d="M1 1l2 1m3 5h1m-4 2h0m6-6h0m2 6h1"/>
        <path stroke="#fff1d755" d="M2 5h0m4-3h1m2 4h0m-4 4h0m6-9h0"/>
      </pattern>
    </defs>${icons[i].replaceAll("#_", "#" + prefix)}${charm}
  </svg>`;
}
