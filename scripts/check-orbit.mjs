// Headless smoke check. Use only a local preview. No real mail or database access.
import projects from "../src/data/projects.json" with { type: "json" };
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const engines = createRequire(import.meta.url)("playwright-core");
const channel = process.argv[2] ?? "chromium";
const engine = channel === "msedge" ? "chromium" : channel;
const root = "http://127.0.0.1:4175/";
const out = ".cache/bubbles";
mkdirSync(out, { recursive: true });
const browser = await engines[engine].launch(
  engine === "chromium" ? { channel: channel === "msedge" ? "msedge" : "chrome" } : {},
);
try {
  for (const [width, height, touch, reduced] of [
    [1366, 768, false, false],
    [390, 844, true, false],
    [768, 1024, true, false],
    [667, 375, true, false],
    [320, 568, true, true],
    [280, 650, true, false],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      deviceScaleFactor: width === 390 ? 3 : width === 768 ? 2 : 1,
      isMobile: touch && engine !== "firefox",
      reducedMotion: reduced ? "reduce" : "no-preference",
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(12000);
    // Exercise the frame-based fallback even when the browser offers ScrollTimeline.
    if (width === 280)
      await p.addInitScript(() =>
        Object.defineProperty(window, "ScrollTimeline", { value: undefined }),
      );
    const errors = [],
      loads = [];
    await p.addInitScript(() => {
      const start = AudioBufferSourceNode.prototype.start;
      window.cues = 0;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.cues++;
        return start.apply(this, args);
      };
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    p.on("request", (r) => loads.push(r.url()));
    await p.route("**/api/contact", (r) => r.fulfill({ json: { success: true, ready: true } }));
    await p.goto(root);
    await p.waitForSelector(".signal-form:not([inert])", { state: "attached" });
    await p.evaluate(() => document.fonts.ready);
    const shot = async (name) =>
      p.screenshot({
        path: out + "/" + width + "-" + channel + "-" + name + ".jpg",
        quality: 90,
        scale: "css",
      });
    const press = (sel) => (touch ? p.locator(sel).tap() : p.locator(sel).click());
    const opened = (sel) => p.waitForSelector(sel + "[open]");
    const closed = (sel) => p.waitForSelector(sel + "[open]", { state: "detached" });
    const check = async (sel) => {
      const problem = await p.locator(sel).evaluate((el) => el.scrollWidth - el.clientWidth);
      assert.ok(problem <= 2, width + " overflow " + sel + " " + problem);
    };
    await check("html");
    await shot("home");
    const heroImages = await p.locator(".space img").evaluateAll(async (images) => {
      await Promise.all(images.map((img) => img.decode()));
      return images.map((img) => ({
        src: new URL(img.currentSrc).pathname,
        width: img.naturalWidth,
        height: img.naturalHeight,
      }));
    });
    const skyImage = heroImages[0].src;
    if (width === 390 || width === 768) assert.equal(skyImage, "/orbit/earth-4k.webp");
    if (width === 390 || width === 1366) assert.equal(heroImages[1].src, "/orbit/pilot-hd.webp");
    assert.equal(loads.filter((url) => url.includes("/orbit/pilot")).length, 1);
    if (width === 320) assert.equal(skyImage, "/orbit/earth-small.webp");
    assert.equal(loads.filter((url) => url.includes("/orbit/earth")).length, 1);
    for (const { width, height } of heroImages.slice(2))
      assert.ok(Math.abs(width / height - 900 / 545) < 0.01, "Bubble artwork aspect ratio changed");
    const accessible = await p.locator(".satellite").evaluateAll((nodes) =>
      nodes.every((node) => {
        const r = node.getBoundingClientRect();
        return (
          r.left >= 0 &&
          r.right <= innerWidth &&
          node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        );
      }),
    );
    assert.ok(accessible, "A bubble was obscured at " + width);
    assert.equal(await p.locator(".satellite").count(), projects.length);
    assert.equal(await p.locator("canvas, audio, iframe").count(), 0);
    const effects = await p.evaluate(() =>
      Array.from(
        new Set(
          document
            .getAnimations()
            .map((a) => a.animationName)
            .filter(Boolean),
        ),
      ).sort(),
    );
    const expected = [
      "astronaut-drift",
      "beacon",
      "earth-depth",
      "horizon-drift",
      "meteor-pass",
      "orbital-light",
      "pilot-depth",
      "plane-depth",
      "signal-pass",
      "sky-depth",
      "stellar-drift",
    ];
    assert.deepEqual(effects, reduced ? [] : expected);
    const sky = p.locator(".space .ambient-sky");
    assert.equal(await sky.isVisible(), !reduced);
    assert.equal(await sky.getAttribute("aria-hidden"), "true");
    const checkDrift = async (selector) => {
      const layer = p.locator(selector);
      const before = await layer.evaluate((el) => getComputedStyle(el).transform);
      await p.waitForFunction(
        ({ selector, before }) =>
          getComputedStyle(document.querySelector(selector)).transform !== before,
        { selector, before },
      );
    };
    assert.ok(!loads.some((x) => x.includes("/audio/")));
    if (!reduced) {
      const sample = (progress) =>
        p.evaluate(async (progress) => {
          const stage = document.querySelector(".visor-stage");
          const suit = stage.querySelector(".float");
          const heading = document.querySelector("#projects .section-title");
          const start = Math.max(0, stage.offsetHeight - innerHeight);
          scrollTo({
            top: progress === 0 ? 0 : start + innerHeight * progress,
            behavior: "instant",
          });
          for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
          const matrix = (s) =>
            new DOMMatrixReadOnly(getComputedStyle(document.querySelector(s)).transform);
          return {
            size: suit.getBoundingClientRect().width / suit.offsetWidth,
            top: heading.getBoundingClientRect().top,
            title: Number(getComputedStyle(heading).opacity),
            earth: matrix(".planet").m42,
            foreground: matrix(".rig").m42,
            stageTop: stage.getBoundingClientRect().top,
            y: scrollY,
          };
        }, progress);
      await Promise.all(
        [".pilot-drift", ".space .ambient-sky i:first-child", ".planet img"].map(checkDrift),
      );
      const initial = await sample(0);
      const middle = await sample(0.5);
      assert.ok(
        Math.abs(middle.stageTop + middle.y) < 1 && middle.size < 1.05,
        "Hero pinned or enlarged",
      );
      assert.ok(
        middle.earth > 10 && middle.foreground < -3,
        "Missing opposite depth movement " + JSON.stringify(middle),
      );
      const entered = await sample(0.97);
      assert.ok(entered.top < middle.top && entered.title > 0.99, "Gallery failed to enter");
      const reversed = await sample(0.5);
      assert.ok(
        Math.abs(reversed.earth - middle.earth) < 1 &&
          Math.abs(reversed.foreground - middle.foreground) < 1,
        "Parallax did not reverse",
      );
      const home = await sample(0);
      assert.ok(Math.abs(home.size - initial.size) < 0.04 && Math.abs(home.earth) < 1);
    } else {
      assert.equal(await p.locator(".sky-near").isVisible(), false);
      assert.equal(await p.locator(".rig").evaluate((el) => el.getAnimations().length), 0);
    }
    if (!touch) {
      const rect = await p.locator(".s0").boundingBox();
      await p.mouse.move(rect.x + 20, rect.y + 20);
      await p.mouse.down();
      await p.mouse.move(rect.x + 70, rect.y + 42, { steps: 4 });
      await p.mouse.up();
      assert.ok((await p.locator(".s0").boundingBox()).x > rect.x + 30);
      assert.equal(await p.locator("dialog[open]").count(), 0);
    }
    await press(".sound-toggle");
    await p.waitForSelector(".sound-toggle[aria-pressed=true]");
    await press(".s2");
    await opened(".detail");
    assert.equal(await p.locator("#project-title").innerText(), projects[2].title);
    assert.equal(await p.locator(".space[data-flying]").count(), reduced ? 0 : 1);
    const camera = () =>
      p.evaluate(() =>
        document
          .querySelector(".space")
          .getAnimations()
          .some((a) => a.animationName === "visor-flight"),
      );
    assert.equal(await camera(), !reduced);
    if (!reduced)
      assert.equal(
        await sky
          .locator("i")
          .first()
          .evaluate((el) => getComputedStyle(el).animationPlayState),
        "paused",
      );
    await p.keyboard.press("Escape");
    await closed(".detail");
    await press(".s0");
    await opened(".detail");
    await p.waitForTimeout(460);
    for (let i = 0; i < projects.length; i++) {
      const project = projects[i];
      assert.equal(await p.locator("#project-title").innerText(), project.title);
      const links = await p
        .locator(".detail .destinations a")
        .evaluateAll((els) => els.map((a) => a.getAttribute("href")));
      assert.deepEqual(
        links,
        [project.demo, project.repo && "https://github.com/sj-builds/" + project.repo].filter(
          Boolean,
        ),
      );
      await check(".detail");
      if (i === 2) await shot("project");
      await press('.detail [aria-label="Next project"]');
    }
    await press(".detail .dismiss");
    await closed(".detail");
    assert.equal(await p.locator(".space[data-flying]").count(), 0);
    assert.ok(await p.evaluate(() => window.cues > 0), "No sound effect played");
    await press(".sound-toggle");
    assert.equal(await p.locator(".sound-toggle").getAttribute("aria-pressed"), "false");
    assert.ok(loads.some((x) => x.endsWith("/visor-in.wav")));
    assert.ok(!loads.some((x) => /\.mp3|\.glb|\.mesh|\/music\//.test(x)));
    await press(".motion-switch:not(.sound-toggle)");
    await opened(".panel");
    await shot("settings");
    await check(".panel");
    assert.equal(await p.locator(".panel input[type=range]").count(), 1);
    await press(".palettes button:nth-child(2)");
    await p.waitForSelector("html[data-theme=Mars]", { state: "attached" });
    await press(".panel .dismiss");
    await closed(".panel");
    await press(".ask");
    await opened(".orbit-chat");
    await p.locator(".orbit-chat textarea").fill("Compare LokSrijan and EcoTwin");
    await press('.orbit-chat [aria-label="Ask"]');
    await p.waitForSelector(".transcript article");
    await check(".chat-inside");
    await shot("chat");
    await press('.orbit-chat [aria-label="Close Orbit"]');
    await closed(".orbit-chat");
    if (await p.locator(".menu").isVisible()) await press(".menu");
    await press('nav a[href="#projects"]');
    await p.waitForFunction(
      () => document.querySelector("#projects").getBoundingClientRect().top <= 115,
    );
    await p.waitForTimeout(350);
    if (!reduced) await checkDrift(".portfolio > .ambient-sky i:first-child");
    await press("#city button");
    await opened(".detail");
    assert.equal(await camera(), false);
    await p.keyboard.press("Escape");
    await closed(".detail");
    await p.evaluate(async () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      for (let i = 0; i < 48; i++) {
        scrollTo({ top: (max * (i % 11)) / 10, behavior: "instant" });
        await new Promise(requestAnimationFrame);
      }
      scrollTo({ top: max, behavior: "instant" });
    });
    await p.waitForFunction(
      () => document.querySelector(".talk").getAttribute("aria-current") === "location",
    );
    assert.ok(await p.locator(".signal-form").isVisible());
    if (!reduced) await checkDrift("#contact .ambient-sky i:first-child");
    await check("html");
    await press(".topbar .brand");
    await p.waitForFunction(() => scrollY < 2);
    assert.deepEqual(errors, []);
    console.log(channel, width, height, "OK");
    await p.close();
  }
} finally {
  await browser.close();
}
