import socials from "../data/socials.json";
import projects from "../data/projects.json";
import lab from "../data/lab.json";
import profile from "../data/profile.json";
import certs from "../data/certifications.json";
import skills from "../data/skills.json";
export const palettes = ["Aurora", "Mars", "Tokyo"];
export const work: Array<(typeof projects)[number] | (typeof lab)[number]> = [...projects, ...lab];
export type Answer = {
  text: string;
  related?: number[];
  section?: string;
  theme?: string;
  resume?: boolean;
  follow?: string[];
  links?: Array<{ label: string; url: string }>;
};
const training: Record<string, string> = {
  "Secure Password Vault":
    "encryption encrypt storage secrets credentials security passwords privacy cybersecurity secure password manager protect strength local json",
  LokSrijan: "civic ai reports residents hackathon government city community reporting civic",
  NCRAirLens:
    "pollution delhi python analytics dashboard stations air smog quality pm25 pm10 environment visualization",
  "EcoTwin AI":
    "eco carbon campus energy climate water buildings react frontend sustainability electricity consumption",
  ResumeIQ:
    "gemini resume analyzer resumes generative ai uploads privacy career reports recruitment llm",
  "Digital Detective":
    "media literacy game backend investigations jwt scores gamer team authentication apis",
  NUTRIPACK: "hackathon packaging food smart india materials proposal recommendation",
};
function clean(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(eco twin|lok srijan|ncr air lens|ncr airlens|resume iq)\b/g, (m) =>
      m.replaceAll(" ", ""),
    )
    .replace(/\b(back[ -]end|server side)\b/g, "backend")
    .replace(/\b(javascript|java script)\b/g, "javascript")
    .replace(/\b(kaise banaya|kaise kaam karta hai)\b/g, "how does it work")
    .replace(/\b(batao|dikhao|bataiye)\b/g, "tell me")
    .replace(/\b(padhai|padhaai)\b/g, "education")
    .replace(/\b(kaun hai|kon hai)\b/g, "who")
    .replace(/\bpostgres\b/g, "postgresql")
    .replace(/\b(react|express)\.js\b/g, "$1")
    .replace(
      /\b(js|ts|py|k8s)\b/g,
      (v) => ({ js: "javascript", ts: "typescript", py: "python", k8s: "kubernetes" })[v]!,
    )
    .replace(/\b(node|next|react|express)[. ]?js\b/g, "$1")
    .replace(/\bcyber security\b/g, "cybersecurity")
    .replace(/\brestful\b/g, "rest")
    .replace(/\bapi\b/g, "apis")
    .replace(/\bfrontend\b|front.end/g, "frontend")
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim();
}
const words = (v: string) => clean(v).split(" ").filter(Boolean);
const noise = new Set(
  words(
    "i aiassistant work his what projects project the and an a in it on to as of at he me about that how this do you can for from my is with are data ai by shreyansh built build tools used uses use why did app which your applications tell software more tech technical technologies technology it does them",
  ),
);
// Multinomial naive Bayes. Each project is a class with a small labelled
// corpus. Titles and technologies are stronger evidence than prose.
const examples = work.map((p) => {
  const counts = new Map<string, number>();
  for (const [source, weight] of [
    [training[p.title] ?? "", 4],
    [p.title, 8],
    [p.tech.join(" "), 6],
    [p.role, 3],
    ["summary" in p ? p.summary : "", 1],
    [p.detail, 1],
    ["implementation" in p ? p.implementation : "", 1],
  ] as const) {
    for (const token of words(source))
      if (!noise.has(token)) counts.set(token, (counts.get(token) ?? 0) + weight);
  }
  return { counts, total: [...counts.values()].reduce((a, b) => a + b, 0) };
});
const vocabulary = new Set(examples.flatMap((row) => [...row.counts.keys()]));
function rank(text: string) {
  const tokens = [...new Set(words(text))].filter((t) => vocabulary.has(t));
  // Compare each class with an unseen token under a uniform background.
  return examples
    .map(({ counts, total }, i) => {
      const score = tokens.reduce(
        (sum, t) =>
          sum +
          Math.log((((counts.get(t) ?? 0) + 1) * vocabulary.size) / (total + vocabulary.size)),
        0,
      );
      return { i, score };
    })
    .filter((r) => r.score > 0.35)
    .sort((a, b) => b.score - a.score);
}
const toolkit = Array.from(
  new Set([...skills.flatMap((s) => s.items.split(", ")), ...work.flatMap((p) => p.tech)]),
);
const other = [
  "AWS",
  "Kubernetes",
  "Rust",
  "Angular",
  "Spring Boot",
  "Django",
  "Vue",
  "PyTorch",
  "Ruby",
  "Azure",
  "GCP",
  "C++",
  "C#",
  "NextAuth",
  "PHP",
  "Kafka",
  "TensorFlow",
  "MongoDB",
  "Flutter",
  "GraphQL",
  "Swift",
  "Kotlin",
  "Figma",
  "Go",
];
function includes(text: string, item: string) {
  return (" " + text + " ").includes(" " + clean(item) + " ");
}
export function compare(raw: string): Answer {
  const q = clean(raw.slice(0, 24000));
  const found = toolkit.filter((t) => includes(q, t));
  const unknown = other.filter(
    (t) => !found.includes(t) && includes(q, t) && (t !== "Go" || /\b(Go|Golang)\b/.test(raw)),
  );
  const ranked = work
    .map((p, i) => ({ i, tech: p.tech.filter((t) => includes(q, t)) }))
    .filter((x) => x.tech.length)
    .sort((a, b) => b.tech.length - a.tech.length)
    .slice(0, 3);
  const related = ranked.length
    ? ranked.map((row) => row.i)
    : rank(q)
        .slice(0, 2)
        .map((row) => row.i);
  const demonstrated = new Set(
    ranked.flatMap((r) => (work[r.i].role.includes("proposal") ? [] : r.tech)),
  );
  const listedOnly = found.filter((t) => !demonstrated.has(t));
  const evidence = ranked
    .map(
      ({ i, tech }) =>
        work[i].title +
        (work[i].role.includes("proposal") ? " proposes using " : " uses ") +
        tech.join(" and ") +
        ".",
    )
    .join(" ");
  return {
    text: [
      found.length
        ? "Listed skills include " + found.join(", ") + "."
        : "I couldn't find a listed skill by name. Try including the stack in the description.",
      listedOnly.length && demonstrated.size
        ? "No completed example is shown here for " + list.format(listedOnly) + "."
        : "",
      unknown.length ? "I found no portfolio evidence for " + unknown.join(", ") + "." : "",
      evidence || (related.length ? "Related work includes " + work[related[0]].title + "." : ""),
    ]
      .filter(Boolean)
      .join("\n\n"),
    related,
    section: "skills",
    follow: ["Interview questions", "Explain the first", "Recruiter brief"],
  };
}
// Resolve titles in the order the visitor asked about them. A single spelling
// error is allowed on distinctive names, never on short skill abbreviations.
const aliases = [
  ["secure password vault", "password vault", "vault", "password manager"],
  ["loksrijan"],
  ["ncrairlens", "air lens"],
  ["ecotwin"],
  ["resumeiq"],
  ["digital detective"],
  ["nutripack"],
];
function near(a: string, b: string) {
  if (b.length < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length)
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}
function mentions(q: string) {
  const tokens = q.split(" ");
  const ids: number[] = [];
  for (let j = 0; j < tokens.length; j++) {
    const i = aliases.findIndex((names) =>
      names.some((name) => {
        const sample = tokens.slice(j, j + name.split(" ").length).join(" ");
        return name === sample || near(sample, name);
      }),
    );
    if (i !== -1 && !ids.includes(i)) ids.push(i);
  }
  return ids;
}
const list = new Intl.ListFormat("en");
const questions = [
  "How would you update a credential without corrupting the JSON file if a write fails?",
  "When two reports describe the same issue, what should a reviewer see before merging them?",
  "How would missing observations affect a seasonal comparison between stations?",
  "What would you check before attributing a spike in water use to one building?",
  "How would you let a user return to a report without keeping the original résumé?",
  "What should the server verify before accepting a game score?",
  "How would you validate a materials recommendation before implementing the proposed service?",
];
function projectLinks(ids: number[], q: string) {
  const links: NonNullable<Answer["links"]> = [];
  for (const i of ids) {
    const p = projects[i];
    if (!p) continue;
    if (p.demo && /demo|live|try|visit|link/.test(q))
      links.push({ label: p.title + " demo", url: p.demo });
    if (/github|code|repo|source|link/.test(q))
      links.push({ label: p.title + " source", url: "https://github.com/sj-builds/" + p.repo });
  }
  return links;
}
function projectReply(ids: number[], q: string): Answer {
  const stack =
    /\b(technology|tech|stack|framework|tools|languages|built with|technologies)\b/.test(q);
  const challenge = /\b(why|problem|challenges?|motivation|purpose)\b/.test(q);
  const more =
    /\b(did|how|details|technical|more|implemented|implementation|built|works|design|approach|architecture|made|deeper|explain|answer|evidence|function|backend|security|privacy|flow)\b/.test(
      q,
    );
  const compare =
    ids.length > 1 &&
    /\b(difference|differ|common|shared|compare|comparison|versus|vs|both|between|similarities)\b/.test(
      q,
    );
  const links = projectLinks(ids, q);
  if (/\b(interview|ask him|quiz)\b/.test(q) && !/answer|implementation/.test(q)) {
    return {
      text: ids
        .slice(0, 3)
        .map((i) => work[i].title + "\n" + questions[i])
        .join("\n\n"),
      related: ids,
      follow: ["Show the implementation", "What stack does it use?"],
    };
  }
  const text = ids.map((i) => {
    const p = work[i];
    const tools = list.format(p.tech);
    const body =
      "implementation" in p
        ? challenge
          ? p.detail
          : more
            ? p.implementation
            : p.summary
        : p.detail;
    if (stack && !compare && !challenge && !more)
      return p.title + (p.role.includes("proposal") ? " proposes using " : " uses ") + tools + ".";
    return (
      p.title +
      " · " +
      p.role +
      "\n" +
      body +
      (stack || compare
        ? "\n" +
          (p.role.includes("proposal") ? "Proposed tools include " : "Tools include ") +
          tools +
          "."
        : "")
    );
  });
  if (compare) {
    const shared = work[ids[0]].tech.filter((t) => ids.every((i) => work[i].tech.includes(t)));
    text.unshift(
      shared.length
        ? "Shared tools include " + list.format(shared) + "."
        : "The listed stacks have no tools in common.",
    );
  }
  if (!links.length && /\b(demo|repo|github|source code)\b/.test(q))
    text.unshift("I don’t have a published link for that request. Here’s what’s documented.");
  return {
    text: text.join("\n\n"),
    related: ids,
    links,
    follow:
      ids.length > 1
        ? ["Explain the first", "Explain the second", "Interview questions"]
        : stack || more
          ? ["Interview question", "Project links", "Other projects"]
          : ["How does it work?", "Tech stack", "Project links"],
  };
}
const rolePaths = [
  {
    pattern: /\b(data|analyst|analytics|python)\b/,
    ids: [2, 6],
    focus: "Data analysis",
    why: "Start with NCRAirLens for a working Pandas dashboard. NUTRIPACK is a design proposal for recommendations using Python and SciPy.",
  },
  {
    pattern: /\b(security|cybersecurity|appsec|privacy|secure)\b/,
    ids: [0, 5, 4],
    focus: "Application security",
    why: "The Java vault covers encrypted storage. Digital Detective checks scores on the server. ResumeIQ discards the uploaded résumé after analysis.",
  },
  {
    pattern: /\b(frontend|ui|react)\b/,
    ids: [3, 2],
    focus: "Frontend development",
    why: "EcoTwin connects a React campus model to charts. NCRAirLens shows how visitors can explore a data set through Streamlit.",
  },
  {
    pattern: /\b(ai|llm|gemini|machine learning)\b/,
    ids: [4, 1],
    focus: "AI applications",
    why: "ResumeIQ generates career reports with Gemini. LokSrijan proposes groups of related civic reports that a human reviewer checks.",
  },
  {
    pattern: /\b(backend|back end|server|full stack|fullstack|apis)\b/,
    ids: [5, 4, 1],
    focus: "Backend development",
    why: "Digital Detective covers JWT authentication, server-side scoring and PostgreSQL. ResumeIQ uses Prisma to store reports. LokSrijan adds a TypeScript review workflow.",
  },
];
function explore(q: string, context: number[]): Answer | undefined {
  const compare = /\b(compare|comparison|between|vs|versus|difference|both|common|differ)\b/.test(
    q,
  );
  const explicit = mentions(q);
  if (explicit.length) {
    if (
      compare &&
      explicit.length === 1 &&
      context.length &&
      /\b(it|that|this|previous|one)\b/.test(q)
    ) {
      const other = context.find((i) => i !== explicit[0]);
      if (other !== undefined) explicit.unshift(other);
    }
    return projectReply(explicit, q);
  }
  if (/\b(recruiter|hiring brief|quick brief|pitch|30 second|shortlist)\b/.test(q)) {
    return {
      text:
        "Shreyansh Jain · New Delhi\nBCA at MAIMS, expected 2028. CGPA 9.0. Open to software engineering internships.\n\nFor backend work, review Digital Detective’s score checks. For data analysis, try the NCRAirLens dashboard. For security, inspect the Java vault’s local storage.\n\n" +
        profile.email,
      section: "contact",
      resume: true,
      related: [5, 2, 0],
      follow: ["Interview questions", "Internships", "Live demos"],
    };
  }
  if (/\b(linkedin|github profile|socials)\b/.test(q)) {
    return {
      text: "Shreyansh’s public profiles",
      links: socials
        .filter((s) => s.label === "LinkedIn" || s.label === "GitHub")
        .map((s) => ({ label: s.label, url: s.url })),
    };
  }
  if (
    /\b(live demos?|working demos?|try online|demos)\b/.test(q) &&
    !includes(q, "it") &&
    !(context.length && q === "live demo")
  ) {
    const related = projects.flatMap((p, i) => (p.demo ? [i] : []));
    return {
      text: "Try air-quality trends in NCRAirLens or explore campus resource use in EcoTwin AI.",
      related,
      links: projectLinks(related, "demo"),
      follow: ["Compare both", "Explain the first", "Explain the second"],
    };
  }
  if (context.length) {
    if (
      /\b(which|what|any|who|ones?)\b/.test(q) &&
      /\b(those|these|them|of the two|of the three)\b/.test(q)
    ) {
      const tech = toolkit.filter((t) => includes(q, t));
      if (tech.length) {
        const matches = context.filter((i) => work[i].tech.some((t) => tech.includes(t)));
        if (!matches.length)
          return {
            text: "None of the selected projects lists " + list.format(tech) + ".",
            related: context,
          };
        return projectReply(matches, "tech stack");
      }
    }
    const which = q.match(/\b(first|second|third|fourth|former|latter|last|1st|2nd|3rd|4th)\b/);
    if (which) {
      const pos = (
        {
          first: 0,
          former: 0,
          second: 1,
          third: 2,
          fourth: 3,
          last: context.length - 1,
          latter: context.length - 1,
          "1st": 0,
          "2nd": 1,
          "3rd": 2,
          "4th": 3,
        } as Record<string, number>
      )[which[1]];
      if (context[pos] !== undefined) return projectReply([context[pos]], q);
    }
    if (
      compare &&
      context.length > 1 &&
      !rank(
        q.replace(
          /\b(compare|comparison|between|vs|versus|difference|both|common|differ|them|their|these|projects)\b/g,
          " ",
        ),
      ).length
    )
      return projectReply(context.slice(0, 3), q);
    if (
      /^(project links|links|repo|github|source code|live demo|implementation|technical details|more|why|tech stack|interview questions?|show the implementation|what problem did it solve)$/.test(
        q,
      )
    )
      return projectReply(context.slice(0, 3), q);
    if (
      /\b(it|its|their|they|that project|them|these)\b/.test(q) &&
      /\b(work|works|implemented|how|why|stack|tech|languages|demo|links?|code|built|challenge|role|security|database|problem|implementation|details)\b/.test(
        q,
      )
    )
      return projectReply(context.slice(0, 3), q);
  }
  if (
    /\b(role|recommend|best|focus|fit|for a|for an|position|engineer|developer|relevant|interview|shortlist)\b/.test(
      q,
    )
  ) {
    const path = rolePaths.find((r) => r.pattern.test(q));
    if (/\b(interview|quiz)\b/.test(q)) return projectReply(path?.ids ?? [5, 2, 0], q);
    if (path)
      return {
        text: path.focus + "\n" + path.why,
        related: path.ids,
        follow: ["Explain the first", "Interview questions", "Compare both"],
      };
  }
  return;
}

