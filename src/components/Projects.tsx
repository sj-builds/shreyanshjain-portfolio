import { ArrowUpRight, Github, LockKeyhole } from "lucide-react";
import type { CSSProperties } from "react";
import projects from "@/data/projects.json";
export type Project = (typeof projects)[number];

export function Links({ p }: { p: Project }) {
  return (
    <>
      {p.demo && (
        <a
          className="visit"
          aria-label={"Visit " + p.title}
          href={p.demo}
          target="_blank"
          rel="noopener noreferrer"
        >
          Visit project <ArrowUpRight size={17} />
        </a>
      )}
      {p.repo && (
        <a
          className="source"
          aria-label={p.title + " on GitHub"}
          href={"https://github.com/sj-builds/" + p.repo}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Github size={17} /> GitHub <ArrowUpRight size={15} />
        </a>
      )}
      {!p.demo && !p.repo && (
        <span className="private">
          <LockKeyhole size={15} /> Private project
        </span>
      )}
    </>
  );
}
export function Projects() {
  return projects.map((p, i) => (
    <section
      key={p.id}
      className="stop project"
      id={p.id}
      aria-labelledby={p.id + "-title"}
      style={{ "--project": p.accent } as CSSProperties}
    >
      <div className="copy">
        <div className="kicker work-number">
          <span>Selected work</span>
          <i /> {String(i + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
        </div>
        <h2 id={p.id + "-title"} tabIndex={-1}>
          {p.title}
        </h2>
        <p>{p.summary}</p>
        <div className="destinations">
          <Links p={p} />
        </div>
      </div>
    </section>
  ));
}
