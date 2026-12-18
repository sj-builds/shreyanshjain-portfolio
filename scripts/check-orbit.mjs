// Headless smoke check. Use only a local preview. No real mail or database access.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const engines = createRequire(import.meta.url)("playwright-core");
const engine = process.argv[2] ?? "chromium";
const root = "http://127.0.0.1:4175/";
const out = ".cache/follow/" + engine;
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
  p.setDefaultTimeout(11000);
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

  await p.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        this.onerror();
      }
      abort() {}
    };
  });
  const goto = async (hash = "") => {
    await p.goto(root + hash, { waitUntil: "domcontentloaded", timeout: 30000 });
    await p.waitForSelector(".signal-form:not([inert])");
  };
  const at = async (id) => p.waitForSelector('.world[data-stop="' + id + '"]');
  await goto();
  const ids = await p.locator("main .stop").evaluateAll((els) => els.map((e) => e.id));
  assert.deepEqual(ids, [
    "hero",
    "resumeiq",
    "city",
    "air",
    "eco",
    "about",
    "skills",
    "experience",
    "orbit",
    "contact",
  ]);
  const sizes = [
    [320, 568],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1440, 900],
    [2560, 1080],
    [683, 384],
  ];
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    for (const id of ids) {
      await scroll("#" + id);
      await at(id);
      const overflow = await p.evaluate((id) => {
        const box = document.querySelector("#" + id + " .copy").getBoundingClientRect();
        const nav = document.querySelector(".skybar").getBoundingClientRect();
        const wrong = [
          ...document.querySelectorAll(
            "#" + id + " .copy button, .skybar button, .tourbar button, #" + id + " .copy a",
          ),
        ].filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width && (r.right > innerWidth + 2 || r.x < -2);
        });
        return [box.y < nav.bottom - 2, wrong.map((w) => w.textContent)];
      }, id);
      if (overflow[0] || overflow[1].length) console.log("Review", width, id, overflow);
      if (["hero", "resumeiq"].includes(id)) await shot(id + width);
    }
  }
  console.log("All ten stops reached at nine sizes");
  await p.setViewportSize({ width: 1366, height: 768 });
  await scroll("#hero");
  await click(".follow");
  await at("resumeiq");
  await click(".run");
  await click(".run");
  await click(".run");
  assert.equal(await p.locator(".diff pre").count(), 2);
  await click(".run");
  assert.match(await p.locator(".paper").innerText(), /encrypt/);
  await click(".bench .switches button:last-child");
  await click(".run");
  assert.match(await p.locator(".paper").innerText(), /Nothing is extracted/);
  assert.equal(await p.locator(".steps button:disabled").count(), 3);
  await click(".bench .row button:last-child");
  await click(".quick");
  await click('.outline a[href="#city"]');
  await at("city");
  await click(".reports button");
  assert.match(await p.locator(".reports [role=status]").innerText(), /1 issue/);
  await click(".reports button:last-child");
  await click(".reports button:nth-child(2)");
  assert.match(await p.locator(".reports [role=status]").innerText(), /2 issues/);
  await click(".forward");
  await at("air");
  await p.locator(".plot input").press("Home");
  assert.match(await p.locator(".month-readout").innerText(), /205.6/);
  await click(".air-chart>button");
  assert.match(await p.locator(".air-chart [role=status]").innerText(), /247.9/);
  await click(".chart-foot summary");
  assert.equal(await p.locator("#air tbody tr").count(), 12);
  await click(".chart-foot summary");
  await click(".forward");
  await at("eco");
  await click(".campus .switches button");
  await p.selectOption(".campus select", "1");
  assert.equal(await p.locator(".meter-pair b").count(), 2);
  await click(".campus .row button");
  await click(".forward");
  await at("about");
  await click("#about button");
  await click(".forward");
  await at("skills");
  await click("#skills .switches button:last-child");
  assert.match(await p.locator("#skills .evidence-note").innerText(), /EcoTwin/);
  await click(".forward");
  await at("experience");
  await click(".rail button:last-child");
  assert.match(await p.locator("#experience .evidence-note").innerText(), /Excel/);
  for (const id of ["resumeiq", "city", "air", "eco"]) {
    await scroll("#" + id);
    await click('a[href="#case/' + id + '"]');
    await p.waitForSelector(".case[open]");
    console.log("Case", await title());
    if (id === "resumeiq") {
      await p.waitForSelector(".model-tools");
      await click(".xray");
      await click('[aria-label="Immersive view"]');
      await p.setViewportSize({ width: 390, height: 844 });
      await shot("immersive");
      await click('[aria-label="Exit immersive view"]');
      await p.setViewportSize({ width: 1366, height: 768 });
    }
    await close();
  }
  await goto("#case/air");
  await p.waitForSelector(".case[open]");
  assert.equal(await title(), "NCRAirLens");
  await p.reload();
  await p.waitForSelector(".case[open]");
  await close();
  await goto("#case/vault");
  await p.waitForSelector(".outline[open]");
  assert.ok(p.url().endsWith("#projects"));
  await p.keyboard.press("Escape");
  await goto("#hero");
  await click(".brief");
  await p.waitForSelector(".orbit-chat[open] .references");
  await shot("brief");
  await p.keyboard.press("Escape");
  const ask = async (q) => {
    await p.keyboard.press("/");
    await p.waitForSelector(".orbit-chat[open]");
    await p.fill(".orbit-chat textarea", q);
    await p.locator(".orbit-chat textarea").press("Enter");
    await wait(170);
  };
  await ask("Show me the November PM10 chart.");
  await at("air");
  await ask("Open EcoTwin AI.");
  await at("eco");
  await ask("Take me back.");
  await at("air");
  assert.match(await p.locator(".month-readout").innerText(), /November.*394.4/);
  assert.equal(await p.evaluate(() => document.activeElement.matches(".plot input")), true);
  await ask("Compare ResumeIQ and LokSrijan.");
  await shot("compare");
  await click('[aria-label="Dictate one question"]');
  await p.getByText(/Microphone unavailable/).waitFor();
  await p.fill(".orbit-chat textarea", "What does it keep?");
  await click('.orbit-chat [aria-label="Ask"]');
  await p.keyboard.press("Escape");
  await click(".forward");
  await at("eco");
  await p.goBack();
  await at("air");
  await p.goForward();
  await at("eco");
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

  await click('[aria-label="Settings"]');
  for (const name of ["Mars", "Tokyo", "Aurora"])
    await p.locator(".palettes button").filter({ hasText: name }).click();
  assert.equal(await p.locator(".music-level input").count(), 2);
  await p.keyboard.press("Escape");
  await click(".sound-toggle");
  await wait(1000);
  assert.equal(new Set(audio).size, 13);
  console.log("Audio requests after opt-in", new Set(audio).size);
  await click(".sound-toggle");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await scroll("#hero");
  await p.getByRole("button", { name: "Play tour", exact: true }).click();
  await p.mouse.wheel(0, 100);
  await p.locator(".transport").getByText("Resume", { exact: true }).waitFor();
  await p.locator(".transport").getByText("Resume", { exact: true }).click();
  await p.locator(".transport").getByText("Pause", { exact: true }).waitFor();
  await click(".forward");
  await wait(950);
  await at("resumeiq");
  await p.locator(".transport").getByText("Restart").click();
  await wait(250);
  await at("hero");
  await p.locator(".transport").getByText("Pause", { exact: true }).waitFor();
  await p.locator(".transport").getByText("Exit").click();
  assert.equal(await p.locator(".transport").count(), 0);
  for (const id of ids.slice().reverse()) {
    await scroll("#" + id);
    await at(id);
  }
  console.log("Checks complete", browser.version(), errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
