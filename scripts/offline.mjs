// Generate a deployment-specific allowlist. Only public presentation files
// can enter Cache Storage. Forms, APIs and private routes are network-only.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const files = readdirSync("dist", { recursive: true })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) =>
    /^(?:assets\/(?:index|scene|model|meshWorker|raster)-[^/]+\.(?:css|js)|orbit\/.+\.(?:webp|bin)|work\/.+\.(?:webp|mesh)|fonts\/.+\.woff2?|documents\/.+\.pdf|icons\/.+\.(?:png|svg)|favicon\.ico|site\.webmanifest)$/.test(
      file,
    ),
  )
  .sort();
const hash = createHash("sha256");
for (const name of ["index.html", ...files]) hash.update(name).update(readFileSync("dist/" + name));
const revision = hash.digest("hex").slice(0, 16);

function offline() {
  const prefix = "sj-portfolio-";
  const cacheName = prefix + version;
  const publicPaths = new Set(assets);
  self.addEventListener("install", (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(cacheName);
        const core = ["/", ...assets.filter((url) => /^(\/assets\/index-|\/fonts\/)/.test(url))];
        await cache.addAll(core.map((url) => new Request(url, { cache: "reload" })));
        const extra = assets.filter((url) => !core.includes(url));
        // Yield bandwidth to the current page and to projects opened mid-install.
        const batch = self.navigator.connection?.saveData ? 1 : 3;
        for (let i = 0; i < extra.length; i += batch) {
          await Promise.allSettled(
            extra
              .slice(i, i + batch)
              .map((url) => cache.add(new Request(url, { priority: "low" }))),
          );
        }
      })(),
    );
  });
  self.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(
          keys.filter((k) => k.startsWith(prefix) && k !== cacheName).map((k) => caches.delete(k)),
        );
        await self.clients.claim();
      })(),
    );
  });
  self.addEventListener("fetch", (event) => {
    const req = event.request;
    const url = new URL(req.url);
    if (
      req.method !== "GET" ||
      url.origin !== self.location.origin ||
      url.search ||
      req.headers.has("range")
    )
      return;
    const home = url.pathname === "/" && req.mode === "navigate";
    if (!home && !publicPaths.has(url.pathname)) return;
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        const stored = await cache.match(url.pathname);
        if (!home && stored) return stored;
        try {
          const response = await fetch(req);
          if (response.status >= 500 && stored) return stored;
          return response;
        } catch (error) {
          if (stored) return stored;
          throw error;
        }
      })(),
    );
  });
}
writeFileSync(
  "dist/sw.js",
  "const version=" +
    JSON.stringify(revision) +
    ", assets=" +
    JSON.stringify(files.map((file) => "/" + file)) +
    ";\n(" +
    offline.toString() +
    ")();\n",
);
