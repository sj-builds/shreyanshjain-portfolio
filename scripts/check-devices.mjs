// Read-only release checks. Run browsers separately for comparable timing.
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const engines = createRequire(import.meta.url)("playwright-core");
const channel = process.argv[2] || "chromium";
const blink = ["chromium", "msedge"].includes(channel);
const engine = blink ? "chromium" : channel;
const browser = await engines[engine].launch(
  blink ? { channel: channel === "msedge" ? "msedge" : "chrome" } : {},
);
const site = process.env.LOCATION_URL || "http://127.0.0.1:4175/";
const themes = process.env.THEMES?.split(",") || ["Aurora", "Mars", "Tokyo"];
const steps = process.env.QUICK ? 4 : 16;
const layouts = process.env.VIEWS
  ? JSON.parse(process.env.VIEWS)
  : [
      [320, 568, 2],
      [390, 844, 3],
      [844, 390, 2],
      [768, 1024, 2],
      [1366, 768, 1],
      [1920, 1080, 1],
    ];
if (process.env.LARGE)
  layouts.push([280, 650, 1], [412, 915, 2.625], [1024, 768, 2], [3840, 2160, 1]);
mkdirSync(".cache", { recursive: true });
const results = [];
const path = ".cache/qa-" + channel + (process.env.LOCATION_URL ? "-public" : "-local") + ".json";
async function verify(width, height, dpr, theme) {
  const mobile = width < 1100;
  const p = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    hasTouch: mobile,
    isMobile: mobile && engine !== "firefox",
    reducedMotion: "no-preference",
    serviceWorkers: "block",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await p.addInitScript(
    ({ theme, steps }) => {
      localStorage.setItem("sj-theme", theme);
      window.checkTiming = new Promise((resolve) => {
        window.addEventListener(
          "load",
          async () => {
            const frame = () => new Promise(requestAnimationFrame);
            const end = document.documentElement.scrollHeight - innerHeight;
            let prev = await frame();
            const spans = [];
            const cycle = steps * 2;
            for (let step = 1; step <= cycle * 3; step++) {
              const y =
                step <= cycle
                  ? innerHeight * (1 - Math.cos((step * Math.PI) / steps)) * 0.6
                  : end * (1 - Math.abs((step % cycle) - steps) / steps);
              scrollTo({ top: y, behavior: "instant" });
              const next = await frame();
              spans.push([prev, next - prev]);
              prev = next;
            }
            const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime;
            function summarize(samples) {
              const list = samples.map((x) => x[1]).sort((a, b) => a - b);
              if (!list.length) return null;
              return {
                p95: +list[Math.ceil(list.length * 0.95) - 1].toFixed(1),
                max: +list.at(-1).toFixed(1),
                slow: list.filter((t) => t > 50.5).length,
              };
            }
            resolve({
              fcp,
              all: summarize(spans),
              first: summarize(spans.slice(0, cycle)),
              rapid: summarize(spans.slice(cycle)),
              afterPaint: fcp ? summarize(spans.filter(([start]) => start >= fcp)) : null,
            });
          },
          { once: true },
        );
      });
    },
    { theme, steps },
  );
  try {
    const response = await p.goto(site, { timeout: 60000 });
    assert.equal(response.status(), 200);
    const timing = await p.evaluate(() => window.checkTiming);
    await p.waitForFunction(
      () =>
        !document.querySelector("[data-loading-pilot],[data-loading-earth]") &&
        document.querySelector(".signal-form:not([inert])"),
    );
    const result = await p.evaluate(async () => {
      const $ = (selector) => document.querySelector(selector);
      const matrix = (selector) => new DOMMatrixReadOnly(getComputedStyle($(selector)).transform);
      const go = async (y) => {
        scrollTo({ top: y, behavior: "instant" });
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      };
      const hero = $("#hero"),
        pilot = $(".float");
      const home = matrix(".rig").m42;
      await go(hero.offsetHeight * 0.38);
      const mid = [
        matrix(".rig").m42,
        matrix(".planet").m42,
        pilot.getBoundingClientRect().width / pilot.offsetWidth,
      ];
      await go(document.documentElement.scrollHeight);
      const contact = $(".signal-form").getBoundingClientRect();
      const narrow = contact.left >= -1 && contact.right <= innerWidth + 1;
      await go(0);
      const heroImages = [...hero.querySelectorAll("img")];
      return {
        theme: document.documentElement.dataset.theme,
        app: $("script[type=module]").src.split("/").at(-1),
        home,
        mid,
        returned: matrix(".rig").m42,
        shown:
          heroImages.every((x) => x.complete && x.naturalWidth > 0) &&
          [pilot, $(".planet")].every((x) => Number(getComputedStyle(x).opacity) === 1),
        images: heroImages.map((x) => new URL(x.currentSrc).pathname),
        accessible: [...hero.querySelectorAll(".satellite")].every((button) => {
          const b = button.getBoundingClientRect();
          const x = b.left + b.width / 2,
            y = b.top + b.height / 2;
          return (
            b.left >= -1 &&
            b.right <= innerWidth + 1 &&
            (y >= innerHeight || button.contains(document.elementFromPoint(x, y)))
          );
        }),
        fits: narrow && document.body.scrollWidth <= innerWidth + 1,
        stars: $(".space .ambient-sky i").getAnimations().length > 0,
        projects: document.querySelectorAll(".work").length,
        weight: getComputedStyle($("h1")).fontWeight,
      };
    });
    const row = { width, height, dpr, theme, channel, steps, timing, result, errors };
    results.push(row);
    writeFileSync(path, JSON.stringify(results));
    console.log(width, theme, timing.first.max, timing.rapid.p95, timing.rapid.max, errors.length);
    assert.ok(
      result.theme === theme &&
        result.shown &&
        result.accessible &&
        result.fits &&
        result.stars &&
        result.projects === 4 &&
        result.images.length === 6,
      JSON.stringify(result),
    );
    assert.ok(
      Math.abs(result.home) < 1 &&
        result.mid[0] < -3 &&
        result.mid[1] > 10 &&
        result.mid[2] < 1.05 &&
        Math.abs(result.returned) < 1,
      JSON.stringify(result),
    );
    assert.deepEqual(errors, []);
    return {
      weight: result.weight,
      images: result.images,
      app: result.app,
      depth: result.mid.slice(0, 2).map((x) => Math.round(x)),
    };
  } finally {
    await p.close();
  }
}
const failures = [];
try {
  for (const size of layouts) {
    let previous;
    for (const name of themes) {
      try {
        const sample = await verify(...size, name);
        if (previous) assert.deepEqual(sample, previous);
        previous = sample;
      } catch (error) {
        const failure = [size[0], name, error.message];
        failures.push(failure);
        console.log(JSON.stringify(failure).slice(0, 440));
      }
    }
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, []);
console.log(channel, results.length, "cases verified");
