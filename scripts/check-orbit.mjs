// Headless smoke check. Use only a local preview. No real mail or database access.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const engines = createRequire(import.meta.url)("playwright-core");
const channel = process.argv[2] ?? "chromium";
const engine = channel === "msedge" ? "chromium" : channel;
const root = "http://127.0.0.1:4175/";
const out = ".cache/polish/smoke-" + channel;
mkdirSync(out, { recursive: true });
const browser = await engines[engine].launch(
  engine === "chromium" ? { channel: channel === "msedge" ? "msedge" : "chrome" } : {},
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
  p.on("console", (m) => {
    if (m.type() === "error" && !/status of 400/.test(m.text()))
      errors.push(m.text().slice(0, 160));
  });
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
    const proto = globalThis.WebGL2RenderingContext?.prototype;
    if (proto) {
      const link = proto.linkProgram;
      proto.linkProgram = function (program) {
        link.call(this, program);
        if (!this.getProgramParameter(program, this.LINK_STATUS))
          throw new Error(this.getProgramInfoLog(program));
      };
    }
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
  if (engine === "chromium") await p.waitForSelector(".world.rendered");
  await click('.start a[href="#projects"]');
  await p.waitForSelector(".work-list[open]");
  assert.equal(await p.locator(".work-list .stop-link").count(), 4);
  await p.keyboard.press("Escape");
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
      assert.deepEqual(
        overflow,
        [false, []],
        "Layout overflow " + width + " " + id + " " + JSON.stringify(overflow),
      );
      if (["resumeiq", "city", "air", "eco"].includes(id)) {
        const fits = await p
          .locator("#" + id + " .destinations")
          .evaluate(
            (el) =>
              el.getBoundingClientRect().bottom <=
              document.querySelector(".tourbar").getBoundingClientRect().top + 1,
          );
        assert.ok(fits, "Project actions obscured at " + width + " on " + id);
      }
      if (["hero", "resumeiq", "air", "contact"].includes(id)) await shot(id + width);
    }
  }
  console.log("All ten stops reached at nine sizes");
  await p.setViewportSize({ width: 1366, height: 768 });
  await scroll("#hero");
  await click(".follow");
  await at("resumeiq");
  assert.equal(await p.locator(".project").count(), 4);
  assert.equal(
    await p
      .locator(
        ".project :is(input,button,details,table,canvas,iframe),.case,.air-chart,.viewer,.model-target",
      )
      .count(),
    0,
  );
  assert.equal(await p.locator("#resumeiq .private").count(), 1);
  assert.equal(await p.locator(".project .visit").count(), 2);
  assert.equal(await p.locator(".project .source").count(), 3);
  for (const link of await p.locator(".project a").all()) {
    assert.equal(await link.getAttribute("target"), "_blank");
    assert.match(await link.getAttribute("href"), /^https:\/\//);
    assert.match(await link.getAttribute("rel"), /noreferrer/);
  }
  await click(".quick");
  assert.equal(await p.locator(".outline .destinations a").count(), 5);
  await click('.outline a[href="#city"]');
  await at("city");
  await click(".forward");
  await at("air");
  await click(".forward");
  await at("eco");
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
    await goto("#case/" + id);
    await at(id);
    await p.waitForFunction((id) => location.hash === "#" + id, id);
    assert.equal(await p.locator("dialog[open]").count(), 0);
  }
  await p.reload();
  await at("eco");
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
  await ask("Which projects can I visit?");
  assert.equal(await p.locator(".orbit-chat .destinations a").count(), 5);
  await p.keyboard.press("Escape");
  await ask("Show me the November PM10 chart.");
  await at("air");
  await ask("Open EcoTwin AI.");
  await at("eco");
  await ask("Take me back.");
  await at("air");
  assert.equal(await p.evaluate(() => document.activeElement.matches("#air h2")), true);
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
  assert.equal(await p.locator("#contact.in-view").count(), 1);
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
