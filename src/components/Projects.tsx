import { playCue } from "@/lib/effects";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import {
  Github,
  LockKeyhole,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Gamepad2,
  PackageOpen,
} from "lucide-react";
import { artwork } from "@/lib/artwork";
import projects from "@/data/projects.json";

import lab from "@/data/lab.json";
import profile from "@/data/profile.json";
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

type Work = Project;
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
  if (space) playCue("visor-out");
  if (!dialog?.open || !space?.dataset.flying || !space.getAnimations) {
    return close();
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
  if (!camera) return close();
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
        if (motion && space) setLaunch({ space, art: project.id });
        playCue(space && motion ? "visor-in" : "select");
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
    return () => {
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
      space={launch?.space}
      choose={(next) => {
        // Keep the reflection in sync without restarting the camera.
        if (launch?.space.dataset.flying) launch.space.dataset.flying = next.id;
        playCue("next");
        select(next);
      }}
      close={() => {
        setLaunch(undefined);
        select(null);
      }}
    />
  );
}
function Art({ work, gallery = false }: { work: Work; gallery?: boolean }) {
  return (
    <div className="art" style={{ "--light": work.accent } as CSSProperties}>
      <img
        alt=""
        src={artwork(work)}
        srcSet={
          work.id === "resumeiq"
            ? undefined
            : artwork(work) + " 900w, /work/" + work.id + "-hd.webp 1800w"
        }
        sizes="(max-width: 800px) 92vw, min(48vw, 660px)"
        decoding="async"
        loading={gallery ? "lazy" : "eager"}
        fetchPriority={gallery ? "low" : "auto"}
        width="900"
        height="545"
      />
      {gallery && <span className="art-glint" aria-hidden="true" />}
    </div>
  );
}
function Detail({
  work,
  close,
  choose,
  space,
}: {
  work: Work;
  space?: HTMLElement;
  close: () => void;
  choose: (work: Work) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>(".dismiss")?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);
  useEffect(() => {
    modal.current?.scrollTo(0, 0);
  }, [work.id]);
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
          <button className="dismiss" onClick={dismiss} aria-label="Close project">
            <X size={21} />
          </button>
        </div>
        <Art work={work} />
        <div className="story" key={"story" + work.id} aria-live="polite">
          <div className="eyebrow">{work.role}</div>
          <h3 id="project-title">{work.title}</h3>
          <p>{work.summary}</p>
          <div className="destinations">
            <Links p={work} />
          </div>
        </div>
      </article>
    </dialog>
  );
}
export function Projects({ motion, viewer }: ProjectProps) {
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
            id={work.id}

            key={work.id}
            style={{ "--light": work.accent } as CSSProperties}
          >
            <span className="glow" aria-hidden="true">
              <i />
            </span>
            <Art work={work} gallery />
            <div className="work-heading">
              <h3>
                <button aria-haspopup="dialog" onClick={() => viewer.current?.open(work)}>
                  {work.title}
                  <span className="more">
                    <ArrowUpRight size={20} />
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
            <div className="destinations">
              <Links p={work} />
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
        {lab.map(({ title, role, detail, tech, repo, id }, i) => {
          const Icon = [Gamepad2, PackageOpen][i];
          return (
            <details key={title} name="lab" id={id}>
              <summary>
                <Icon />
                <b>{title}</b>
                <span>{role}</span>
                <i />
              </summary>
              <div>
                <p>{detail}</p>
                {repo && (
                  <a
                    className="github-link"
                    href={"https://github.com/sj-builds/" + repo}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Github size={16} /> GitHub
                  </a>
                )}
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
