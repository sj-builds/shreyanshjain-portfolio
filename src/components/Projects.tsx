import { useEffect, useRef } from "react";
import { ArrowUpRight, Box, X } from "lucide-react";
import projects from "@/data/projects.json";
import { Example, type ExampleProps } from "./Examples";
import { Viewer } from "./Viewer";
export type Project = (typeof projects)[number];
export function Links({ p }: { p: Project }) {
  return (
    <>
      {p.repo && (
        <a href={"https://github.com/sj-builds/" + p.repo} target="_blank" rel="noreferrer">
          View code <ArrowUpRight size={14} />
        </a>
      )}
      {p.demo && (
        <a target="_blank" rel="noreferrer" href={p.demo}>
          Live demo <ArrowUpRight size={14} />
        </a>
      )}
    </>
  );
}
export function Projects({ d, set }: ExampleProps) {
  return projects.map((p) => (
    <section key={p.id} className="stop" id={p.id} aria-labelledby={p.id + "-title"}>
      <div className="copy">
        <div className="kicker">
          {p.role} / {p.status}
        </div>
        <h2 id={p.id + "-title"} tabIndex={-1}>
          {p.title}
        </h2>
        <h3>
          {
            {
              resumeiq: "What happens after you upload a résumé?",
              city: "One broken pump or two?",
              air: "How did Delhi’s air change through 2024?",
              eco: "Where does the campus use electricity?",
            }[p.id]
          }
        </h3>
        <Example id={p.id} d={d} set={set} />
        <div className="links">
          <a href={"#case/" + p.id}>
            <Box size={17} /> How it works
          </a>
          {<Links p={p} />}
        </div>
        <details className="summary-note">
          <summary>My contribution</summary>
          <p>
            {p.summary} {p.implementation}
          </p>
        </details>
      </div>
    </section>
  ));
}
export function Case({
  project,
  motion,
  close,
}: {
  project: Project;
  motion: boolean;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function shift(step: number) {
    const i = projects.findIndex((p) => p.id === project.id);
    location.replace("#case/" + projects[(i + step + projects.length) % projects.length].id);
  }
  return (
    <dialog
      className="detail case"
      ref={ref}
      aria-labelledby="project-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <button className="dismiss" aria-label="Close case" onClick={close}>
        <X />
      </button>
      <article>
        <Viewer work={project} motion={motion} />
        <div className="case-copy">
          <small>{project.status}</small>
          <h2 id="project-title">{project.title}</h2>
          <p>{project.detail}</p>
          <p>{project.implementation}</p>
          <small>{project.tech.join(" · ")}</small>
          <div className="links">
            <button onClick={close}>Try the example</button>
            <Links p={project} />
          </div>
          <div className="row">
            <button onClick={() => shift(-1)}>← Previous</button>
            <button onClick={() => shift(1)}>Next →</button>
          </div>
        </div>
      </article>
    </dialog>
  );
}
