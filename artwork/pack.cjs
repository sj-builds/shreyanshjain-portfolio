process.chdir(__dirname);
const sharp = require("sharp"),
  fs = require("fs");
const dir = "../public/orbit/";
const rig = require("../src/data/rig.json");
async function pack() {
  const pieces = [];
  fs.mkdirSync(dir + "compact", { recursive: true });
  for (const { name, width, height, left, top } of rig) {
    let input = dir + "suit/" + name + ".webp";
    const { width: w, height: h } = await sharp(input).metadata();
    if (w != width || h != height) throw Error(name + " " + w + "x" + h);
    await sharp(input)
      .resize(Math.round(width * 0.64))
      .webp({ quality: 86 })
      .toFile(dir + "compact/" + name + ".webp");
    pieces.push({ input, left, top });
  }
  await sharp({ create: { width: 1248, height: 1248, channels: 4, background: "#00000000" } })
    .composite(pieces)
    .webp({ quality: 90 })
    .toFile(dir + "pilot.webp");
  let label =
    '<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><g font-family="Inter,DejaVu Sans" fill="white"><text x="66" y="258" font-weight="700" font-size="101" letter-spacing="-6">Shreyansh</text><text x="66" y="356" font-size="101" font-weight="700" letter-spacing="-6">Jain<tspan fill="#579aff">.</tspan></text><text x="71" y="441" font-size="28" fill="#c1d4ed">Full-stack development &amp; cybersecurity</text><text x="72" y="495" font-size="22" fill="#91baff">New Delhi, India</text></g></svg>';
  await sharp(dir + "earth.webp")
    .resize(1200, 630, { fit: "fill" })
    .composite([
      {
        input: await sharp(dir + "pilot.webp")
          .resize(600)
          .png()
          .toBuffer(),
        left: 599,
        top: 7,
      },
      { input: Buffer.from(label) },
    ])
    .png()
    .toFile("../public/images/og-image.png");
  fs.copyFileSync("../public/images/og-image.png", "../assets/banner.png");
}
pack();
