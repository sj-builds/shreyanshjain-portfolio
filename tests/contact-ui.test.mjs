// Render without a host name, build flag or DOM. The first action must
// request an email code even when the same assets serve a different domain.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Contact } from "../src/components/Contact.tsx";
import { SocialLinks } from "../src/components/Identity.tsx";
import { contactEndpoint } from "../src/lib/contactMode.ts";
import profile from "../src/data/profile.json" with { type: "json" };
import { answer } from "../src/lib/guide.ts";

test("Every build starts with verification and shares the portfolio address", () => {
  const form = renderToStaticMarkup(createElement(Contact));
  const socials = renderToStaticMarkup(createElement(SocialLinks));
  assert.equal(contactEndpoint, "/api/contact");
  assert.match(form, /type="submit"[^>]*>[\s\S]*Send verification code/);
  assert.doesNotMatch(form, /Create email draft|Opens your email app/);
  assert.doesNotMatch(form, /Form sound effects|signal-audio/);
  assert.ok(form.includes("mailto:" + profile.email));
  assert.ok(socials.includes("mailto:" + profile.email));
  assert.ok(answer("How do I contact him?").text.includes(profile.email));
});
