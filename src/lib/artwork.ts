import type projects from "@/data/projects.json";

export function artwork(work: (typeof projects)[number]) {
  return "/work/" + work.id + (work.id === "resumeiq" ? ".svg" : ".webp");
}
