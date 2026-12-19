// Run against the local production preview with WebGL 2 enabled in Chrome.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const root = "http://127.0.0.1:4175/";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
    ctx = p.context();
  const errors = [],
    media = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("requestfailed", (r) => console.log("Failure", r.url()));
  p.on("console", (m) => {
    if (m.type() === "error" || /webgl.*invalid/i.test(m.text()))
      errors.push(m.text().slice(0, 140));
  });
  p.on("request", (r) => {
    if (/\/(audio|music|work|api\/orbit)\//.test(r.url())) media.push(r.url());
  });
  await p.addInitScript(() => {
    window.lcp = window.shifts = 0;
    window.bad = [];
    for (const type of ["largest-contentful-paint", "layout-shift"])
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (type === "layout-shift") {
            if (!e.hadRecentInput) window.shifts += e.value;
          } else window.lcp = e.startTime;
        }
      }).observe({ type, buffered: true });
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (prog) {
      link.call(this, prog);
      if (!this.getProgramParameter(prog, this.LINK_STATUS)) bad.push(this.getProgramInfoLog(prog));
    };
  });
  await p.goto(root);
  await p.waitForSelector(".world.rendered");
  await p.waitForTimeout(1300);
  for (const frames of [540, 216]) {
    const stats = await p.evaluate(async (frames) => {
      const gl = document.querySelector(".camera").getContext("webgl2"),
        info = gl.getExtension("WEBGL_debug_renderer_info"),
        gpu = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
      const desc = { lcp, shifts, gpu, shaders: bad, glError: gl.getError() };
      const points = [...document.querySelectorAll("main .stop")].map((x) => x.offsetTop);
      const data = [];
      let last;
      for (let i = 0; i <= frames; i++) {
        const t = await new Promise(requestAnimationFrame);
        if (last) data.push(t - last);
        last = t;
        scrollTo({ top: (points[9] * i) / frames, behavior: "instant" });
      }
      const sorted = data.sort((a, b) => a - b);
      return {
        ...desc,
        n: data.length,
        median: sorted[frames / 2],
        p95: sorted[Math.floor(0.95 * frames)],
        stage: document.querySelector(".world").className,
      };
    }, frames);
    console.log(stats);
    assert.deepEqual(stats.shaders, []);
    assert.equal(stats.glError, 0);
    assert.equal(stats.stage, "world rendered");
  }
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  const cached = await p.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0]);
    return (await cache.keys()).map((r) => new URL(r.url).pathname);
  });
  console.log("Offline cached", cached.length);
  assert.ok(!cached.some((x) => /vault|private|api\/|admin|verify|work\//i.test(x)));
  assert.ok(cached.includes("/orbit/pilot-lite.glb"));
  await ctx.setOffline(true);
  await p.reload();
  await p.waitForSelector(".world.rendered");
  await p.waitForSelector(".signal-form:not([inert])");
  await p.keyboard.press("/");
  await p.fill(".orbit-chat textarea", "Show ResumeIQ");
  await p.locator(".orbit-chat textarea").press("Enter");
  await p.waitForSelector('[data-stop="resumeiq"]');
  assert.match(await p.locator("#resumeiq").innerText(), /Private project/);
  console.log("Offline navigation passed", media, errors);
  assert.deepEqual(errors, []);
  assert.deepEqual(media, []);
  await ctx.close();
  const q = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await q.goto(root + "#eco");
  await q.waitForSelector(".world.rendered[data-stop=eco]");
  await q.evaluate(() => {
    window.ext = document
      .querySelector(".camera")
      .getContext("webgl2")
      .getExtension("WEBGL_lose_context");
    ext.loseContext();
  });
  await q.waitForSelector(".world:not(.rendered)");
  await q.waitForTimeout(800);
  await q.evaluate(() => ext.restoreContext());
  await q.waitForSelector(".world.rendered[data-stop=eco]", { timeout: 6000 });
  console.log("Restored context");
  await q.goto("about:blank");
  await q.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name.startsWith("webgl") ? null : orig.call(this, name, ...args);
    };
  });
  await q.route("**/*.glb", (r) => r.abort());
  await q.goto(root + "#case/city");
  await q.waitForSelector(".world:not(.rendered)[data-stop=city] .suit-poster");
  await q.locator("#air").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await q.waitForSelector(".world[data-stop=air]");
  assert.equal(await q.locator("#air a").count(), 2);
  console.log("Fallback poster and links passed");
  await q.close();
  const n = await b.newPage({ javaScriptEnabled: false });
  await n.goto(root);
  assert.equal(await n.locator(".tourbar, .transport").count(), 0);
  assert.equal(await n.locator("main .stop").count(), 10);
  assert.equal(await n.locator(".project a").count(), 5);
  console.log("Prerendered chapters and project links passed");
  await n.close();
} finally {
  await b.close();
}
