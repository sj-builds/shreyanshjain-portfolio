// Build each size directly from the original render, keeping full RGB and alpha.
const sharp = require("sharp");
const fs = require("node:fs");
const path = require("node:path");
const dir = path.resolve(__dirname, "../.cache/render");
const dest = path.resolve(__dirname, "../public");
async function emit(source, name, width) {
  const output = path.join(dest, name + ".webp");
  const result = await source
    .resize({ width, withoutEnlargement: true })
    .webp({ lossless: true, effort: 5 })
    .toFile(output);
  if (result.width !== width) throw Error("Undersized source for " + name);
  console.log(name, result.width, result.height, result.size);
}
async function pack(key) {
  if (key === "sky") {
    const pixels = fs.readFileSync(path.join(dir, "sky.rgb"));
    const raw = { width: 3840, height: 2560, channels: 3 };
    if (pixels.length !== raw.width * raw.height * 3) throw Error("Render sky.rgb at width 3840");
    for (const [name, w] of [
      ["earth-small", 1200],
      ["earth", 2250],
      ["earth-4k", 3840],
    ])
      await emit(sharp(pixels, { raw }), "orbit/" + name, w);
    return;
  }
  const input = path.join(dir, key + ".png");
  if (key === "pilot") {
    await emit(sharp(input), "orbit/pilot", 1536);
    await emit(sharp(input), "orbit/pilot-hd", 3072);
  } else {
    await emit(sharp(input), "work/" + key, 900);
    await emit(sharp(input), "work/" + key + "-hd", 1800);
  }
}
(async () => {
  const keys = ["sky", "pilot", "air", "city", "eco"];
  for (const key of keys)
    if (process.argv.length === 2 || process.argv.includes(key)) await pack(key);
})();
