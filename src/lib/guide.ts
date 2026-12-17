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
  const q = clean(raw);
  const found = toolkit.filter((t) => includes(q, t));
  const unknown = other.filter(
    (t) => includes(q, t) && (t !== "Go" || /\b(Go|Golang)\b/.test(raw)),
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
      unknown.length ? "I found no portfolio evidence for " + unknown.join(", ") + "." : "",
      evidence || (related.length ? "Related work includes " + work[related[0]].title + "." : ""),
    ]
      .filter(Boolean)
      .join("\n\n"),
    related,
    section: "skills",
  };
}
function projectReply(ids: number[], q: string): Answer {
  const stack = /\b(technology|tech|stack|framework|tools|languages|built with)\b/.test(q);
  const more =
    /\b(did|how|details|technical|more|implemented|built|works|design|approach|architecture|made)\b/.test(
      q,
    );
  const text = ids
    .map((i) => {
      const p = work[i];
      if (stack)
        return (
          p.title +
          (p.role.includes("proposal") ? " proposes using " : " uses ") +
          new Intl.ListFormat("en").format(p.tech) +
          "."
        );
      const body =
        "implementation" in p
          ? more
            ? p.implementation
            : /why|problem|challenge/.test(q)
              ? p.detail
              : p.summary
          : p.detail;
      return p.title + " · " + p.role + "\n" + body;
    })
    .join("\n\n");
  return {
    text,
    related: ids,
    follow: stack
      ? ["How does it work?", "Other projects"]
      : ["What stack does it use?", "Other projects"],
  };
}
export function answer(raw: string, context: number[] = []): Answer {
  const q = clean(raw);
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
  )
    return {
      text: certs
        .slice(0, 5)
        .map((c) => c.title + " · " + c.issuer)
        .join("\n"),
      section: "certs",
    };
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
  if (has(/\b(other projects|all projects|all work|everything)\b/))
    return {
      text: "Explore four projects in 3D and three more in the lab. Pick a title to see how it works.",
      section: "projects",
      related: work.map((_, i) => i),
    };
  const sorted = rank(q);
  const explicit = sorted.filter(
    ({ i }) => includes(q, work[i].title) || (includes(q, work[i].title.split(" ")[0]) && i !== 0),
  );
  if (explicit.length)
    return projectReply(
      explicit.map((r) => r.i),
      q,
    );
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
