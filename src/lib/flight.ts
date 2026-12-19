import cues from "../data/tour-cues.json";

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function smooth(a: number, b: number, p: number) {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const stops = cues.chapters;
export const ids = stops.map((s) => s.id);
export const captions = [
  "Follow the astronaut through four projects I’ve built.",
  "ResumeIQ is my private document management project.",
  "I worked on LokSrijan, a civic technology prototype.",
  "I built NCRAirLens with Python, Pandas and Streamlit.",
  "I contributed to EcoTwin AI, a virtual campus built with React.",
  "I study computer applications at MAIMS in New Delhi.",
  "Choose a skill to see related work.",
  "Explore my internships, student leadership and education.",
  "Ask Orbit to explain a project or take you back to it.",
  "Let’s talk about an internship or a project.",
];
export function interval(anchors: number[], y: number) {
  let index = 0;
  while (index < anchors.length - 1 && anchors[index + 1] <= y + 0.5) index++;
  return {
    index,
    p:
      index === anchors.length - 1
        ? 0
        : clamp01((y - anchors[index]) / Math.max(1, anchors[index + 1] - anchors[index])),
  };
}
export function pathAt(index: number, p: number, mobile = false, still = false) {
  const next = Math.min(stops.length - 1, index + 1);
  const a = stops[index],
    b = stops[next];
  const u = still ? Number(p >= 0.52) : smooth(0.12, 0.75, p);
  const lead = still ? u : smooth(0, 0.4, p);
  const side = mobile ? "portrait" : "wide";
  const get = (i: number) => mix(a[side][i], b[side][i], u) / 100;
  const arc = still ? 0 : Math.sin(Math.PI * smooth(0.15, 0.75, p)) ** 2;
  const turn = still ? 0 : Math.sin(Math.PI * 2 * smooth(0.12, 0.75, p));
  const active = u >= 0.5 ? next : index;
  const grip = still ? 0 : smooth(0.16, 0.32, p) * (1 - smooth(0.62, 0.74, p));
  return {
    index,
    mobile,
    next,
    p,
    u,
    lead,
    active,
    arc,
    turn,
    grip,
    owner: p < 0.32 ? "source" : p < 0.62 ? "hand" : "destination",
    x: get(0),
    y: get(1),
    height: get(2),
    pitch: mix(
      [0, 0.05, 0.23, 0, 0.12, -0.04, 0.07, 0, 0, 0][index],
      [0, 0.05, 0.23, 0, 0.12, -0.04, 0.07, 0, 0, 0][next],
      u,
    ),
    fov: mix(a.verticalFovDeg, b.verticalFovDeg, u),
    yaw: mix(a.textSide === "left" ? 0 : 0.55, b.textSide === "left" ? 0 : 0.55, u) + 0.25 * turn,
  };
}
export type Path = ReturnType<typeof pathAt>;
export function chapterFrom(hash: string) {
  const raw = hash.replace(/^#/, "").replace(/^case\//, "");
  if (raw === "projects" || raw === "vault") return "projects";
  if (raw === "certs" || raw === "resume") return "experience";
  return ids.includes(raw) ? raw : "hero";
}
export type Demo = { skill: number; role: number; note: boolean };
export const initial: Demo = { skill: 0, role: 0, note: false };
export type SetDemo = (part: Partial<Demo>) => void;
export function mark(id: string, d: Demo) {
  if (id === "skills") return d.skill;
  if (id === "experience") return d.role;
  return id === "about" ? Number(d.note) : 0;
}
