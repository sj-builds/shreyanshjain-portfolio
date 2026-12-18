// Headless smoke check. Use only a local preview. No real mail or database access.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const engines = createRequire(import.meta.url)("playwright-core");
const engine = process.argv[2] ?? "chromium";
const root = "http://127.0.0.1:4174/";
const out = ".cache/review/" + engine;
mkdirSync(out, { recursive: true });
const browser = await engines[engine].launch(
  engine === "chromium" ? { channel: "chrome", args: ["--enable-unsafe-swiftshader"] } : {},
);
try {
  const context = await browser.newContext({
    serviceWorkers: "block",
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  const p = await context.newPage();
  const errors = [],
    audio = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (req) => {
    if (/\/(audio|music)\//.test(req.url())) audio.push(req.url());
  });
  p.setDefaultTimeout(6000);
  const shot = async (name) => p.screenshot({ path: out + "/" + name + ".jpg", quality: 87 });
  const wait = (n) => p.waitForTimeout(n);
  const scroll = async (id) => {
    await p.evaluate(
      (id) => document.querySelector(id).scrollIntoView({ behavior: "instant" }),
      id,
    );
    await wait(110);
  };
  const click = (selector) => p.locator(selector).first().click();
  const close = async () => {
    await p.keyboard.press("Escape");
    await p.waitForSelector(".detail[open]", { state: "detached" });
  };
  const title = () => p.locator("#project-title").innerText();
  let submits = 0;
  await p.route("**/api/contact", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { ready: true } });
    submits++;
    const data = route.request().postDataJSON();
    if (data.step === "verify" && data.code === "000000")
      return route.fulfill({ status: 400, json: { error: "WRONG_CODE", remaining: 4 } });
    return route.fulfill({
      json:
        data.step === "verify"
          ? { success: true, step: "delivered" }
          : { success: true, step: "code", id: "local-fixture", expiresIn: 600, resendIn: 60 },
    });
  });
  await p.goto(root);
  await p.waitForSelector(".signal-form:not([inert])");
  assert.equal(await p.locator(".camera").count(), 0);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1440, 900],
    [2560, 1080],
    [683, 384],
  ]) {
    await p.setViewportSize({ width, height });
    await scroll("#hero");
    await shot("home-" + width);
    const layout = await p.evaluate(() => {
      const rect = (k) => document.querySelector(k).getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        controls: Array.from(document.querySelectorAll(".satellite,.intro .actions a,.brief,.ask"))
          .filter((e) => {
            const b = e.getBoundingClientRect();
            return b.x < 0 || b.right > innerWidth + 1 || b.bottom > rect("#hero").bottom + 2;
          })
          .map((e) => e.className),
        header: rect(".availability").top - rect(".topbar").bottom,
      };
    });
    if (layout.overflow > 0 || layout.controls.length || layout.header < -2)
      console.log("Check layout", width, layout);
    await scroll("#projects");
    await shot("projects-" + width);
    await click("#air .case-links button");
    assert.equal(await title(), "NCRAirLens");
    const extra = await p.locator(".detail").evaluate((el) => el.scrollWidth - el.clientWidth);
    assert.ok(extra < 3, "Overflow in dialog at " + width + " by " + extra);
    await close();
  }
  console.log("Viewports complete");
  await p.setViewportSize({ width: 1366, height: 768 });
  await scroll("#projects");
  await p.locator("#air .plot input").press("Home");
  assert.match(await p.locator("#air output").innerText(), /205.6/);
  await click("#air .choice button:last-child");
  await p.locator("#air .plot input").press("End");
  assert.match(await p.locator("#air output").innerText(), /279.0/);
  await click("#air summary");
  assert.equal(await p.locator("#air tbody tr").count(), 12);
  await click("#air summary");
  await scroll("#vault");
  await click("#vault .case-links button");
  await click(".dial");
  assert.match(await p.locator(".example pre").innerText(), /studio.example/);
  await shot("vault");
  await click(".model-nav button:last-child");
  await click(".reports .choice button");
  await shot("city");
  await click(".reports .choice button");
  await click(".reports .choice button:last-child");
  await click(".model-nav button:last-child");
  await click(".blocks button");
  assert.match(await p.locator(".campus output").innerText(), /1,450/);
  await shot("eco");
  await Promise.all([p.waitForEvent("load"), p.evaluate(() => location.reload())]);
  await p.waitForSelector(".detail[open]");
  assert.equal(await title(), "EcoTwin AI");
  await p.goBack();
  await p.waitForSelector(".detail[open]", { state: "detached" });
  await p.goForward();
  await p.waitForSelector(".detail[open]");
  assert.equal(await title(), "EcoTwin AI");
  await click(".modes button:last-child");
  await p.waitForSelector(".model-tools");
  await click(".xray");
  await click('[aria-label="Immersive view"]');
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("immersive");
  await click('[aria-label="Exit immersive view"]');
  await close();
  await p.setViewportSize({ width: 1366, height: 768 });
  await scroll("#hero");
  await click(".brief");
  await p.waitForSelector(".references");
  await shot("brief");
  await p.locator(".references button").filter({ hasText: "NCRAirLens" }).first().click();
  assert.equal(await title(), "NCRAirLens");
  await close();
  assert.equal(await p.evaluate(() => document.activeElement.className), "brief");
  await scroll("#about");
  await click(".proof a");
  assert.equal(await title(), "NCRAirLens");
  await close();
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute("href")), "#case/air");
  await scroll("#contact");
  await shot("contact");
  await p.fill('[name="name"]', "Demo Visitor");
  await p.fill('[name="email"]', "demo@example.com");
  await p.fill('[name="message"]', "Test message for a local fixture.");
  await click(".signal-form [type=submit]");
  await p.fill('[name="otp"]', "000000");
  await click(".code-entry [type=submit]");
  await p.getByText(/4 tries/).waitFor();
  assert.equal(await p.locator(".signal-trace").count(), 0);
  await p.fill('[name="otp"]', "123456");
  await click(".code-entry [type=submit]");
  await p.waitForSelector(".signal-again");
  assert.equal(await p.locator(".signal-trace").count(), 1);
  assert.equal(submits, 3);
  assert.equal(audio.length, 0);
  await scroll("#hero");
  await click(".bar-controls .motion-switch:not(.sound-toggle)");
  for (const theme of ["Mars", "Tokyo", "Aurora"]) {
    await p.locator(".palettes button").filter({ hasText: theme }).click();
    await p.waitForSelector('html[data-theme="' + theme + '"]');
    await shot(theme);
  }
  assert.equal(await p.locator(".music-level input").count(), 2);
  await p.keyboard.press("Escape");
  await p.waitForSelector(".panel", { state: "detached" });
  await click(".sound-toggle");
  await wait(1000);
  console.log("Audio requests after opt-in", new Set(audio).size);
  await click(".sound-toggle");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await scroll("#hero");
  await wait(400);
  await shot("animate");
  await p.waitForSelector(".greet");
  await click(".greet");
  const rect = await p.locator(".s0").boundingBox();
  await p.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await p.mouse.down();
  await p.mouse.move(rect.x + 100, rect.y + 90, { steps: 8 });
  await p.mouse.up();
  await wait(120);
  assert.equal(await p.locator(".detail").count(), 0);
  await p.locator(".s2").press("Enter");
  await wait(210);
  await close();
  assert.equal(await p.evaluate(() => document.activeElement.dataset.work), "air");
  await click(".s2");
  await wait(350);
  await shot("flight");
  await wait(1000);
  await shot("arrive");
  for (let k = 0; k < 3; k++) await click(".model-nav button:last-child");
  assert.equal(await title(), "EcoTwin AI");
  await close();
  await p.goto(root + "#case/air");
  await p.waitForSelector(".detail[open]");
  await close();
  console.log(
    engine,
    browser.version(),
    "cases, 3D, keyboard, contacts, drag, history complete",
    errors,
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
