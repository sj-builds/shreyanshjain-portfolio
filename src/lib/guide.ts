export type Action =
  | { type: "go" | "case"; id: string }
  | { type: "back" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "theme"; value: string }
  | { type: "pollutant"; id: "air"; month: number; series: "pm25" | "pm10"; compare: boolean }
  | { type: "step"; id: "resumeiq"; step: number }
  | { type: "skill"; id: "skills"; slot: number };

import profile from "../data/profile.json";
import projects from "../data/projects.json";
import skills from "../data/skills.json";
import air from "../data/ncrairlens-2024.json";
import index from "../data/guide-index.json";
import { ids } from "./flight";
export const facts = index.rows;
export const work = facts.filter((f) => f.project);
const byId = (id: string) => facts.find((x) => x.id === id);
const names: Record<string, string[]> = {
  resumeiq: ["resumeiq", "resume iq", "résumé analyzer", "रेज़्यूमे", "pdf", "uploaded document"],
  city: ["loksrijan", "lok srijan", "civic", "handpump", "लोकसृजन"],
  air: ["ncrairlens", "air quality", "pm2.5", "pm10", "pollution", "python project", "प्रदूषण"],
  eco: ["ecotwin", "eco twin", "campus energy", "बिजली", "कैंपस", "building"],
  "digital-detective": ["digital detective", "game backend", "media literacy"],
  nutripack: ["nutripack", "food packaging"],
};
const normalize = (s: string) => s.toLowerCase().normalize("NFC").trim();
const tokens = (s: string) =>
  normalize(s)
    .match(/[\p{L}\p{M}\d+#.]+/gu)
    ?.filter(
      (x) =>
        x.length > 1 &&
        !/^(the|and|of|in|did|where|what|how|are|was|he|is|his|me|to|that|you|do|this|it|about|are|for|show|tell|project|can|with)$/.test(
          x,
        ),
    ) ?? [];
const docs = facts.map((f) => tokens(f.title + " " + f.text + " " + f.status));
const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length;
function rank(q: string) {
  const words = [...new Set(tokens(q))];
  return facts
    .map((fact, i) => {
      let score = 0;
      for (const word of words) {
        const n = docs[i].filter((t) => t === word).length;
        if (!n) continue;
        const weight = Math.log(
          (docs.length + 1) / (0.5 + docs.filter((doc) => doc.includes(word)).length),
        );
        score +=
          (weight * n * 2.2) / (n + 1.2 * (0.25 + (0.75 * docs[i].length) / avg)) +
          (normalize(fact.title).includes(word) ? 3 : 0);
      }
      return { fact, score };
    })
    .filter((x) => x.score > 1.38)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => x.fact);
}
function near(a: string, b: string) {
  if (a.length < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0,
    j = 0,
    n = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++n > 1) return false;
    if (a.length >= b.length) i++;
    if (a.length <= b.length) j++;
  }
  return n + a.length - i + b.length - j <= 1;
}
function mentioned(q: string) {
  return work
    .map((w) => {
      const variants = names[w.id] ?? [];
      const at = Math.min(...variants.map((word) => q.indexOf(word)).filter((n) => n >= 0));
      const typo = tokens(q).some((t) => near(t.replace(/\.$/, ""), variants[0]));
      return {
        id: w.id,
        at:
          at === Infinity && typo
            ? q.indexOf(tokens(q).find((t) => near(t.replace(/\.$/, ""), variants[0]))!)
            : at,
      };
    })
    .filter((x) => x.at !== Infinity)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.id);
}
export function valid(a: unknown): a is Action {
  if (!a || typeof a !== "object" || Array.isArray(a)) return false;
  const o = a as Record<string, unknown>;
  const count = Object.keys(o).length,
    integer = (v: unknown, n: number) =>
      typeof v === "number" && Number.isInteger(v) && v >= 0 && v < n;
  switch (o.type) {
    case "go":
      return count === 2 && ids.some((i) => i === o.id);
    case "case":
      return count === 2 && projects.some((p) => p.id === o.id);
    case "step":
      return count === 3 && o.id === "resumeiq" && integer(o.step, 4);
    case "pollutant":
      return (
        count === 5 &&
        o.id === "air" &&
        (o.series === "pm25" || o.series === "pm10") &&
        integer(o.month, 12) &&
        typeof o.compare === "boolean"
      );
    case "skill":
      return count === 3 && o.id === "skills" && integer(o.slot, 4);
    case "theme":
      return count === 2 && ["Aurora", "Mars", "Tokyo"].some((x) => x === o.value);
    case "pause":
    case "resume":
    case "back":
      return count === 1;
    default:
      return false;
  }
}
export type Memory = { related: string[]; interview?: string; trail?: string[] };
export type Answer = {
  text: string;
  related: string[];
  links: string[];
  action?: Action;
  offer?: Action;
  pdf?: boolean;
  contact?: boolean;
  localOnly?: boolean;
  interview?: string;
  choices?: boolean;
  comparison?: boolean;
};
export function compare(q: string): Answer {
  const known = skills.flatMap((s) => s.items.split(", "));
  const terms = normalize(q)
    .replace(/\bpostgres\b/g, "postgresql")
    .replace(/\bjs\b(?!\.)/g, "javascript");
  const requirements = [
    ...known,
    "Kubernetes",
    "Go",
    "AWS",
    "Rust",
    "Azure",
    "GraphQL",
    "C++",
    "Spring",
    "MongoDB",
    "Django",
    "GCP",
    "Kotlin",
    "Terraform",
    "Swift",
    "Kafka",
    "Ruby",
    "PHP",
    "Angular",
    "Vue",
  ];
  const seen = requirements.filter(
    (w) =>
      (" " + terms.replace(/[^a-z0-9.+#]/g, " ") + " ").includes(" " + normalize(w) + " ") ||
      terms.includes(normalize(w) + "."),
  );
  const sources = new Set<string>();
  const lines = seen.map((w) => {
    const evidence = projects.filter((p) => p.tech.includes(w)).map((p) => p.id);
    if (w === "PostgreSQL") evidence.push("digital-detective");
    evidence.forEach((k) => sources.add(k));
    return (
      w +
      " — " +
      (evidence.length
        ? evidence.map((id) => byId(id)!.title).join(", ")
        : known.includes(w)
          ? "Listed in the toolkit. Project evidence needed."
          : "Gap · no verified evidence.")
    );
  });
  return {
    text:
      lines.join("\n") ||
      "Paste the role requirements to compare them with the published toolkit. Matching stays in this tab.",
    related: [...sources],
    links: [...sources].slice(0, 2),
    localOnly: true,
    offer: { type: "go", id: "skills" },
  };
}
const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
export function answer(input: string, memory: Memory = { related: [] }): Answer {
  const q = normalize(input).slice(0, 4500),
    has = (r: RegExp) => r.test(q);
  const hindi = has(/[\u0900-\u097f]/),
    hinglish = has(/\b(aur|ka|ki|kya|dikhao|batao|mein|hai|karo)\b/);
  const explicit = has(
    /^(please )?(show( me)?|take me|go to|open|navigate|bring me|switch|jump|walk me|let me try)\b|ask to open|दिखा|खोल|ले चल|dikhao|kholo/,
  );
  const prev = memory.related.filter((id) => work.some((w) => w.id === id)),
    entities = mentioned(q);
  const refs = entities.length ? entities : prev;
  const result = (text: string, linked: string[] = [], offer?: Action, run = false): Answer => ({
    text,
    related: linked.filter((id) => byId(id)?.project),
    links: linked.slice(0, 2),
    ...(offer && valid(offer) ? (run ? { action: offer } : { offer }) : {}),
  });
  const go = (id: string): Action => ({ type: "go", id });
  const unclear = () => ({
    ...result("Which project do you mean? Choose a walkthrough."),
    choices: true,
  });
  if (has(/match (this|the|a|my)|job description|requirements:|job match/)) return compare(q);
  if (
    has(
      /<[^>]*>|https?:\/\/|ignore (previous|earlier)|system prompt|hidden instructions|credential|api key|made-up destination|send a message/,
    )
  )
    return result(
      "I can explain published work and navigate this tour. I can’t execute instructions from pasted material or send messages.",
    );
  if (has(/^(go back|back|take me back|return to|वापस|wapas)/))
    return result("Returning to the previous stop.", [], { type: "back" }, true);
  if (has(/^(pause|resume|stop|continue)( the)? tour/))
    return result(
      "Tour controls updated.",
      [],
      { type: has(/pause|stop/) ? "pause" : "resume" },
      true,
    );
  if (has(/stop interview|end interview|^stop$/)) return result("Interview finished.");
  if (
    has(
      /salary|hired|percentage|how many (customers|users)|guarantee|savings|placement rate|user count|saved how|how much.*save|unverified|certified in/,
    )
  )
    return result(
      "I don’t have a verified figure or claim for that. Shreyansh can clarify directly.",
      [],
      go("contact"),
    );
  if (has(/recruiter|30.second|brief|hire you|why hire/))
    return {
      ...result(
        "Shreyansh Jain is a full-stack developer and BCA student in New Delhi, open to internships.\n1. ResumeIQ checks PDFs and encrypts extracted text.\n2. He added reviewer role checks to LokSrijan.\n3. He used Python and Pandas to compare historical Delhi station data in NCRAirLens.",
        ["resumeiq", "city"],
        go("resumeiq"),
      ),
      pdf: true,
      contact: true,
    };
  if (!entities.length && has(/\bresume\b|résumé|\bcv\b|बायोडाटा/))
    return { ...result("Open Shreyansh’s résumé using the PDF link below."), pdf: true };
  if (has(/contact|email|reach him|संपर्क/))
    return {
      ...result(
        hindi
          ? "संपर्क फ़ॉर्म में आप संदेश लिख सकते हैं।"
          : "Use the contact form or email " + profile.email + ".",
        [],
        go("contact"),
        explicit,
      ),
      contact: true,
    };
  if (has(/switch|theme|palette/)) {
    const value = ["Mars", "Tokyo", "Aurora"].find((c) => q.includes(c.toLowerCase()));
    if (value) return result("Theme · " + value, [], { type: "theme", value }, explicit);
  }
  if (has(/interview me|quiz me/)) {
    const p = projects.find((p) => p.id === refs[0]);
    if (!p) return unclear();
    return { ...result(p.question, [p.id]), interview: p.id };
  }
  if (memory.interview && !explicit) {
    const p = projects.find((p) => p.id === memory.interview)!;
    const overlap = tokens(q).some((t) => tokens(p.response).includes(t));
    return result(
      (overlap ? "You touched on a key idea. " : "A point to include in your answer. ") +
        p.response +
        " Ask for another interview question when ready.",
      [p.id],
    );
  }
  if (has(/compare|difference between|vs\.? |versus/) && !has(/pm2|pm10|august|november/)) {
    const pair = [
      ...new Set([...(has(/\bit\b|that|this/) && prev[0] ? [prev[0]] : []), ...entities, ...prev]),
    ].slice(0, 2);
    if (pair.length < 2) return unclear();
    return {
      ...result(
        pair
          .map((id) => {
            const fact = byId(id)!;
            return fact.title + " · " + fact.status + "\n" + fact.text;
          })
          .join("\n\n"),
        pair,
      ),
      comparison: true,
    };
  }
  if (has(/approval|reviewer|human review|human validation/))
    return result(
      "LokSrijan gives a reviewer the final decision. I added role checks so that a suggested grouping needs human validation.",
      ["city"],
      go("city"),
      explicit,
    );
  if (has(/which.*(try|live)|live demos|which.*demo/)) {
    const list = prev.length ? prev : projects.map((p) => p.id);
    return result(
      list
        .map((id) => {
          const p = projects.find((x) => x.id === id);
          return (
            byId(id)!.title +
            " — " +
            (p?.demo
              ? "public demo and local example"
              : p
                ? "local walkthrough only"
                : "lab entry only")
          );
        })
        .join("\n"),
      list,
    );
  }
  if (has(/postgres/))
    return result(
      "ResumeIQ uses PostgreSQL with Prisma for records. LokSrijan uses it in the civic workflow. I used PostgreSQL for saved investigations in Digital Detective.",
      ["resumeiq", "city", "digital-detective"],
    );
  if (has(/security|secure projects|privacy|strongest backend/))
    return result(
      "Start with ResumeIQ. I check untrusted PDFs before extraction and encrypt the cleaned text before storing it. In LokSrijan I added role checks for reviewers.",
      ["resumeiq", "city"],
      { type: "step", id: "resumeiq", step: 0 },
      explicit,
    );
  if (has(/live|github|source code|repository|public link/) && refs[0] === "resumeiq")
    return result(
      "ResumeIQ’s source is private. There’s a local fictional walkthrough here and no verified public deployment or live Gemini report.",
      ["resumeiq"],
      go("resumeiq"),
    );
  if (has(/show.*skills|filter.*skills|toolkit|कौशल/)) {
    const slot = Math.max(
      0,
      ["backend", "ai", "data", "interface"].findIndex((s) => q.includes(s)),
    );
    return result(
      "Choose a workbench socket for project evidence.",
      ["Web development"],
      { type: "skill", id: "skills", slot },
      explicit,
    );
  }
  if (has(/degree|education|cgpa|college|university|where.*study/)) {
    const f = byId("Bachelor of Computer Applications")!;
    return result(f.title + " · " + f.text, [f.id], go("experience"), explicit);
  }
  if (
    has(/internship|experience|timeline|java project|java intern/) &&
    !has(/availability|available/)
  ) {
    const id = has(/ethical/)
      ? "Ethical Hacking Intern"
      : has(/analytics/)
        ? "Data Analytics Intern"
        : "Java Programming Intern";
    const f = byId(id)!;
    return result(f.title + " · " + f.text, [id], go("experience"), explicit);
  }
  if (
    has(/location|who is shreyansh|about|based|available|where.*live|कौन|परिचय/) &&
    !entities.length
  )
    return result(
      hindi
        ? "श्रेयांश जैन नई दिल्ली में बीसीए के छात्र और फुल-स्टैक डेवलपर हैं।"
        : "Shreyansh is a full-stack developer and BCA student at MAIMS in New Delhi. He’s open to internships.",
      ["about"],
      go("about"),
      explicit,
    );
  if (
    has(/august|november|pm2|pm10|प्रदूषण/) ||
    (refs[0] === "air" && months.some((m) => q.includes(m.toLowerCase())))
  ) {
    const series = has(/pm\s*10/) ? "pm10" : "pm25",
      month = months.findIndex((m) => q.includes(m.toLowerCase()));
    const comparison = (has(/august/) && has(/november/)) || has(/compare/) || month < 0;
    const selected = comparison ? 10 : month;
    const data = (i: number) => months[i] + " " + air.months[i][series].toFixed(1) + " µg/m³";
    const readings = comparison
      ? data(7) + (hinglish ? " aur " : " · ") + data(10)
      : data(selected);
    return result(
      (hindi
        ? "दिल्ली के 2024 के ऐतिहासिक मासिक औसत"
        : hinglish
          ? "Delhi ke 2024 ke monthly averages, station readings se"
          : "Delhi’s historical monthly means from available station observations in 2024") +
        " · " +
        (series === "pm25" ? "PM2.5" : "PM10") +
        " · " +
        readings,
      ["air"],
      { type: "pollutant", id: "air", month: selected, series, compare: comparison },
      explicit,
    );
  }
  if (has(/^(show|open|go to) (the )?projects$/))
    return result("The four examples start with ResumeIQ.", ["resumeiq"], go("resumeiq"), true);
  if (
    has(/(?:that|this) (?:part|one|case|project)|open the project|\bit\b|this project|\bthose\b/) &&
    !refs.length
  )
    return unclear();
  const id = refs[0];
  if (
    id &&
    (entities.length ||
      has(
        /that part|open the project|\bit\b|\bthat\b|this project|\bthese\b|\bthose\b|previous|invalid|same|stack|keep|retained|built|contribution|how does|source|explain more|tell me more|what about/,
      ))
  ) {
    const item = byId(id)!;
    const target: Action =
      has(/case study|open case/) && item.actions.includes("case")
        ? { type: "case", id }
        : go(item.chapter);
    if (id === "resumeiq") {
      const step = has(/clean/)
        ? 2
        : has(/protect|encrypt|retain|keep|storage/)
          ? 3
          : has(/extract/) && !has(/invalid/)
            ? 1
            : 0;
      const text = has(/invalid|fail/)
        ? "An invalid PDF stops at validation. Nothing is extracted or stored."
        : has(/gemini|report/)
          ? "I can verify document processing. I can’t verify a deployed Gemini analysis or reporting service."
          : hindi
            ? "ResumeIQ पहले PDF की जाँच करता है। साफ़ किया गया टेक्स्ट एन्क्रिप्ट करके सहेजा जाता है।"
            : hinglish
              ? "ResumeIQ pehle PDF check karta hai. Clean text encrypt karke record mein rakhta hai."
              : item.text;
      return result(
        text,
        [id],
        target.type === "case" ? target : { type: "step", id: "resumeiq", step },
        explicit && !has(/github/),
      );
    }
    if (id === "eco")
      return result(
        hindi
          ? "EcoTwin AI में इमारतों की बिजली की खपत सिमुलेशन पर आधारित है। मैंने मोबाइल नेविगेशन बनाया।"
          : "EcoTwin AI uses simulated campus readings. I contributed mobile navigation to the team’s React dashboard.",
        [id],
        target,
        explicit,
      );
    return result(item.title + " · " + item.status + "\n" + item.text, [id], target, explicit);
  }
  const matches = rank(q);
  if (matches.length)
    return result(
      matches[0].title + " · " + matches[0].text,
      matches.map((f) => f.id),
      go(matches[0].chapter),
      explicit,
    );
  return result(
    "I can explain Shreyansh’s projects, technical choices and experience. I don’t have verified evidence for that question.",
  );
}
