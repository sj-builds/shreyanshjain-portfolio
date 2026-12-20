import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { renderPortfolio, privateShell } from "../scripts/prerender.mjs";
import projects from "../src/data/projects.json" with { type: "json" };
const read = (name) => readFileSync(name, "utf8");
const home = renderPortfolio(read("index.html"));
const url = "https://shreyanshjain.vercel.app/";

test("Initial HTML includes the public profile, project summaries and résumé", () => {
  const body = home.split("<body")[1];
  assert.match(home, /<title>Shreyansh Jain Portfolio \|/);
  assert.equal(body.match(/<h1\b/g).length, 1);
  assert.match(body.replace(/<[^>]*>/g, ""), /Shreyansh Jain/);
  assert.match(body, /Maharaja Agrasen Institute of Management Studies/);
  assert.match(body, /href="\/documents\/Shreyansh_Jain_Resume.pdf"/);
  assert.match(body, /<form[^>]+inert=""/);
  assert.doesNotMatch(
    body,
    /Try example|How it works|air-chart|role="slider"|\.mesh|\.glb|<canvas|sample-resume|#case\/|Compare August|model-target/,
  );
  assert.equal(body.match(/class="satellite s\d+"/g)?.length, projects.length);
  assert.match(body, /class="poster"[^>]+pilot\.webp/);
  assert.doesNotMatch(body, /blue-hour|music|<audio|<iframe/i);
  for (const p of projects) {
    assert.ok(body.includes('data-work="' + p.id + '"'));
    if (p.demo) assert.ok(body.includes('href="' + p.demo + '"'));
    if (p.repo) assert.ok(body.includes('href="https://github.com/sj-builds/' + p.repo + '"'));
    assert.ok(body.includes(p.title) && body.includes(p.summary));
    assert.ok(body.includes('id="' + p.id + '"'));
  }
});
test("Search metadata describes one person at the sitemap URL", () => {
  const graph = JSON.parse(
    home.match(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1],
  )["@graph"];
  const person = graph.find((x) => x["@type"] === "Person");
  assert.equal(person.name, "Shreyansh Jain");
  assert.equal(person.url, url);
  assert.ok(person.sameAs.includes("https://github.com/sj-builds"));
  assert.ok(person.sameAs.includes("https://www.linkedin.com/in/shreyanshjain-tech"));
  assert.equal(graph.find((x) => x["@type"] === "ProfilePage").mainEntity["@id"], person["@id"]);
  assert.ok(home.includes('rel="canonical" href="' + url + '"'));
  assert.ok(read("public/sitemap.xml").includes("<loc>" + url + "</loc>"));
  assert.ok(read("public/robots.txt").includes("Sitemap: " + url + "sitemap.xml"));
});
test("The V1 verification file, public sitemap and project images stay discoverable", () => {
  const verification = "google6c8257d9909bb80b.html";
  assert.equal(read("public/" + verification).trim(), "google-site-verification: " + verification);
  const sitemap = read("public/sitemap.xml");
  const pages = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
  assert.deepEqual(pages, [url]);
  const images = Array.from(sitemap.matchAll(/<image:loc>([^<]+)<\/image:loc>/g), (m) => m[1]);
  assert.equal(new Set(images).size, 2 + projects.length);
  for (const image of images) {
    assert.ok(image.startsWith(url));
    const path = new URL(image).pathname;
    assert.ok(statSync("public" + path).size > 0);
    assert.ok(home.includes(path), path);
  }
  for (const project of projects) {
    const image = images.find((path) => path.startsWith(url + "work/" + project.id));
    assert.ok(image && home.includes('"image":"' + image + '"'));
  }
});

test("The inbox and verification pages have a separate noindex shell", () => {
  const html = privateShell(
    '<script type="module" src="/bundle.js"></script><link rel="stylesheet" href="/bundle.css">',
  );
  assert.match(html, /noindex,nofollow/);
  assert.doesNotMatch(html, /canonical|application\/ld\+json/);
  const { rewrites } = JSON.parse(read("vercel.json"));
  for (const path of ["/verify-contact", "/admin"])
    assert.equal(rewrites.find((r) => r.source === path)?.destination, "/private.html");
  assert.ok(!rewrites.some((r) => r.source === "/(.*)"));
});