export function answer(raw: string, context: number[] = []): Answer {
  const q = clean(raw.slice(0, 1200));
  context = context.filter((i) => Number.isInteger(i) && !!work[i]);
  const has = (r: RegExp) => r.test(q);
  const theme =
    palettes.find((t) => includes(q, t)) ??
    (has(/\b(warm|sunset|orange)\b/)
      ? "Mars"
      : has(/\b(default|blue|cool)\b/)
        ? "Aurora"
        : has(/\b(monochrome|minimal)\b/)
          ? "Tokyo"
          : undefined);
  if (
    theme &&
    (has(/\b(theme|switch|set|change|enable|activate|mode)\b/) || q === theme.toLowerCase())
  )
    return { text: "Switched to " + theme + ". You can change it again in Settings.", theme };
  if (
    has(
      /\b(email address|email id|contact info|contact details|how can i reach|how do i contact)\b/,
    )
  )
    return {
      text: "You can reach Shreyansh at " + profile.email + " or use the contact form.",
      section: "contact",
    };
  if (
    has(/\b(education|college|degree|cgpa)\b/) &&
    has(/\b(experience|internships?|job history)\b/)
  ) {
    const jobs = profile.experience.filter((j) => j.title.includes("Intern"));
    return {
      text:
        "Shreyansh is studying for a BCA at MAIMS, GGSIPU. His CGPA is 9.0 and he expects to graduate in 2028.\n\n" +
        jobs.map((j) => j.title + " · " + j.org + " · " + j.period).join("\n"),
      section: "experience",
      resume: true,
      follow: ["Internships", "Certifications", "Recruiter brief"],
    };
  }
  const extended = explore(q, context);
  if (extended) return extended;
  if (has(/\b(why should|why hire|strengths|stand out|good fit|recommend him)\b/))
    return {
      text: "Shreyansh combines backend engineering and security training. He implemented server-side score checks for Digital Detective, processed résumé uploads in memory in ResumeIQ and built a local password vault in Java.",
      related: [5, 4, 0],
      section: "experience",
    };
  if (has(/\b(salary|compensation|relocate|relocation|age|birthday|phone|address|pay|ctc)\b/))
    return {
      text: "I don’t have a public answer for that. You can ask Shreyansh directly.",
      section: "contact",
    };
  if (
    has(
      /\b(hire|hiring|availability|available|reach|touch|contact|email|mail|collaborate|opportunities)\b/,
    )
  )
    return {
      text:
        "Shreyansh is open to internships and collaborations. Email " +
        profile.email +
        " or use the contact form.",
      section: "contact",
    };
  if (
    has(/\b(certificates?|certifications?|credentials|badges|certified)\b/) &&
    !has(/password|vault/)
  ) {
    const filter = words(q).filter(
      (t) =>
        t.length >= 3 &&
        !noise.has(t) &&
        !/^cert|badges?|credentials|list|show|any|all|does|have|has|from|did|earned$/.test(t),
    );
    const scored = certs
      .map((item) => ({
        item,
        score: filter.filter((t) =>
          includes(clean(item.title + " " + item.issuer + " " + item.year), t),
        ).length,
      }))
      .sort((a, b) => b.score - a.score);
    const relevant = scored
      .filter((row) => row.score > 0 && row.score === scored[0].score)
      .map((row) => row.item);
    return {
      text: (relevant.length ? relevant : certs)
        .slice(0, has(/\ball\b/) ? certs.length : 5)
        .map((c) => c.title + " · " + c.issuer + " · " + c.year)
        .join("\n"),
      section: "certs",
    };
  }
  if (
    has(
      /\b(education|study|studying|studies|cgpa|graduate|graduation|university|college|bca|degree|school)\b/,
    )
  )
    return {
      text: "Shreyansh is pursuing a Bachelor of Computer Applications at Maharaja Agrasen Institute of Management Studies, GGSIPU, in New Delhi. His CGPA is 9.0 and he expects to graduate in 2028.",
      section: "experience",
    };
  if (has(/\b(cyphex|leadership|led|founder|societies|placement)\b/))
    return { text: profile.leadership, section: "about" };
  if (
    !has(/\b(experience with|experience in|experience using)\b/) &&
    has(
      /\b(intern|internship|internships|job|experience|previous roles|work history|eduskills|vaultofcodes)\b/,
    )
  ) {
    const jobs = profile.experience.filter((p) => p.title.includes("Intern"));
    const focus = jobs.filter((p) =>
      words(p.org + " " + p.title).some((t) => t.length > 3 && t !== "intern" && includes(q, t)),
    );
    return {
      text: (focus.length ? focus : jobs)
        .map((j) => j.title + " · " + j.org + " (" + j.period + ")\n" + j.summary)
        .join("\n\n"),
      section: "experience",
    };
  }
  if (has(/\b(resume|cv|pdf)\b/) && !has(/\b(analyzer|analyser|analysis|analyze|analyzes)\b/))
    return {
      text: "The December 2026 résumé covers Shreyansh’s education, internships, projects and certifications.",
      resume: true,
    };
  if (
    has(/\b(based|location|live|lives|city|where are you from|where is he from)\b/) &&
    !has(/demo|project|civic/)
  )
    return {
      text: "Shreyansh is based in " + profile.location + " (IST, UTC+5:30).",
      section: "contact",
    };
  if (
    has(
      /\b(who|introduce|yourself|background|bio|biography|about him|about you|web developer|full stack developer)\b|^about( shreyansh)?$|^hi$|^hello$/,
    )
  )
    return {
      text: "Shreyansh Jain is a full-stack developer and BCA student in New Delhi. He builds AI tools and secure web apps, and founded the CYPHEX cybersecurity community.",
      section: "about",
      follow: ["What has he built?", "Internships"],
    };
  if (
    has(/\b(project repos?|project code|source code|repositories|github projects)\b/) &&
    !rank(q).length
  )
    return {
      text: "These four projects have public repositories.",
      links: projectLinks([0, 1, 2, 3], "source"),
      section: "projects",
    };
  if (has(/\b(other projects|all projects|all work|everything)\b/))
    return {
      text: "Explore four projects in 3D and three more in the lab. Pick a title to see how it works.",
      section: "projects",
      related: work.map((_, i) => i),
    };
  const missing = other.filter(
    (t) => includes(q, t) && !toolkit.includes(t) && (t !== "Go" || /\b(Go|Golang)\b/.test(raw)),
  );
  if (missing.length) return compare(raw);
  const sorted = rank(q);
  if (
    context.length &&
    has(
      /\b(it|they|their|that one|its|those|these|them|more|stack|technologies|how so|explain|go deeper)\b/,
    ) &&
    !sorted.length
  )
    return projectReply(context.slice(0, 3), q);
  if (
    has(/\b(skills|stack|toolkit|technologies|languages|programming languages|know)\b/) &&
    !sorted.length
  )
    return {
      text: skills.map((s) => s.category + " · " + s.items).join("\n\n"),
      section: "skills",
    };
  if (has(/\b(ai|llm|generative|machine learning)\b/) && !has(/\b(ecotwin|loksrijan|resumeiq)\b/))
    return {
      text: "ResumeIQ uses Gemini to generate career reports. LokSrijan suggests related civic reports for a person to review. EcoTwin AI visualizes campus resource use.",
      related: [4, 1, 3],
      follow: ["Tell me about ResumeIQ", "Compare LokSrijan and EcoTwin"],
    };
  if (sorted.length) {
    const many = has(/\b(vs|versus|compare|difference|between|both|projects|and)\b/);
    return projectReply(
      sorted.slice(0, many ? 3 : 1).map((r) => r.i),
      q,
    );
  }
  const listed = toolkit.filter((t) => includes(q, t));
  if (listed.length)
    return {
      text:
        "Shreyansh lists " +
        listed.join(", ") +
        " in his toolkit. See the full list of languages, development tools and security skills.",
      section: "skills",
    };
  if (has(/\b(projects?|work|build|built|portfolio|github)\b/))
    return {
      text: "Start with the Java password vault, explore civic reporting in LokSrijan, or compare air quality and campus resource data.",
      section: "projects",
      related: [0, 1, 2, 3],
    };
  return {
    text: "I can answer from Shreyansh’s portfolio. Try a technology, a project title or a question about his experience.",
    follow: ["Show the Python project", "Education", "AI projects"],
  };
}

// The optional native model ranks excerpts, but can never generate HTML,
// destinations, project names or actions. All output is looked up locally.
export const passages: { text: string; project?: number }[] = [
  { text: profile.about },
  { text: profile.leadership },
  ...profile.experience.map((j) => ({
    text: j.title + " · " + j.org + " · " + j.period + "\n" + j.summary,
  })),
  ...skills.map((s) => ({ text: s.category + " · " + s.items })),
  ...work.flatMap((p, project) => [
    { text: p.title + " · " + p.role + "\n" + p.detail, project },
    {
      text:
        p.title +
        " · " +
        list.format(p.tech) +
        ("implementation" in p ? "\n" + p.implementation : "\n" + p.role),
      project,
    },
  ]),
];
export function citations(raw: string) {
  if (!/^\[\s*(?:\d{1,2}\s*(?:,\s*\d{1,2}\s*){0,2})?\]$/.test(raw.trim())) return [];
  try {
    const ids: number[] = JSON.parse(raw);
    return [...new Set(ids)]
      .filter((i) => Number.isInteger(i) && !!passages[i])
      .map((i) => passages[i]);
  } catch {
    return [];
  }
}
