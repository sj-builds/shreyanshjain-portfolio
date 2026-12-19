import { writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const data = (name) =>
  JSON.parse(readFileSync(new URL("../src/data/" + name + ".json", import.meta.url), "utf8"));
const projects = data("projects"),
  lab = data("lab"),
  bio = data("profile"),
  skills = data("skills");
const cases = projects.map((p) => p.id);
const chapters = data("tour-cues").chapters.map((c) => c.id);
if (cases.join() !== chapters.slice(1, 5).join()) throw Error("Mismatched tour and project order");
const rows = [];
function add(id, title, text, chapter, project = "", status = "Profile", evidence = "#" + chapter) {
  if (rows.some((row) => row.id === id) || !chapters.includes(chapter) || !text)
    throw Error("Invalid fact " + id);
  rows.push({
    id,
    title,
    project,
    chapter,
    text,
    status,
    evidence,
    actions: ["go"],
  });
}
for (const p of projects)
  add(
    p.id,
    p.title,
    p.implementation + " " + p.tech.join(", ") + ".",
    p.id,
    p.id,
    p.status,
    p.repo ? "https://github.com/sj-builds/" + p.repo : "#" + p.id,
  );
for (const p of lab)
  add(
    p.id,
    p.title,
    p.detail,
    "skills",
    p.id,
    p.role,
    p.repo ? "https://github.com/sj-builds/" + p.repo : "#lab",
  );
add("about", bio.name, bio.bio + " " + bio.about, "about");
add("campus", "Campus work", bio.leadership, "about");
for (const role of bio.experience)
  add(role.title, role.org, role.title + " · " + role.period + ". " + role.summary, "experience");
for (const s of skills) add(s.category, s.category, s.items, "skills");
for (const c of data("certifications"))
  add(c.title, c.issuer, c.title + " · " + c.year, "experience", "", "Certificate", "#certs");
const version = createHash("sha256").update(JSON.stringify(rows)).digest("hex").slice(0, 12);
writeFileSync(
  new URL("../src/data/guide-index.json", import.meta.url),
  JSON.stringify({ version, rows }, null, 2) + "\n",
);
