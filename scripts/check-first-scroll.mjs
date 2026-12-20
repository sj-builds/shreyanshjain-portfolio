// Start on the very first frame after load, without waiting for fonts, idle
// time or image.decode(). Optionally compare another local production preview.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const browser = await chromium.launch({
  channel: process.argv[2] === "msedge" ? "msedge" : "chrome",
});
const ports = [4175];
if (process.env.PORTFOLIO_BASELINE) ports.push(Number(process.env.PORTFOLIO_BASELINE));

async function sample(width, height, scale, port) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: scale > 1,
    isMobile: scale > 1,
    deviceScaleFactor: scale,
    serviceWorkers: "block",
    reducedMotion: "no-preference",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.firstScroll = new Promise((resolve) => {
      window.addEventListener(
        "load",
        async () => {
          const steps = [];
          const frame = () => new Promise(requestAnimationFrame);
          const first = await frame();
          let prev = first;
          const stats = [];
          for (let i = 1; i <= 100; i++) {
            const progress = (1 - Math.cos((Math.PI * i) / 50)) * 0.6;
            scrollTo({ top: innerHeight * progress, behavior: "instant" });
            const now = await frame();
            steps.push({ start: prev, duration: now - prev });
            prev = now;
            if (i === 21 || i === 50 || i === 100) {
              const hero = document.querySelector(".visor-stage");
              const suit = hero.querySelector(".float");
              const box = suit.getBoundingClientRect();
              const image = suit.querySelector(".poster").getBoundingClientRect();
              stats.push({
                inert: hero.inert,
                bottom: hero.getBoundingClientRect().bottom,
                planet: new DOMMatrixReadOnly(
                  getComputedStyle(hero.querySelector(".planet")).transform,
                ).m42,
                rig: new DOMMatrixReadOnly(getComputedStyle(hero.querySelector(".rig")).transform)
                  .m42,
                zoom: box.width / suit.offsetWidth,
                aligned: ["top", "left", "width", "height"].every(
                  (key) => Math.abs(box[key] - image[key]) < 1,
                ),
                alpha: Number(getComputedStyle(suit).opacity),
              });
            }
          }
          const paint = performance.getEntriesByName("first-contentful-paint")[0]?.startTime;
          resolve({ first, steps, stats, paint });
        },
        { once: true },
      );
    });
  });
  await page.goto("http://127.0.0.1:" + port + "/");
  const { first, steps, stats, paint } = await page.evaluate(() => window.firstScroll);
  const [middle, exit, home] = stats;
  assert.ok(
    stats.every((sample) => sample.aligned),
    "Pilot moved away from the visor",
  );
  if (port === ports[0]) {
    assert.ok(
      stats.every((step) => step.zoom < 1.05 && step.alpha === 1 && !step.inert),
      "Scrolling must never enlarge or hide the pilot " + JSON.stringify(stats),
    );
    assert.ok(middle.planet > 10 && middle.rig < -3, "Depth was missing on first scroll");
    assert.ok(exit.bottom < 1, "The hero did not clear the gallery");
    assert.ok(
      Math.abs(home.planet) < 1 && Math.abs(home.rig) < 1,
      "Reverse scroll did not return home",
    );
  }
  const [planet, poster] = await page.evaluate(() =>
    [".planet img", ".poster"].map(
      (selector) => new URL(document.querySelector(selector).currentSrc).pathname,
    ),
  );
  assert.deepEqual(errors, []);
  const ms = (n) => +n.toFixed(1);
  function summarize(samples) {
    if (!samples.length) return null;
    const times = samples.map((step) => step.duration).sort((a, b) => a - b);
    return {
      frames: times.length,
      median: ms(times[Math.ceil(times.length / 2) - 1]),
      p95: ms(times[Math.ceil(times.length * 0.95) - 1]),
      max: ms(times.at(-1)),
      over50ms: times.filter((x) => x > 50.5).length,
    };
  }
  console.log(
    port,
    width + "@" + scale,
    JSON.stringify({
      start: ms(first),
      firstPaint: paint ?? null,
      all: summarize(steps),
      afterPaint: summarize(steps.filter((step) => step.start >= paint)),
    }),
  );
  await page.close();
  return { planet, poster };
}

try {
  for (const [width, height, dpr] of [
    [1366, 768, 1],
    [390, 844, 2],
    [390, 844, 3],
  ]) {
    let assets;
    for (const port of dpr === 2 ? [...ports].reverse() : ports) {
      const next = await sample(width, height, dpr, port);
      if (assets) assert.deepEqual(assets, next);
      assets = next;
    }
  }
} finally {
  await browser.close();
}
