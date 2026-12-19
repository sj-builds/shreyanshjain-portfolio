// The build embeds this function in /sw.js, with no imports or network bootstrap.
export function portfolioWorker(scope, version, assets) {
  const prefix = "sj-portfolio-";
  const name = prefix + version;
  const files = new Set(assets);
  // Keep a complete base set offline. Download larger variants only for
  // displays that select them, and keep the selected version on repeat visits.
  function baseImage(path) {
    if (path === "/orbit/earth-4k.webp" || path === "/orbit/earth.webp")
      return "/orbit/earth-small.webp";
    if (path.endsWith("-hd.webp")) return path.replace("-hd.webp", ".webp");
  }
  const optional = (path) =>
    baseImage(path) || /^(?:\/assets\/(?:inferenceWorker|wllama)-|\/audio\/)/.test(path);
  const core = ["/", ...assets.filter((path) => path.startsWith("/assets/index-"))];
  const request = (path) =>
    new Request(new URL(path, scope.location.origin), { cache: "no-cache", priority: "low" });

  // Never cache an error, a redirect, or the HTML fallback for a missing asset.
  async function save(cache, path) {
    const key = request(path);
    const response = await fetch(key);
    const html = response.headers.get("content-type")?.includes("text/html");
    if (response.status !== 200 || response.redirected || (path === "/" ? !html : html))
      throw Error("Invalid offline asset");
    await cache.put(key, response);
  }

  // Recover interrupted optional downloads on the next visit or reconnection.
  // Multiple tabs share the work. Only the allowlisted public URLs are stored.
  let pending;
  function complete() {
    if (pending) return pending;
    pending = (async () => {
      const cache = await caches.open(name);
      const saved = new Set((await cache.keys()).map((key) => new URL(key.url).pathname));
      const missing = ["/", ...assets].filter((path) => !optional(path) && !saved.has(path));
      if (scope.navigator.onLine === false) return !missing.length;
      let ready = true;
      const batch = scope.navigator.connection?.saveData ? 1 : 3;
      for (let i = 0; i < missing.length; i += batch) {
        const result = await Promise.allSettled(
          missing.slice(i, i + batch).map((path) => save(cache, path)),
        );
        if (result.some((r) => r.status === "rejected")) ready = false;
      }
      return ready;
    })().finally(() => {
      pending = undefined;
    });
    return pending;
  }
  scope.addEventListener("install", (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(name);
        await Promise.all(core.map((path) => save(cache, path)));
        // A first visit can still use a partial copy. During an upgrade, keep
        // the previous working version until every new asset is available.
        if (!(await complete()) && scope.registration.active)
          throw Error("Offline update interrupted");
      })(),
    );
  });
  scope.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(
          keys.filter((k) => k.startsWith(prefix) && k !== name).map((k) => caches.delete(k)),
        );
        await scope.clients.claim();
      })(),
    );
  });
  scope.addEventListener("message", (event) => {
    if (event.data !== "check-offline-copy" || !event.source) return;
    event.waitUntil(
      complete()
        .catch(() => false)
        .then((ready) => event.source.postMessage({ type: "offline-copy", ready })),
    );
  });

  // PDF viewers and mobile audio players frequently request just a byte range.
  async function partial(response, range) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
    if (!match || (!match[1] && !match[2])) return response;
    const data = await response.blob();
    const size = data.size;
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (start > end || start >= size)
      return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
    const headers = new Headers(response.headers);
    headers.delete("Content-Encoding");
    headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
    headers.set("Content-Length", String(end - start + 1));
    headers.set("Accept-Ranges", "bytes");
    return new Response(data.slice(start, end + 1, data.type), { status: 206, headers });
  }

  // Return the latest homepage online. Bound the wait when a link has signal
  // but no internet. Never store navigations with visitors' query strings.
  async function home(request, stored) {
    if (!stored) return fetch(request);
    if (scope.navigator.onLine === false) return stored;
    let timer;
    try {
      const response = await Promise.race([
        fetch(request),
        new Promise((resolve) => {
          timer = setTimeout(() => resolve(stored), 1000);
        }),
      ]);
      return response.status >= 500 ? stored : response;
    } catch {
      return stored;
    } finally {
      clearTimeout(timer);
    }
  }

  scope.addEventListener("fetch", (event) => {
    const req = event.request;
    const url = new URL(req.url);
    if (req.method !== "GET" || url.origin !== scope.location.origin) return;
    const landing =
      req.mode === "navigate" && (url.pathname === "/" || url.pathname === "/index.html");
    if (!landing && (!files.has(url.pathname) || url.search)) return;
    event.respondWith(
      (async () => {
        let stored;
        try {
          const cache = await caches.open(name);
          stored = await cache.match(landing ? "/" : url.pathname);
          const base = baseImage(url.pathname);
          if (!stored && base && scope.navigator.onLine === false) stored = await cache.match(base);
        } catch {
          return fetch(req);
        }
        if (landing) return home(req, stored);
        if (!stored) {
          const base = baseImage(url.pathname);
          let response;
          try {
            response = await fetch(req);
          } catch (error) {
            if (base) {
              const fallback = await (await caches.open(name)).match(base);
              if (fallback) return fallback;
            }
            throw error;
          }
          if (
            response.status === 200 &&
            !response.redirected &&
            !response.headers.get("Content-Type")?.includes("text/html")
          ) {
            const copy = response.clone();
            try {
              const cache = await caches.open(name);
              await cache.put(request(url.pathname), copy);
            } catch {
              /* Optional cache. */
            }
          }
          return response;
        }
        const range = req.headers.get("range");
        return range ? partial(stored, range) : stored;
      })(),
    );
  });
}
