import { dismissDialog } from "@/lib/dialog";
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import {
  Github,
  Globe,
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
import { Viewer } from "./Viewer";
type Work = (typeof projects)[number];
function Art({ work }: { work: Work }) {
  return (
    <div className="art" style={{ "--light": work.accent } as CSSProperties}>
      <div className="axis" aria-hidden="true">
        <b />
      </div>
      <span className="model-badge">
        <Box size={15} />
        Explore in 3D
      </span>
      <img alt="" src={"/work/" + work.art + ".webp"} loading="lazy" width="900" height="545" />
    </div>
  );
}
function Detail({
  work,
  close,
  choose,
  motion,
}: {
  work: Work;
  close: () => void;
  choose: (work: Work) => void;
  motion: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    modal.current?.scrollTo(0, 0);
  }, [work.art]);
  const dismiss = () => dismissDialog(modal.current, close);
  return (
    <dialog
      style={{ "--light": work.accent } as CSSProperties}
      className="detail"
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      aria-labelledby="project-title"
      onClick={(event) => {
        if (event.target === modal.current) dismiss();
      }}
    >
      <article>
        <div className="view-header">
          <div className="model-nav">
            <button
              onClick={() =>
                choose(projects[(projects.indexOf(work) + projects.length - 1) % projects.length])
              }
              aria-label="Previous project"
            >
              <ChevronLeft />
            </button>
            <span>
              0{projects.indexOf(work) + 1} / 0{projects.length}
            </span>
            <button
              onClick={() => choose(projects[(projects.indexOf(work) + 1) % projects.length])}
              aria-label="Next project"
            >
              <ChevronRight />
            </button>
          </div>
          <button className="dismiss" autoFocus onClick={dismiss} aria-label="Close project">
            <X size={21} />
          </button>
        </div>
        <Viewer work={work} motion={motion} key={work.art} />
        <div className="story" key={"story" + work.art} aria-live="polite">
          <div className="eyebrow">{work.role}</div>
          <h3 id="project-title">{work.title}</h3>
          <p>{work.detail}</p>
          <p>{work.implementation}</p>
          <div className="actions">
            <a
              className="btn primary"
              target="_blank"
              rel="noreferrer"
              href={"https://github.com/sj-builds/" + work.repo}
            >
              <Github size={18} />
              View code
            </a>
            {work.demo && (
              <a className="btn glass-btn" target="_blank" rel="noreferrer" href={work.demo}>
                <Globe size={17} />
                Live demo
              </a>
            )}
          </div>
        </div>
      </article>
    </dialog>
  );
}
// Sample the card once on entry. Only move the glow and the artwork,
// with one style update per frame even for high-frequency mouse input.
function useTilt() {
  const frame = useRef(0);
  const current = useRef<{
    node: HTMLElement;
    image: HTMLImageElement;
    glow: HTMLElement;
    rect: DOMRect;
    top: number;
    x: number;
    y: number;
  } | null>(null);
  function clear() {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    current.current = null;
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  function move(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || document.documentElement.dataset.motion !== "on") return;
    const node = event.currentTarget;
    if (node !== current.current?.node) {
      clear();
      const rect = node.getBoundingClientRect();
      current.current = {
        node,
        image: node.querySelector("img")!,
        glow: node.querySelector<HTMLElement>(".glow i")!,
        rect,
        top: rect.top + scrollY,
        x: 0,
        y: 0,
      };
    }
    const point = current.current;
    point.x = event.clientX - point.rect.left;
    point.y = event.clientY + scrollY - point.top;
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        const { image, glow, rect, x, y } = point;
        glow.style.transform = "translate3d(" + x + "px," + y + "px,0)";
        image.style.setProperty("--tiltY", (x / rect.width - 0.5) * 15 + "deg");
        image.style.setProperty("--tiltX", (0.5 - y / rect.height) * 12 + "deg");
      });
  }
  return { onPointerMove: move, onPointerLeave: clear, onPointerCancel: clear };
}
export function Projects({
  selected,
  setSelected,
  motion,
}: {
  selected: Work | null;
  setSelected: (work: Work | null) => void;
  motion: boolean;
}) {
  const tilt = useTilt();
  return (
    <section className="block-section wrap" aria-labelledby="projects-title" id="projects">
      <div className="section-title reveal">
        <h2 id="projects-title">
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
      <div className="works">
        {projects.map((work) => (
          <article
            className="work reveal"
            {...tilt}
            key={work.art}
            style={{ "--light": work.accent } as CSSProperties}
          >
            <span className="glow" aria-hidden="true">
              <i />
            </span>
            <Art work={work} />
            <div className="work-heading">
              <h3>
                <button aria-haspopup="dialog" onClick={() => setSelected(work)}>
                  {work.title}
                  <span className="more">
                    <Box size={20} />
                  </span>
                </button>
              </h3>
            </div>
            <p>{work.summary}</p>
            <div className="tech">
              {work.tech.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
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
      {selected && (
        <Detail
          motion={motion}
          work={selected}
          choose={setSelected}
          close={() => setSelected(null)}
        />
      )}
    </section>
  );
}
