// Optional character studies. Run node art/sketches.cjs > lineup.svg
const heads = require("./heads.cjs"),
  tops = require("./tops.cjs"),
  legs = require("./legs.cjs");
const cells = Array.from({ length: 8 }, (_, id) => {
  let figure = legs(id) + tops(id) + heads(id);
  figure = figure
    .replace(/id="([^"]+)"/g, 'id="c' + id + '-$1"')
    .replace(/url\(#/g, "url(#c" + id + "-");
  return '<g transform="translate(' + id * 184 + ' 0)">' + figure + "</g>";
});
process.stdout.write(
  '<svg xmlns="http://www.w3.org/2000/svg" width="2944" height="880" viewBox="0 0 1472 440"><rect width="100%" height="100%" fill="#574858"/>' +
    cells.join("") +
    "</svg>",
);
