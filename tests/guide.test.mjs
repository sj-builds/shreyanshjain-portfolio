import test from "node:test";
import assert from "node:assert/strict";
import { answer, valid, work, facts } from "../src/lib/guide.ts";
import { generate } from "../src/lib/localModel.ts";
import { approved, serve } from "../api/orbit.ts";
import scenarios from "./orbit-ai-evaluation.json" with { type: "json" };

function walk(...steps) {
  const memory = { related: [] };
  return steps.map((q) => {
    const reply = answer(q, memory);
    if (reply.related.length) memory.related = reply.related;
    return reply;
  });
}
const scenario = (id) => walk(...scenarios.tests.find((s) => s.id === id).steps);
test("Catalogue and evidence use stable IDs", () => {
  assert.deepEqual(
    work.map((w) => w.id),
    ["resumeiq", "city", "air", "eco", "digital-detective", "nutripack"],
  );
  assert.equal(scenarios.tests.length, 24);
  assert.doesNotMatch(JSON.stringify(facts), /password vault|secure-password|career reports/i);
  for (const test of scenarios.tests)
    for (const r of walk(...test.steps)) {
      assert.doesNotMatch(r.text, /password vault|secure-password/i);
      assert.ok(r.links.every((k) => facts.some((f) => f.id === k)));
      if (r.action) assert.equal(valid(r.action), true);
    }
});
test("Recruiter, source boundaries, private status, PDF and lab", () => {
  const [brief] = scenario("recruiter");
  assert.equal(brief.offer.id, "resumeiq");
  assert.ok(brief.pdf && brief.contact);
  assert.match(scenario("private-source")[0].text, /private/);
  assert.ok(scenario("owner-resume")[0].pdf);
  assert.match(scenario("lab")[0].text, /six-person/);
  assert.equal(scenario("retired")[0].related[0], "resumeiq");
  assert.match(scenario("factuality")[0].text, /verified/);
  assert.equal(scenario("clarify")[0].choices, true);
  assert.equal(scenario("mode")[0].action.id, "contact");
  assert.equal(answer("What about Java internship?").links[0], "Java Programming Intern");
});
test("Navigation, anaphora, comparison, typos and language choices", () => {
  assert.equal(scenario("wrong-title")[0].action.id, "resumeiq");
  assert.deepEqual(scenario("navigate")[0].action, { type: "go", id: "resumeiq" });
  const chain = scenario("context");
  assert.match(chain[1].text, /encrypt/);
  assert.match(chain[2].text, /Nothing is extracted/);
  assert.equal(chain[1].action, undefined);
  const pair = scenario("comparison");
  assert.deepEqual(pair[0].related, ["resumeiq", "city"]);
  assert.ok(!pair[0].action && !pair[1].action);
  assert.equal(pair[2].action.id, "city");
  assert.deepEqual(walk("Show ResumeIQ", "How does it compare with LokSrijan?")[1].related, [
    "resumeiq",
    "city",
  ]);
  for (const k of ["dates", "hinglish"]) {
    const [r] = scenario(k);
    assert.deepEqual(r.action, { type: "go", id: "air" });
    assert.doesNotMatch(r.text, /µg|27.7|247.9/);
  }
  assert.match(scenario("hinglish")[0].text, /aur/);
  assert.match(scenario("hindi")[0].text, /सिमुलेशन/);
  assert.equal(scenario("hindi")[0].action.id, "eco");
  assert.match(scenario("evidence")[0].text, /mobile navigation/);
  const [a, b, c] = scenario("return");
  assert.deepEqual([a.action.id, b.action.id, c.action.type], ["air", "eco", "back"]);
});
test("Local job data cannot dispatch commands. Unknown skills are gaps", () => {
  const [r] = scenario("pasted-data");
  assert.ok(r.localOnly && !r.action);
  assert.match(r.text, /Kubernetes — Gap/);
  assert.match(r.text, /PostgreSQL — ResumeIQ/);
  assert.match(r.text, /Python — NCRAirLens/);
  assert.match(
    walk("Where have you used PostgreSQL?", "Which of those can I try?")[1].text,
    /private.*\n.*GitHub.*\n.*GitHub/,
  );
  assert.equal(scenario("arguments")[0].action, undefined);
  for (const a of [
    { type: "go", id: "other" },
    { type: "go", id: "hero", url: "https://example.org" },
    { type: "case", id: "contact" },
    { type: "step", id: "resumeiq", step: 4 },
    { type: "pollutant", id: "air", month: 55, series: "pm10", compare: false },
    null,
    "<a>",
  ])
    assert.ok(!valid(a));
});
test("Project questions link out and retired demo actions cannot run", () => {
  const links = answer("Which projects can I visit?");
  assert.deepEqual(links.destinations, ["resumeiq", "city", "air", "eco"]);
  assert.ok(!links.action);
  for (const command of [
    { type: "pollutant", id: "air", month: 10, series: "pm10", compare: true },
    { type: "step", id: "resumeiq", step: 0 },
    { type: "case", id: "air" },
  ])
    assert.equal(valid(command), false);
  assert.doesNotMatch(JSON.stringify(facts), /fictional walkthrough|#case|local example/i);
});
test("A hundred questions retain the selected project without transcript storage", () => {
  const memory = { related: [] };
  for (let i = 1; i <= 100; i++) {
    const r = answer(
      i === 1
        ? "Show ResumeIQ"
        : i % 5 === 0 || i === 13
          ? "What does it keep?"
          : "How does it work?",
      memory,
    );
    if (r.related.length) memory.related = r.related;
    assert.equal(memory.related[0], "resumeiq");
    if ([13, 50, 100].includes(i)) assert.match(r.text, /encrypt/);
  }
  assert.equal(answer("What does it keep?").choices, true);
  assert.equal(answer("Show that project").choices, true);
  const quiz = answer("Interview me on this project", memory);
  assert.equal(quiz.interview, "resumeiq");
  assert.match(answer("validate", { ...memory, interview: quiz.interview }).text, /unsupported/);
});
test("No browser model and a rate-limited provider preserve local answers", async (t) => {
  const s = new AbortController();
  assert.equal(await generate("test", [], "device", s.signal, () => assert.fail()), false);
  const request = t.mock.method(globalThis, "fetch", async (_url, o) => {
    assert.deepEqual(JSON.parse(o.body), { ids: ["air"] });
    return new Response(null, { status: 429 });
  });
  assert.equal(
    await generate("private text", ["air"], "remote", s.signal, () => assert.fail()),
    false,
  );
  assert.equal(request.mock.callCount(), 1);
  assert.equal(approved({ ids: ["air"], q: "private" }), null);
  assert.equal(approved({ ids: ["<a>"] }), null);
  assert.match(approved({ ids: ["city"] }), /reviewers/);
});
test("A cancelled stream cannot overwrite a later answer", async (t) => {
  let release;
  const late = new Promise((resolve) => {
    release = resolve;
  });
  const live = new AbortController(),
    out = [];
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    if (opts.signal === live.signal) await late;
    return new Response(opts.signal === live.signal ? "late" : "second");
  });
  const a = generate("", ["air"], "remote", live.signal, (x) => out.push(x));
  live.abort();
  await generate("", ["city"], "remote", new AbortController().signal, (x) => out.push(x));
  release();
  await a;
  assert.deepEqual(out, ["second"]);
});
test("Mock provider streams public evidence only and enforces both budgets", async () => {
  const env = {
    ORBIT_ENDPOINT: "https://example.invalid/chat",
    ORBIT_TOKEN: "fixture",
    ORBIT_MODEL: "test",
    SITE_URL: "https://example.invalid",
    DATABASE_URL: "mock",
  };
  const old = { ...process.env };
  Object.assign(process.env, env);
  try {
    const req = {
      headers: { origin: env.SITE_URL, "content-type": "application/json" },
      method: "POST",
      body: { ids: ["air"] },
    };
    let output = "",
      code = 200;
    const res = {
      setHeader() {},
      once() {},
      status(n) {
        code = n;
        return this;
      },
      json() {},
      write(s) {
        output += s;
      },
      end() {},
    };
    const send = async (_url, options) => {
      assert.match(options.body, /NCRAirLens/);
      return new Response('data: {"choices":[{"delta":{"content":"Delhi"}}]}\n\ndata: [DONE]\n\n');
    };
    let used = 0;
    await serve(
      req,
      res,
      async () => {
        used++;
        return true;
      },
      send,
    );
    assert.equal(output, "Delhi");
    assert.equal(used, 2);
    await serve(req, res, async () => false, send);
    assert.equal(code, 429);
  } finally {
    for (const k of Object.keys(env))
      if (k in old) process.env[k] = old[k];
      else delete process.env[k];
  }
});
