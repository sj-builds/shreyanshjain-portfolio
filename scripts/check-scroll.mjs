// Time a first traversal and a repeat separately on the local production preview.
// Compare measurements on the same machine. Frame intervals depend on display refresh.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const browser = await chromium.launch({
  channel: process.argv[2] === "msedge" ? "msedge" : "chrome",
});

async function measure(page, cdp) {
  const metrics = async () =>
    Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]),
    );
  const before = await metrics();
  const result = await page.evaluate(async () => {
    const end = document.documentElement.scrollHeight - innerHeight;
    const intervals = [];
    let previous;
    const tasks = [];
    const observer = new PerformanceObserver((list) => tasks.push(...list.getEntries()));
    observer.observe({ entryTypes: ["longtask"] });
    for (let frame = 0; frame <= 120; frame++) {
      const now = await new Promise(requestAnimationFrame);
      if (previous !== undefined) intervals.push(now - previous);
      previous = now;
      // Fifteen frames in each direction, four full returns.
      scrollTo({ top: end * (1 - Math.abs((frame % 30) - 15) / 15), behavior: "instant" });
    }
    tasks.push(...observer.takeRecords());
    observer.disconnect();
    intervals.sort((a, b) => a - b);
    return {
      median: intervals[59],
      p95: intervals[113],
      max: intervals[119],
      longTasks: tasks.length,
    };
  });
  const after = await metrics();
  const ms = (n) => +n.toFixed(1);
  return {
    medianMs: ms(result.median),
    p95Ms: ms(result.p95),
    maxMs: ms(result.max),
    longTasks: result.longTasks,
    scriptMs: ms((after.ScriptDuration - before.ScriptDuration) * 1000),
    styleMs: ms((after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000),
    layouts: after.LayoutCount - before.LayoutCount,
  };
}
async function checkNavigation(page, id) {
  await page.waitForFunction(
    (id) => document.querySelector(".topbar [aria-current]")?.hash === "#" + id,
    id,
  );
  assert.equal(await page.locator(".topbar [aria-current]").count(), 1);
}
try {
  for (const [width, height, scale] of [
    [1366, 768, 1],
    [390, 844, 2],
  ]) {
    const mobile = width < 600;
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: scale,
      hasTouch: mobile,
      isMobile: mobile,
      serviceWorkers: "block",
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:4175/");
    await page.waitForSelector(".signal-form:not([inert])", { state: "attached" });
    await page.evaluate(() => document.fonts.ready);
    for (const label of ["first", "repeat"]) {
      console.log(width, label, JSON.stringify(await measure(page, cdp)));
      await checkNavigation(page, "hero");
    }
    // Cover native input separately from the deterministic timing loop.
    if (mobile) {
      const point = (y) => [{ x: width / 2, y }];
      const touch = (type, touchPoints) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
      await touch("touchStart", point(height - 80));
      for (let y = height - 120; y >= 80; y -= 90) await touch("touchMove", point(y));
      await touch("touchEnd", []);
    } else {
      await page.mouse.wheel(0, 1500);
      await page.mouse.wheel(0, 1100);
    }
    await page.waitForFunction(() => scrollY > 100);
    await page.evaluate(() =>
      scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }),
    );
    await checkNavigation(page, "contact");
    await page.locator(".topbar .brand").click();
    await page.waitForFunction(() => scrollY < 1);
    await checkNavigation(page, "hero");
    await page.locator(".s0").click();
    await page.waitForSelector(".space[data-flying]");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".detail[open]", { state: "detached" });
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
