// Rebuild the optional room illustrations with Node and sharp.
const fs = require("node:fs"),
  path = require("node:path"),
  sharp = require("sharp");
const base = fs.readFileSync(path.join(__dirname, "room.svg"), "utf8");
function draw(name, content) {
  const svg = base.replace("</svg>", content + "</svg>");
  return sharp(Buffer.from(svg))
    .webp({ quality: 91 })
    .toFile(path.join(__dirname, "../assets/" + name + ".webp"));
}
function reflections(color) {
  return Array.from(
    { length: 38 },
    (_, i) =>
      `<path stroke="${color}" stroke-width="${1 + (i % 3)}" opacity=".28" d="M${424 + ((i * 73) % 137)} ${890 + ((i * 31) % 109)}h${7 + ((i * 19) % 26)}"/>`,
  ).join("");
}
const flowers = Array.from({ length: 9 }, (_, i) => {
  const x = 415 + ((i * 73) % 170),
    y = 98 + ((i * 131) % 218);
  return `<path d="M${x} 0v${y}" stroke="#372843" stroke-width="2"/><g transform="translate(${x} ${y}) rotate(${(i % 5) * 8})"><path d="M0-15L3-3L11 0L3 3L0 15L-3 3L-11 0L-3-3Z" fill="#edcce3" stroke="#58416c" stroke-width="1.5"/></g>`;
}).join("");
const vine = Array.from({ length: 25 }, (_, i) => {
  let y = i * 29 + 104,
    x = 573 + 15 * Math.sin(i * 0.68);
  return `<g transform="translate(${x} ${y}) rotate(${i % 2 ? 34 : -14})"><path d="M0-20L0 17" stroke="#332339" stroke-width="3"/><path d="M0 0Q-28 -19 -38 17Q-20 23 0 0Z" fill="${i % 3 ? "#443556" : "#7e558f"}" stroke="#302238" stroke-width="2"/><path d="M0 1L-30 13" stroke="#b48bbb" opacity=".55"/></g>`;
}).join("");
const sign =
  "M456 331Q379 238 428 218Q460 205 481 244Q517 193 544 224Q586 258 456 331ZM449 351L535 318";
const moon = "M519 354A60 60 0 1 0 546 441A54 54 0 0 1 519 354Z";
const light = `<defs><filter id="light" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="13"/></filter></defs>`;
Promise.all([
  draw(
    "violet",
    light +
      `<rect width="600" height="1000" fill="#5a3099" opacity=".39"/>${flowers}<path d="${moon}" fill="#f3cfff" filter="url(#light)"/><path d="${moon}" fill="#f0d7e2" stroke="#805594" stroke-width="3"/>${vine}${reflections("#e9c2fe")}`,
  ),
  draw(
    "neon",
    light +
      `<rect width="600" height="1000" fill="#0c1026" opacity=".59"/><path d="M494 313V480Q499 521 552 544V890" stroke="#140f20" stroke-width="5" fill="none"/><g stroke-linecap="round" fill="none"><path d="M21 0V139M0 824H600" stroke="#66cfde" filter="url(#light)" stroke-width="15"/><path d="M21 0V139M0 824H600" stroke="#8ac4db" stroke-width="3"/><path d="${sign}" stroke="#f55c99" stroke-width="24" filter="url(#light)"/><path d="${sign}" stroke="#ff859a" stroke-width="7"/><path d="${sign}" stroke="#fcd5dd" stroke-width="2"/></g>${reflections("#ec83b6")}`,
  ),
]).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
