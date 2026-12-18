import { dismissDialog } from "@/lib/dialog";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import {
  Github,
  Box,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Sparkles,
  Gamepad2,
  PackageOpen,
} from "lucide-react";
import projects from "@/data/projects.json";

import lab from "@/data/lab.json";
import profile from "@/data/profile.json";
import { AirChart, Example } from "./Examples";
import { playCue } from "@/lib/effects";
import { Viewer } from "./Viewer";
type Work = (typeof projects)[number];
export type ProjectDialogHandle = { open: (work: Work, bubble?: HTMLElement) => void };
type ProjectProps = { motion: boolean; viewer: RefObject<ProjectDialogHandle | null> };

const ordered = ["air", "vault", "city", "eco"].map((key) => projects.find((p) => p.art === key)!);
const limitations: Record<string, string> = {
  air: "The means cover available observations in 2024. Gaps in station coverage can affect a comparison.",
  vault:
    "This learning project uses local storage and has no master password. The example uses fictional data.",
  city: "A suggested match can combine unrelated reports. A person makes the final decision.",
  eco: "The readings are simulated. The model can flag a building for review, but it cannot confirm savings.",
};
const fromHash = () => ordered.find((p) => location.hash === "#case/" + p.art);
function Links({ work }: { work: Work }) {
  return (
    <>
      <a target="_blank" rel="noreferrer" href={"https://github.com/sj-builds/" + work.repo}>
        <Github size={17} /> View code
      </a>
      {work.demo && (
        <a target="_blank" rel="noreferrer" href={work.demo}>
          <ArrowUpRight size={17} />
          {work.art === "air" ? "Open dashboard" : "Live demo"}
        </a>
      )}
    </>
  );
}
function ProjectDialog({ viewer, motion }: ProjectProps) {
  const [work, select] = useState<Work>();
  const [inspect, inspect3D] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const origin = useRef<{ el: HTMLElement | null; y: number; space?: HTMLElement } | null>(null);
  const leaving = useRef(false);

  useImperativeHandle(
    viewer,
    () => ({
      open(project, bubble) {
        if (!project || modal.current?.open) return;
        const space =
          motion && bubble?.matches(".satellite")
            ? (bubble.closest<HTMLElement>(".space") ?? undefined)
            : undefined;
        const focused = document.activeElement as HTMLElement | null;
        const el =
          bubble ??
          (focused?.closest("dialog") ? document.querySelector<HTMLElement>(".ask") : focused);
        origin.current = { el, y: scrollY, space };
        history.pushState({ caseEntry: true, y: scrollY }, "", "#case/" + project.art);
        if (space) {
          space.dataset.flying = project.art;
          playCue("visor-in");
        } else playCue("target");
        select(project);
      },
    }),
    [motion],
  );

  useEffect(() => {
    function sync() {
      const current = fromHash();
      if (current) {
        if (!history.state?.caseEntry || !origin.current)
          origin.current = { el: null, y: history.state?.y ?? scrollY };
        select(current);
      } else {
        select(undefined);
        inspect3D(false);
      }
    }
    sync();
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  const open = !!work;
  useLayoutEffect(() => {
    const dialog = modal.current;
    if (!dialog || !open) return;
    const source = origin.current;
    if (source) origin.current = { ...source, space: undefined };
    leaving.current = false;
    dialog.showModal();
    const space = source?.space;
    if (space) space.dispatchEvent(new CustomEvent("launch", { detail: dialog }));
    return () => {
      if (space) {
        delete space.dataset.flying;
        space.dispatchEvent(new Event("land"));
      }
      dialog.close();
      if (source) {
        if (source.el?.isConnected) source.el.focus({ preventScroll: true });
        else document.querySelector<HTMLElement>("#projects-title")?.focus({ preventScroll: true });
        window.scrollTo({ top: source.y, behavior: "instant" });
      }
    };
  }, [open]);
  useLayoutEffect(() => {
    modal.current?.scrollTo(0, 0);
  }, [work]);
  if (!work) return null;
  const index = ordered.indexOf(work);
  function close() {
    inspect3D(false);
    if (history.state?.caseEntry) history.back();
    else {
      history.replaceState(null, "", "#projects");
      select(undefined);
      requestAnimationFrame(() =>
        document.getElementById("projects")?.scrollIntoView({ behavior: "instant" }),
      );
    }
  }
  function dismiss() {
    if (leaving.current) return;
    leaving.current = true;
    const space = document.querySelector<HTMLElement>(".space[data-flying]");
    const dialog = modal.current;
    if (space && motion && dialog?.hasAttribute("data-flight")) {
      playCue("visor-out");
      space.dispatchEvent(new CustomEvent("return", { detail: close }));
    } else dismissDialog(dialog, close);
  }
  function move(step: number) {
    if (leaving.current) return;
    const next = ordered[(index + step + ordered.length) % ordered.length];
    history.replaceState(history.state, "", "#case/" + next.art);
    const space = document.querySelector<HTMLElement>(".space[data-flying]");
    if (space) space.dataset.flying = next.art;
    select(next);
    playCue("next");
  }
  return (
    <dialog
      className="detail"
      ref={modal}
      aria-labelledby="project-title"
      style={{ "--light": work.accent } as CSSProperties}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === modal.current) dismiss();
      }}
    >
      <div className="view-header">
        <div className="model-nav">
          <button onClick={() => move(-1)} aria-label="Previous project">
            <ChevronLeft />
          </button>
          <span>0{index + 1} / 04</span>
          <button onClick={() => move(1)} aria-label="Next project">
            <ChevronRight />
          </button>
        </div>
        <button className="dismiss" autoFocus onClick={dismiss} aria-label="Close project">
          <X size={21} />
        </button>
      </div>
      <article>
        <div className="evidence">
          <div className="choice modes">
            <button aria-pressed={!inspect} onClick={() => inspect3D(false)}>
              Working example
            </button>
            <button aria-pressed={inspect} onClick={() => inspect3D(true)}>
              <Box size={16} /> Inspect in 3D
            </button>
          </div>
          <div className="artifact" key={work.art + (inspect ? "-model" : "")}>
            {inspect ? <Viewer work={work} motion={motion} /> : <Example art={work.art} />}
          </div>
        </div>
        <div className="story" key={work.art} aria-live="polite">
          <div className="eyebrow">{work.role}</div>
          <h3 id="project-title">{work.title}</h3>
          <p>{work.detail}</p>
          <p>{work.implementation}</p>
          <p className="limit">{limitations[work.art]}</p>
          <div className="case-links">
            <Links work={work} />
          </div>
        </div>
      </article>
    </dialog>
  );
}
function CaseLinks({ work, viewer }: { work: Work; viewer: ProjectProps["viewer"] }) {
  return (
    <div className="case-links">
      <button
        aria-label={"Case study for " + work.title}
        aria-haspopup="dialog"
        onClick={(e) => viewer.current?.open(work, e.currentTarget)}
      >
        Case study <ArrowUpRight size={16} />
      </button>
      <Links work={work} />
    </div>
  );
}
export function Projects({ motion, viewer }: ProjectProps) {
  const [air, ...others] = ordered;
  return (
    <section className="block-section wrap" aria-labelledby="projects-title" id="projects">
      {motion && (
        <svg className="horizon" aria-hidden="true">
          <path fill="none" stroke="#8ad5ff" strokeWidth="2" />
          <circle r="5" fill="#72fae5" />
        </svg>
      )}
      <div className="section-title reveal">
        <h2 id="projects-title" tabIndex={-1}>
          Selected projects<span>.</span>
        </h2>
        <a
          className="github-link"
          href="https://github.com/sj-builds?tab=repositories"
          target="_blank"
          rel="noreferrer"
        >
          <Github size={19} />
          All repositories
        </a>
      </div>
      <article id="air" className="feature">
        <div className="question">
          <h3>
            <img src="/work/air.webp" width="62" height="40" alt="" /> NCRAirLens
          </h3>
          <h4>How did Delhi’s air change through 2024?</h4>
          <p>
            In 2024, Delhi’s monthly mean PM2.5 rose from <strong>27.7&nbsp;µg/m³</strong> in August
            to <strong>247.9</strong> in November.
          </p>
          <p className="method">
            Each month averages the available historical station observations.
          </p>
          <span className="sr-only">{air.summary}</span>
          <CaseLinks work={air} viewer={viewer} />
        </div>
        <AirChart feature />
      </article>
      <div className="case-grid">
        {others.map((work) => (
          <article key={work.art} id={work.art} style={{ "--light": work.accent } as CSSProperties}>
            <div className="object">
              <img
                width="900"
                height="545"
                loading="lazy"
                alt=""
                src={"/work/" + work.art + ".webp"}
              />
            </div>
            <h3>{work.title}</h3>
            <p>{work.summary}</p>
            <div className="tech">
              {work.tech.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
            <CaseLinks work={work} viewer={viewer} />
          </article>
        ))}
      </div>

      <div className="lab reveal">
        <div className="section-title">
          <h3>
            More from the lab<span>.</span>
          </h3>
          <a className="github-link" href={profile.resume.url} target="_blank" rel="noreferrer">
            View résumé <ArrowUpRight size={17} />
          </a>
        </div>
        {lab.map(({ title, role, detail, tech }, i) => {
          const Icon = [Sparkles, Gamepad2, PackageOpen][i];
          return (
            <details key={title} name="lab" id={"lab-" + i}>
              <summary>
                <Icon />
                <b>{title}</b>
                <span>{role}</span>
                <i />
              </summary>
              <div>
                <p>{detail}</p>
                <div className="tech">
                  {tech.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              </div>
            </details>
          );
        })}
      </div>
      <ProjectDialog viewer={viewer} motion={motion} />
    </section>
  );
}
