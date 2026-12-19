import type { VercelRequest, VercelResponse } from "../src/lib/http.js";
import { createHash } from "node:crypto";
import index from "../src/data/guide-index.json" with { type: "json" };

// Only public index IDs can cross this boundary. Never forward arbitrary
// prompts, visitor text, job descriptions or browser-selected endpoints.
export function approved(body: unknown) {
  if (!body || typeof body !== "object" || Object.keys(body).length !== 1) return null;
  const ids = (body as { ids?: unknown }).ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 2) return null;
  const rows = ids.map((id) => index.rows.find((f) => f.id === id));
  if (rows.some((r) => !r)) return null;
  return rows.map((r) => r!.title + " · " + r!.status + " · " + r!.text).join("\n");
}
type Limit = (a: { identifier: string; limit: number; windowMinutes: number }) => Promise<boolean>;
export async function serve(
  req: VercelRequest,
  res: VercelResponse,
  rate: Limit,
  send: typeof fetch = fetch,
) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (code: number) => res.status(code).json({ available: false });
  const {
    ORBIT_ENDPOINT: url,
    ORBIT_TOKEN: token,
    ORBIT_MODEL: model,
    SITE_URL: site,
    DATABASE_URL: db,
  } = process.env;
  if (req.method !== "POST") return fail(405);
  if (!url || !token || !model || !db || !site || !url.startsWith("https://")) return fail(503);
  if (
    req.headers.origin !== new URL(site).origin ||
    !req.headers["content-type"]?.startsWith("application/json")
  )
    return fail(403);
  const text = approved(req.body);
  if (!text) return fail(400);
  const ip = String(
    req.headers["x-vercel-forwarded-for"] ?? req.socket?.remoteAddress ?? "unknown",
  ).split(",")[0];
  const hash = createHash("sha256").update(ip).digest("hex");
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 12000);
  res.once("close", () => stop.abort());
  try {
    if (
      !(await rate({ identifier: "orbit:" + hash, limit: 4, windowMinutes: 10 })) ||
      !(await rate({ identifier: "orbit:total", limit: 60, windowMinutes: 1440 }))
    )
      return fail(429);
    const upstream = await send(url, {
      method: "POST",
      redirect: "error",
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        max_tokens: 160,
        stream: true,
        messages: [
          {
            role: "system",
            content:
              "Explain these portfolio facts in two sentences. Preserve qualifiers. Add no claims or links.",
          },
          { role: "user", content: text },
        ],
      }),
      signal: stop.signal,
    });
    if (!upstream.ok || !upstream.body) return fail(upstream.status === 429 ? 429 : 503);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    let buffer = "",
      count = 0;
    const reader = upstream.body.getReader(),
      decoder = new TextDecoder();
    while (!stop.signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      if (buffer.length > 32768) throw Error();
      const rows = buffer.split("\n");
      buffer = rows.pop()!;
      for (const row of rows) {
        if (!row.startsWith("data:")) continue;
        const part = row.slice(5).trim();
        if (part === "[DONE]") return res.end();
        const str = JSON.parse(part).choices?.[0]?.delta?.content;
        if (typeof str === "string") {
          count += str.length;
          if (count > 1200) throw Error();
          res.write(str);
        }
      }
    }
    return res.end();
  } catch {
    if (!res.headersSent) return fail(503);
    return res.destroy();
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
}
export default async function handler(req: VercelRequest, res: VercelResponse) {
  return serve(req, res, async (limits) =>
    (await import("../src/lib/security.js")).checkRateLimit(limits),
  );
}
