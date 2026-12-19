// Run from tests/contact.test.mjs with CHECK_CONTACT_UI=1 against a local build.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright-core");
export async function checkContact({ sample, handle, latestCode, expire, fail, delivered }) {
  const browser = await chromium.launch({ channel: "chrome" });
  const out = ".cache/polish/contact/";
  mkdirSync(out, { recursive: true });
  try {
    for (const [width, height] of [
      [390, 844],
      [320, 568],
      [1366, 768],
    ]) {
      const phone = width < 500;
      const p = await browser.newPage({
        viewport: { width, height },
        isMobile: phone,
        hasTouch: phone,
        serviceWorkers: "block",
      });
      p.setDefaultTimeout(9000);
      const errors = [],
        requests = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/api/contact", async (route) => {
        const req = route.request(),
          method = req.method(),
          body = method === "POST" ? req.postDataJSON() : {};
        requests.push(body.step || method);
        const { status, data } = await handle(body, method);
        return route.fulfill({ status, json: data });
      });
      await p.goto("http://127.0.0.1:4175/#contact");
      await p.waitForSelector(".world.rendered[data-stop=contact]");
      await p.waitForSelector(".signal-form:not([inert])");
      const shot = async (name) => {
        await p.waitForTimeout(520);
        await p.screenshot({ path: out + width + name + ".jpg", quality: 86 });
        const visible = await form.locator(".response").evaluate((el) => {
          const r = el.getBoundingClientRect(),
            top = document.querySelector(".skybar").getBoundingClientRect().bottom;
          const world = document.querySelector(".world").getBoundingClientRect();
          return (
            r.top >= (innerWidth < 500 ? world.bottom : top) - 1 &&
            r.bottom <= document.querySelector(".tourbar").getBoundingClientRect().top + 1
          );
        });
        assert.ok(visible, "Contact notice obscured at " + width + " on " + name);
      };
      const form = p.locator(".signal-form");
      const press = async (target) => {
        const el = typeof target === "string" ? form.locator(target) : target;
        await el.evaluate((n) => n.scrollIntoView({ behavior: "instant", block: "center" }));
        if (phone) await el.tap();
        else await el.click();
      };
      const submit = ".signal-stage:not([hidden]) button[type=submit]";
      const otp = form.locator("[name=otp]");
      const notice = (text) => form.locator(".response").filter({ hasText: text }).waitFor();
      for (const k of ["name", "email", "message"])
        await form.locator("[name=" + k + "]").fill(k === "email" ? "bad-address" : sample[k]);
      await press(submit);
      assert.equal(requests.filter((x) => x === "request").length, 0);
      await form.locator("[name=email]").fill(sample.email.toUpperCase());
      await p.context().setOffline(true);
      await form.getByText("Copy draft").waitFor();
      await p.context().setOffline(false);
      await form.getByText("Send verification code").waitFor();
      fail(true);
      await press(submit);
      await notice("unavailable");
      await form.locator(".mail-backup").waitFor();
      assert.equal(delivered(), false);
      await shot("outage");
      fail(false);
      await press(submit);
      await otp.waitFor();
      assert.equal(await form.locator(".code-options button").last().isDisabled(), true);
      await press("details summary");
      assert.equal(await form.locator("details p").innerText(), sample.message);
      await press("details summary");
      await press(".code-options button:first-child");
      assert.equal(await form.locator("[name=message]").inputValue(), sample.message);
      await press(submit);
      await otp.waitFor();
      expire();
      await otp.fill(latestCode());
      await press(submit);
      await notice("expired");
      assert.equal(delivered(), false);
      assert.equal(await form.locator("[name=message]").inputValue(), sample.message);
      await press(submit);
      await otp.waitFor();
      const old = latestCode();
      await p.evaluate(() => {
        const now = Date.now;
        Date.now = () => now() + 61000;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await press(form.getByText("Resend code", { exact: true }));
      await notice("new code");
      const valid = latestCode();
      assert.notEqual(old, valid);
      await otp.fill(old);
      await press(submit);
      await notice("4 tries left");
      assert.equal(delivered(), false);
      await shot("retry");
      await p.context().setOffline(true);
      await notice("offline");
      assert.equal(await form.locator(submit).isDisabled(), true);
      await p.context().setOffline(false);
      await otp.fill(valid.slice(0, 3) + " " + valid.slice(3));
      assert.equal(await otp.inputValue(), valid);
      await press(submit);
      await form.locator(".signal-again").waitFor();
      await form.locator(".signal-trace").waitFor();
      await shot("sent");
      assert.equal(delivered(), true);
      await press(".signal-again");
      assert.equal(await form.locator("[name=message]").inputValue(), "");
      assert.equal(await form.locator("[name=email]").inputValue(), "");
      assert.deepEqual(errors, []);
      assert.deepEqual(
        requests.filter((x) => x !== "GET"),
        ["request", "request", "request", "verify", "request", "resend", "verify", "verify"],
      );
      console.log("Contact recovery, resend and verified delivery", width);
      await p.close();
    }
  } finally {
    fail(false);
    await browser.close();
  }
}
