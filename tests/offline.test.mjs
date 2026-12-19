import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { portfolioWorker } from "../scripts/portfolio-worker.mjs";

const origin = "https://portfolio.test";
const cue = "/audio/orbit/visor-in.wav";
const pdf = "/documents/resume.pdf";
const assets = [
  "/assets/index-abc.js",
  "/assets/index-abc.css",
  "/assets/meshWorker-abc.js",
  "/work/eco.mesh",
  "/orbit/earth-small.webp",
  "/orbit/earth.webp",
  "/orbit/earth-4k.webp",
  "/orbit/pilot.webp",
  "/orbit/pilot-hd.webp",
  cue,
  pdf,
];

function fixture() {
  const handlers = {};
  const scope = {
    registration: { active: null },
    location: { origin },
    navigator: { onLine: true, connection: { saveData: true } },
    clients: { claim: async () => {} },
    addEventListener: (key, fn) => (handlers[key] = fn),
  };
  const contents = new Map(),
    requests = [],
    removed = [];
  const cache = {
    keys: async () => [...contents.keys()].map((path) => new Request(origin + path)),
    match: async (path) => contents.get(path)?.clone(),
    put: async (key, response) => contents.set(new URL(key.url).pathname, response),
  };
  const caches = {
    open: async () => cache,
    keys: async () => ["unrelated", "sj-portfolio-old", "sj-portfolio-current"],
    delete: async (key) => removed.push(key),
  };
  let failure;
  async function fetch(req) {
    const path = new URL(req.url).pathname;
    requests.push(path);
    if (!scope.navigator.onLine || failure === "network") throw Error("disconnected");
    if (failure === path || path === "/")
      return new Response("<html>Home</html>", { headers: { "Content-Type": "text/html" } });
    return new Response("0123456789", {
      headers: { "Content-Type": path === cue ? "audio/wav" : "application/pdf" },
    });
  }
  runInNewContext("(" + portfolioWorker.toString() + ")(scope,'current',assets)", {
    scope,
    caches,
    fetch,
    assets,
    Headers,
    Request,
    Response,
    URL,
    setTimeout,
    clearTimeout,
  });
  function event(name, params = {}) {
    let result;
    const handle = (value) => {
      result = value;
    };
    handlers[name]({ waitUntil: handle, respondWith: handle, ...params });
    return result;
  }
  function get(path, range, mode = "navigate", method = "GET") {
    const headers = new Headers(range ? { Range: range } : {});
    return event("fetch", { request: { url: new URL(path, origin).href, mode, method, headers } });
  }
  async function check() {
    let ready;
    await event("message", {
      data: "check-offline-copy",
      source: { postMessage: (result) => (ready = result.ready) },
    });
    return ready;
  }
  return {
    scope,
    event,
    get,
    check,
    requests,
    removed,
    fail: (value) => {
      failure = value;
    },
  };
}

test("Cold reopen uses the saved root, assets and a shared-link query with no network", async () => {
  const f = fixture();
  await f.event("install");
  await f.event("activate");
  assert.deepEqual(f.removed, ["sj-portfolio-old"]);
  assert.equal(await f.check(), true);
  f.scope.navigator.onLine = false;
  f.requests.length = 0;
  for (const path of ["/", "/#projects", "/?utm_source=share", "/index.html"]) {
    assert.match(await (await f.get(path)).text(), /Home/);
  }
  for (const path of assets.filter((p) => p !== cue && !p.endsWith(".mesh")))
    assert.equal((await f.get(path)).status, 200);
  assert.deepEqual(f.requests, []);
  f.scope.navigator.onLine = true;
  f.fail("network");
  assert.match(await (await f.get("/")).text(), /Home/);
});

test("High-density artwork loads on demand and falls back to a local size offline", async () => {
  const f = fixture();
  await f.event("install");
  assert.ok(!f.requests.includes("/orbit/earth-4k.webp"));
  assert.ok(!f.requests.includes("/orbit/pilot-hd.webp"));
  assert.equal((await f.get("/orbit/pilot-hd.webp")).status, 200);
  assert.equal(f.requests.filter((url) => url === "/orbit/pilot-hd.webp").length, 1);
  f.fail("network");
  assert.equal((await f.get("/orbit/earth-4k.webp")).status, 200);
});

test("Private routes, cross-origin links and submissions are never intercepted", () => {
  const f = fixture();
  for (const path of [
    "/api/contact",
    "/admin",
    "/verify-contact#token=example",
    "https://elsewhere.test/",
    "/assets/Admin-abc.js",
    pdf + "?private=1",
  ])
    assert.equal(f.get(path), undefined);
  assert.equal(f.get("/", null, "navigate", "POST"), undefined);
  assert.equal(f.get("/", null, "cors"), undefined);
});

test("An interrupted upgrade keeps the previous offline copy until a retry succeeds", async () => {
  const f = fixture();
  f.scope.registration.active = { state: "activated" };
  f.fail(pdf);
  await assert.rejects(f.event("install"), /Offline update interrupted/);
  assert.deepEqual(f.removed, []);
  f.fail(null);
  await f.event("install");
  await f.event("activate");
  assert.equal(await f.check(), true);
  assert.deepEqual(f.removed, ["sj-portfolio-old"]);
});

test("Offline media supports bounded, open, suffix and unsatisfiable byte ranges", async () => {
  const f = fixture();
  await f.event("install");
  assert.ok(!f.requests.includes(cue));
  await f.get(cue);
  f.scope.navigator.onLine = false;
  for (const [path, range, body, expected] of [
    [cue, "bytes=0-1", "01", "0-1"],
    [cue, "bytes=5-", "56789", "5-9"],
    [pdf, "bytes=-3", "789", "7-9"],
    [pdf, "bytes=7-99", "789", "7-9"],
  ]) {
    const r = await f.get(path, range);
    assert.equal(r.status, 206);
    assert.equal(r.headers.get("Content-Range"), "bytes " + expected + "/10");
    assert.equal(r.headers.get("Content-Length"), String(body.length));
    assert.equal(await r.text(), body);
  }
  assert.equal((await f.get(pdf, "bytes=30-40")).status, 416);
  assert.equal((await f.get(cue, "bytes=-0")).status, 416);
  assert.equal(await (await f.get(cue)).text(), "0123456789");
});

test("An HTML rewrite cannot stand in for a missing asset. Reconnection repairs only that file", async () => {
  const f = fixture();
  f.fail(pdf);
  await f.event("install");
  assert.equal(await f.check(), false);
  f.requests.length = 0;
  f.fail(null);
  assert.equal(await f.check(), true);
  assert.deepEqual(f.requests, [pdf]);
});
