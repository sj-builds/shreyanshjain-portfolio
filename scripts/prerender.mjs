import { readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { App } from "../src/App.tsx";
import profile from "../src/data/profile.json" with { type: "json" };
import socials from "../src/data/socials.json" with { type: "json" };
import projects from "../src/data/projects.json" with { type: "json" };

// Render the very same components that hydrate in the browser. No per-request
// server, crawler detection or separate copy of the project descriptions.
export function renderPortfolio(template) {
  const root = '<div id="root"></div>';
  const schema = template.match(
    /<script type="application\/ld\+json" id="portfolio-schema">\s*\{\}\s*<\/script>/,
  )?.[0];
  if (!template.includes(root) || !schema) throw Error("Missing portfolio template markers");
  const url = template.match(/<link rel="canonical" href="([^"]+)"/)[1];
  const ref = (id) => ({ "@id": url + "#" + id });
  const person = ref("person");
  const site = ref("website");
  const page = ref("profile");
  const title = profile.name + " Portfolio";
  const accounts = socials.filter(({ label }) => ["GitHub", "LinkedIn", "X"].includes(label));
  const github = accounts.find((x) => x.label === "GitHub").url;
  const schemaData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        ...site,
        url,
        name: title,
        alternateName: profile.name,
        contributor: person,
        publisher: person,
        inLanguage: "en",
      },
      {
        "@type": "ProfilePage",
        ...page,
        url,
        name: title,
        image: new URL("/images/og-image.png", url).href,
        mainEntity: person,
        about: person,
        isPartOf: site,
        description: profile.bio,
        inLanguage: "en",
        hasPart: projects.map((p) => ref(p.id)),
      },
      {
        "@type": "Person",
        ...person,
        name: profile.name,
        url,
        mainEntityOfPage: page,
        description: profile.bio,
        jobTitle: "Full-stack developer",
        homeLocation: { "@type": "Place", name: profile.location },
        affiliation: {
          "@type": "CollegeOrUniversity",
          name: "Maharaja Agrasen Institute of Management Studies",
        },
        knowsAbout: [
          "Software engineering",
          "Application security",
          "Artificial intelligence",
          "Data analytics",
        ],
        sameAs: accounts.map((a) => a.url),
      },
      ...projects.map((p) => ({
        "@type": "SoftwareSourceCode",
        ...ref(p.id),
        name: p.title,
        author: person,
        description: p.summary,
        image: new URL("/work/" + p.id + (p.id === "resumeiq" ? ".svg" : "-hd.webp"), url).href,
        ...(p.demo ? { url: p.demo } : {}),
        ...(p.repo ? { codeRepository: github + "/" + p.repo } : {}),
        isPartOf: page,
      })),
    ],
  };
  const html = renderToString(createElement(App));
  return template
    .replace(schema, () =>
      schema.replace("{}", () => JSON.stringify(schemaData).replaceAll("<", "\\u003c")),
    )
    .replace(root, () => '<div id="root">' + html + "</div>");
}

export function privateShell(template) {
  const entry = template.match(/<script [^>]*type="module"[^>]*><\/script>/g);
  const css = template.match(/<link [^>]*rel="stylesheet"[^>]*>/g);
  if (!entry || !css) throw Error("Cannot find the built application assets");
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex,nofollow"><title>Shreyansh Jain</title>',
    ...entry,
    ...css,
    '</head><body><div id="root"></div></body></html>',
  ].join("\n");
}

if (process.argv[1]?.endsWith("prerender.mjs")) {
  const template = readFileSync("dist/index.html", "utf8");
  writeFileSync("dist/private.html", privateShell(template));
  writeFileSync("dist/index.html", renderPortfolio(template));
}
