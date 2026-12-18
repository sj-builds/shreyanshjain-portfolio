import { dismissDialog } from "@/lib/dialog";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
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
export type ProjectDialogHandle = { open: (work: Work, bubble?: HTMLButtonElement) => void };
type ProjectProps = { motion: boolean; viewer: RefObject<ProjectDialogHandle | null> };

function positionVisor(space: HTMLElement) {
  const image = space.querySelector(".visor-image");
  const visor = image?.getBoundingClientRect();
  if (!image || !visor?.width || !visor.height) return false;
  // The reflection enlarges during flight. Measure the helmet at its resting size
  // even if the viewport has been resized while the project was open.
  const scale = parseFloat(getComputedStyle(image).scale) || 1;
  const scene = space.getBoundingClientRect();
  const x = visor.left + visor.width / 2;
  const y = visor.top + visor.height / 2;
  const zoom = Math.min(
    12,
    Math.max(5, (innerWidth * scale) / visor.width, (innerHeight * scale) / visor.height),
  );
  space.style.setProperty("--visor-origin", `${x - scene.left}px ${y - scene.top}px`);
  space.style.setProperty("--visor-center", `${innerWidth / 2 - x}px ${innerHeight / 2 - y}px`);
  space.style.setProperty("--visor-zoom", String(zoom));
  return true;
}

function dismissProject(
  dialog: HTMLDialogElement | null,
  space: HTMLElement | undefined,
  close: () => void,
) {
  if (dialog?.dataset.returning) return;
  if (!dialog?.open || !space?.dataset.flying || !space.getAnimations) {
    return dismissDialog(dialog, close);
  }
  // Reverse the original timelines, including the backdrop. An early Escape
  // turns around at the current frame instead of jumping to a full-size dialog.
  const flight = [
    ...space.getAnimations(),
    ...Array.from(space.querySelectorAll(".satellite, .visor-image")).flatMap((node) =>
      node.getAnimations(),
    ),
    ...(space.nextElementSibling?.getAnimations() ?? []),
    ...dialog.getAnimations({ subtree: true }),
  ].filter(
    (a): a is CSSAnimation => "animationName" in a && String(a.animationName).startsWith("visor-"),
  );
  const camera = flight.find((a) => a.animationName === "visor-flight");
  if (!camera) return dismissDialog(dialog, close);
  if (!Number(camera.currentTime)) return close();
  if (camera.playState === "finished") positionVisor(space);
  dialog.dataset.returning = "true";
  for (const animation of flight) animation.reverse();
  // Keep focus and scroll locked through the return, including cancellation.
  void Promise.allSettled(flight.map((animation) => animation.finished)).then(() => {
    if (dialog.open) close();
  });
}

// Isolate selection changes so opening the dialog doesn't re-render the astronaut,
// project grid and every other section on the page.
function ProjectDialog({ viewer, motion }: ProjectProps) {
  const [work, select] = useState<Work | null>(null);
  const [launch, setLaunch] = useState<{ space: HTMLElement; art: string }>();
  useImperativeHandle(
    viewer,
    () => ({
      open(project, bubble) {
        const space = bubble?.closest<HTMLElement>(".space");
        if (motion && space) setLaunch({ space, art: project.art });
        select(project);
      },
    }),
    [motion],
  );
  useLayoutEffect(() => {
    if (!launch) return;
    const { space } = launch;
    if (!positionVisor(space)) return;
    space.dataset.flying = launch.art;
    const frame = requestAnimationFrame(() => space.dispatchEvent(new Event("launch")));
    return () => {
      cancelAnimationFrame(frame);
      delete space.dataset.flying;
      space.style.removeProperty("--visor-origin");
      space.style.removeProperty("--visor-center");
      space.style.removeProperty("--visor-zoom");
    };
  }, [launch]);
  if (!work) return null;
  return (
    <Detail
      work={work}
      motion={motion}
      space={launch?.space}
      choose={(next) => {
        // Keep the reflection in sync without restarting the camera.
        if (launch?.space.dataset.flying) launch.space.dataset.flying = next.art;
        select(next);
      }}
      close={() => {
        setLaunch(undefined);
        select(null);
      }}
    />
  );
}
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
      <img
        alt=""
        src={"/work/" + work.art + ".webp"}
        loading="lazy"
        decoding="async"
        width="900"
        height="545"
      />
    </div>
  );
}
function Detail({
  work,
  close,
  choose,
  motion,
  space,
}: {
  work: Work;
  space?: HTMLElement;
  close: () => void;
  choose: (work: Work) => void;
  motion: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    modal.current?.scrollTo(0, 0);
  }, [work.art]);
  const dismiss = () => dismissProject(modal.current, space, close);
  return (
    <dialog
      style={{ "--light": work.accent } as CSSProperties}
      className={space ? "detail from-bubble" : "detail"}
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
        <Viewer work={work} motion={motion} />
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
    current.current?.image.style.removeProperty("--tiltY");
    current.current?.image.style.removeProperty("--tiltX");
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
export function Projects({ motion, viewer }: ProjectProps) {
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
            id={work.art}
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
                <button aria-haspopup="dialog" onClick={() => viewer.current?.open(work)}>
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
      <ProjectDialog viewer={viewer} motion={motion} />
    </section>
  );
}
