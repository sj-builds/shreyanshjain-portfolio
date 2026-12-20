// Delay the application bundle to verify the *first* scroll without React.
// The page should keep its exact pose when the application becomes interactive.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const browser = await chromium.launch({
  channel: process.argv[2] === "msedge" ? "msedge" : "chrome",
});
const out = ".cache/bubbles";
mkdirSync(out, { recursive: true });

async function sample(width, height, dpr, theme, fallback = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    hasTouch: dpr > 1,
    isMobile: dpr > 1,
    reducedMotion: "no-preference",
    serviceWorkers: "block",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.addInitScript((name) => localStorage.setItem("sj-theme", name), theme);
  if (fallback)
    await page.addInitScript(() =>
      Object.defineProperty(window, "ScrollTimeline", { value: undefined }),
    );
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/assets/index-*.js", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("http://127.0.0.1:4175/", { waitUntil: "commit" });
    await page.locator("#hero .poster").waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator(".signal-form[inert]").count(), 1);
    assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
    assert.equal(
      await page.locator("html").getAttribute("data-view-timeline"),
      fallback ? null : "on",
    );
    const pose = (progress) =>
      page.evaluate(async (progress) => {
        if (progress !== null) scrollTo({ top: innerHeight * progress, behavior: "instant" });
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        const css = (s) => getComputedStyle(document.querySelector(s));
        const y = (s) => Math.round(new DOMMatrixReadOnly(css(s).transform).m42 * 10) / 10;
        return {
          y: scrollY,
          earth: y(".planet"),
          pilot: y(".rig"),
          type: [css("h1").fontWeight, css("h2").fontWeight],
          height: document.documentElement.scrollHeight,
          images: [...document.querySelectorAll(".space img")].map(
            (img) => new URL(img.currentSrc).pathname,
          ),
          // Browsers can defer the contact sky until the section is visible.
          // Compare the home scene here, then visit contact explicitly below.
          motion: document
            .getElementById("hero")
            .getAnimations({ subtree: true })
            .filter((a) => a.animationName)
            .map((a) => a.animationName)
            .sort(),
        };
      }, progress);
    const home = await pose(0);
    assert.equal(home.earth, 0);
    assert.equal(home.pilot, 0);
    const early = await pose(0.34);
    assert.ok(early.earth > 10 && early.pilot < -5, "Hero did not move before hydration");
    release();
    await page.waitForSelector(".signal-form:not([inert])", { state: "attached" });
    await page.waitForLoadState("load");
    const ready = await pose(null);
    assert.deepEqual(ready, early, "Hydration changed the scene");
    await pose(0);
    await page.screenshot({
      path: out + "/theme-" + theme + "-" + width + ".jpg",
      scale: "css",
      quality: 94,
    });
    const contact = await page.evaluate(async () => {
      const section = document.getElementById("contact");
      section.scrollIntoView({ behavior: "instant" });
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      return section
        .getAnimations({ subtree: true })
        .map((a) => a.animationName)
        .filter(Boolean)
        .sort();
    });
    assert.ok(contact.includes("horizon-drift") && contact.includes("signal-pass"));
    await pose(0);
    // A theme switch must keep the same animation instances and scroll position.
    await page.locator(".motion-switch:not(.sound-toggle)").click();
    await page.locator(".panel[open]").waitFor();
    await page.evaluate(() => {
      window.originalMotion = document
        .getAnimations()
        .filter((a) => a.animationName && a.effect.target.closest("main"));
    });
    for (const name of ["Mars", "Tokyo", "Aurora"]) {
      await page.locator(".palettes button").filter({ hasText: name }).click();
      await page.waitForSelector('html[data-theme="' + name + '"]', { state: "attached" });
      assert.ok(
        await page.evaluate(() => {
          const current = new Set(document.getAnimations());
          return (
            window.originalMotion.length > 0 && window.originalMotion.every((a) => current.has(a))
          );
        }),
        "Palette switch restarted motion",
      );
    }
    await page.keyboard.press("Escape");
    await page.locator(".panel[open]").waitFor({ state: "detached" });
    assert.deepEqual(errors, []);
    console.log(theme, width, "First scroll, hydration and palette switching OK");
    return { early, contact };
  } finally {
    release();
    await page.close();
  }
}

try {
  for (const [width, height, dpr] of [
    [1366, 768, 1],
    [390, 844, 3],
  ]) {
    let reference;
    for (const theme of ["Aurora", "Mars", "Tokyo"]) {
      const result = await sample(width, height, dpr, theme);
      if (reference)
        assert.deepEqual(result, reference, "Different layout or animations across themes");
      reference = result;
    }
  }
  await sample(390, 844, 2, "Mars", true);
} finally {
  await browser.close();
}
