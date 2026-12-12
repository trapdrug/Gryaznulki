// Layered ink and wash clothing, coordinates shared with heads and legs
module.exports = function top(id) {
  const skin = id === 4 ? "#a56b51" : "#e4b7a3";
  const [fabric, light, trim] = [
    ["#302932", "#534853", "#cbbab7"],
    ["#bcb0a5", "#ece1d9", "#3a2f3e"],
    ["#372f39", "#584856", "#c49ba6"],
    ["#201c2b", "#443950", "#876188"],
    ["#292936", "#555366", "#68a9a0"],
    ["#563449", "#824c5a", "#dfb36a"],
    ["#29202e", "#523955", "#886486"],
    ["#492633", "#774350", "#ccaf9c"],
  ][id];
  const tee = id === 1 || id === 2,
    jacket = [4, 5, 7].includes(id),
    goth = id === 3,
    hood = id === 0;
  let seed = 130 + id;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const pair = (s) =>
    s + '<g transform="translate(184 0) scale(-1 1)">' + s + "</g>";
  const path = (d, c = "none", w = 0.85, line = "#160f1c") =>
    `<path d="${d}" fill="${c}" stroke="${line}" stroke-width="${w}"/>`;
  const dot = (x, y, r, c) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const foil = "#d3c5bd";
  const chain = (w, h) =>
    rep(39, (i) => {
      let a = (Math.PI * i) / 38,
        x = 92 + w * Math.cos(a),
        y = 75 + h * Math.sin(a);
      return (
        dot(x, y, 1.12, "#201823") +
        dot(x, y, 0.76, i % 3 ? "#a99a94" : "#e4ddda") +
        dot(x + 0.2, y + 0.3, 0.45, "#4d4249")
      );
    });
  const edge = tee ? 204 : goth ? 182 : 187;
  let sleeves = pair(
    path(
      "M22 211Q21 223 27 226L33 237Q37 241 38 234L33 223Q40 234 43 229L38 211Z",
      skin,
    ) +
      path("M27 221L34 234M31 221L36 231M34 220L41 229", "none", 0.55) +
      path("M36 116L58 125L46 219Q35 225 20 217L27 170Z", "#342b39") +
      rep(tee ? 10 : 0, (i) =>
        path(
          `M${29 - i * 0.8} ${136 + 8 * i} l22 5 -1 4 -22 -4Z`,
          id === 2 ? "#a5908f" : "#16131d",
          0.5,
        ),
      ) +
      path("M20 205L46 211L46 219L19 213Z", "#1a1720") +
      rep(6, (i) => dot(22 + 4 * i, 209 + i, 1, foil)) +
      path(
        tee
          ? "M69 77Q48 79 42 92L20 137L51 150L65 127Z"
          : "M63 77Q46 79 41 96L30 138L26 143L26 151L17 185L19 192L16 197L22 211Q32 218 46 217L54 207L51 195L62 157L67 97Z",
        "url(#cloth)",
      ) +
      path(
        tee
          ? "M52 93L39 132L26 134L51 147L64 113Z"
          : "M50 106L44 153L30 153L48 159L37 166L46 166L33 195L23 192L44 205L30 205L44 214L55 187L60 126Z",
        "#130f1b85",
        0,
      ) +
      path(
        tee
          ? "M24 134L53 146M32 129L48 127L42 131"
          : "M32 140L43 145L32 145M25 168L33 163L21 185M18 194L40 210M20 207L44 213M36 130L42 111",
        "none",
        0.74,
      ) +
      path(
        tee
          ? "M26 133L40 104M26 137L50 147"
          : "M44 97L34 136M30 147L37 148M23 179L35 160M23 202L40 210",
        "none",
        1,
        light,
      ) +
      (id === 6
        ? rep(7, (i) =>
            path(
              `M${40 - i * 3.35} ${99 + i * 15} l20 6 -1 8 -21 -7Z`,
              trim,
              0.5,
            ),
          )
        : ""),
  );
  let body =
    `<defs><linearGradient id="cloth" x1="0%" y1="0%" x2="95%" y2="30%"><stop stop-color="${fabric}"/><stop offset=".24" stop-color="${light}"/><stop offset=".67" stop-color="${fabric}"/><stop offset="1" stop-color="#251b29"/></linearGradient>
<clipPath id="torso"><path d="M75 72Q55 74 50 91L47 124L53 143L45 ${edge}Q92 ${edge + 10} 139 ${edge}L131 144L137 119L132 88Q126 75 109 72Z"/></clipPath></defs>` +
    path("M82 49L81 69L64 79L92 100L120 79L103 69L102 49Z", skin) +
    path("M82 55L102 55L102 70L94 78L79 72Z", "#693d4680", 0) +
    path("M80 66Q92 69 104 66L104 71Q92 74 80 71Z", "#201724") +
    dot(92, 72, 2.7, foil) +
    dot(92, 72, 1.8, "#2c1c25") +
    sleeves +
    path(
      `M75 72Q55 74 50 91L47 124L53 143L45 ${edge}Q92 ${edge + 10} 139 ${edge}L131 144L137 119L132 88Q126 75 109 72Q92 91 75 72Z`,
      "url(#cloth)",
    ) +
    '<g clip-path="url(#torso)">' +
    (id === 6
      ? rep(8, (i) =>
          path(`M39 ${78 + i * 16}q46 9 110 0v8q-62 7-110 0Z`, trim, 0.45),
        )
      : "") +
    (id === 7
      ? rep(
          10,
          (i) =>
            path(
              `M${40 + i * 11} 70v145M40 ${78 + i * 12}h104`,
              "none",
              4,
              "#1c152181",
            ) +
            path(
              `M${43 + i * 11} 70v145M40 ${81 + i * 12}h104`,
              "none",
              0.5,
              trim,
            ),
        )
      : "") +
    pair(
      path(
        "M48 91L63 121L49 108L66 130L58 142L84 169L59 157L71 165L48 157L71 182L48 177L73 208L41 201Z",
        "#150f1e68",
        0,
      ) +
        path(
          "M54 100L61 118M50 128L67 142L59 140M52 148L73 161M49 172L62 179L58 171M52 179L60 185",
          "none",
          0.65,
          "#1a111da1",
        ) +
        path(
          "M53 109L61 123M51 130L59 139M54 153L69 164M56 185L66 188",
          "none",
          0.78,
          light,
        ),
    ) +
    rep(340, () =>
      path(
        `M${44 + rand() * 96} ${80 + rand() * 125}l${rand() * 2.4} ${rand() * 1.7}`,
        "none",
        rand() * 0.45,
        rand() < 0.5 ? "#ecd9d340" : "#140f19aa",
      ),
    ) +
    "</g>" +
    path(`M46 ${edge - 4}q46 10 92 0`, "none", 0.6, light);
  if (jacket)
    body +=
      path("M74 76Q92 88 110 76L115 190H69Z", "#221f2a") +
      pair(
        path("M71 72L59 94L68 95L61 107L72 147L80 96Z", light) +
          path("M75 88L70 187", "none", 1.6, foil) +
          path("M53 116L68 119L67 137L56 139Z", fabric) +
          path("M53 116L68 119L67 125L59 128Z", light) +
          dot(61, 123, 1.1, foil) +
          rep(9, (i) => dot(72, 107 + i * 9, 0.85, "#110e18")),
      );
  if (hood)
    body +=
      pair(
        path("M82 83Q58 79 63 63Q44 65 47 90L73 98L90 87Z", fabric) +
          path("M52 85Q64 94 79 89M75 88L72 132", "none", 1.25, light) +
          dot(74, 89, 2, foil) +
          path("M74 90L72 131", "none", 0.87, foil),
      ) +
      path(
        "M71 150H113Q114 164 129 168V181Q94 188 55 181V168Q71 164 71 150Z",
        fabric,
      ) +
      path(
        "M69 157L57 170M115 157L127 170M60 179Q91 185 124 179",
        "none",
        0.7,
        light,
      );
  if (goth)
    body +=
      pair(
        path("M84 83L64 75L60 93Z", trim) +
          path("M62 110L76 142L72 182L87 187L91 136Z", fabric) +
          rep(
            8,
            (i) =>
              dot(85, 139 + i * 6, 1.3, foil) +
              path(`M85 ${139 + i * 6}l14 6`, "none", 0.95, trim),
          ),
      ) +
      chain(23, 25) +
      chain(30, 39) +
      path("M90 110h4v8h5v3h-5v12h-4v-12h-5v-3h5Z", foil);
  else {
    body += chain(18, 19);
    if (id === 1 || id === 5)
      body += path(
        "M92 102L98 118L114 119L102 129L106 145L92 136L78 145L82 129L70 119L86 118Z",
        trim,
      );
    else
      body +=
        pair(
          path("M91 120Q84 108 74 111L81 123L76 129L82 137L90 128Z", trim) +
            dot(84, 119, 3, fabric) +
            dot(85, 118, 1, trim) +
            path(
              "M91 115L85 103L82 102M88 128L83 143M80 124L86 126",
              "none",
              0.75,
              trim,
            ) +
            rep(15, (i) =>
              path(
                `M${75 + i} ${110 + rand() * 20}l${rand() * -6} ${rand() * 14 - 7}`,
                "none",
                0.6,
                trim,
              ),
            ),
        ) + path("M92 113L94 120L92 134L90 120Z", trim);
  }
  return '<g stroke-linejoin="round" stroke-linecap="round">' + body + "</g>";
};
