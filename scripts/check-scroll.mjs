// Start a production preview on port 4175. This only visits localhost.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const browser = await chromium.launch({ channel: process.argv[2] ?? "chrome" });
try {
  for (const [width, height, rate] of [
    [1366, 768, 1],
    [390, 844, 4],
  ]) {
    const phone = width < 500;
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: phone,
      hasTouch: phone,
      deviceScaleFactor: phone ? 2 : 1,
      serviceWorkers: "block",
      reducedMotion: "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    await p.route("**/api/contact", (r) => r.fulfill({ json: { ready: true } }));
    if (phone)
      await p.addInitScript(() => Object.defineProperty(navigator, "deviceMemory", { value: 2 }));
    await p.goto("http://127.0.0.1:4175/");
    await p.waitForSelector(".world.rendered");
    const client = await p.context().newCDPSession(p);
    await client.send("Emulation.setCPUThrottlingRate", { rate });
    await p.waitForTimeout(700);
    // Reverse scroll direction every 24 frames, crossing the entire document each time.
    const stats = await p.evaluate(async () => {
      const end = document.querySelector("#contact").offsetTop,
        world = document.querySelector(".world"),
        times = [],
        long = [],
        seen = new Set();
      const watcher = new PerformanceObserver((list) =>
        long.push(...list.getEntries().map((e) => Math.round(e.duration))),
      );
      watcher.observe({ type: "longtask" });
      const step = () => new Promise(requestAnimationFrame);
      let last = await step();
      for (let i = 1; i <= 240; i++) {
        const fraction = Math.abs(24 - (i % 48)) / 24;
        scrollTo({ top: end * (1 - fraction), behavior: "instant" });
        const now = await step();
        times.push(now - last);
        last = now;
        seen.add(world.dataset.stop);
      }
      await step();
      await step();
      watcher.disconnect();
      times.sort((a, b) => a - b);
      return {
        median: times[120].toFixed(1),
        p95: times[228].toFixed(1),
        worst: times.at(-1).toFixed(1),
        long,
        chapters: seen.size,
        stop: world.dataset.stop,
        gl: document.querySelector(".camera").getContext("webgl2").getError(),
      };
    });
    console.log({ width, rate, ...stats });
    assert.equal(stats.gl, 0);
    assert.equal(stats.stop, "hero");
    assert.equal(stats.chapters, 10);
    await p.waitForSelector(".world.rendered");
    if (phone) {
      const touch = (type, y) =>
        client.send("Input.dispatchTouchEvent", { type, touchPoints: y ? [{ x: 176, y }] : [] });
      for (let k = 0; k < 3; k++) {
        await touch("touchStart", 660);
        for (let y = 570; y > 48; y -= 100) await touch("touchMove", y);
        await touch("touchEnd");
      }
    } else {
      await p.mouse.move(700, 330);
      // A wheel step should travel in smaller increments and stop between anchors.
      await p.mouse.wheel(0, 240);
      await p.waitForFunction(() => scrollY > 0 && scrollY < 240);
      await p.waitForFunction(() => Math.abs(scrollY - 240) < 1);
      await p.mouse.wheel(0, 480);
      await p.waitForFunction(() => scrollY > 260);
      await p.mouse.wheel(0, -120);
      const reversal = await p.evaluate(() => scrollY);
      await p.waitForTimeout(520);
      assert.ok((await p.evaluate(() => scrollY)) < reversal, "scroll should reverse immediately");
      for (let i = 0; i < 14; i++) await p.mouse.wheel(0, 720);
    }
    await p.waitForFunction(() => scrollY > 900);
    await p.keyboard.press("Home");
    await p.waitForFunction(() => scrollY === 0);
    await p.locator(".follow").click();
    await p.waitForTimeout(155);
    await p.mouse.wheel(0, 3100);
    await p.waitForTimeout(1080);
    assert.ok(
      await p.evaluate(() => scrollY > 2000),
      "user scroll should interrupt camera movement",
    );
    await p.keyboard.press("End");
    await p.waitForSelector('.world.rendered[data-stop="contact"]');
    await p.keyboard.press("Home");
    await p.waitForSelector('.world.rendered[data-stop="hero"]');
    assert.deepEqual(errors, []);
    console.log("Native input, interrupt and endpoints passed", width);
    await p.close();
  }
} finally {
  await browser.close();
}
