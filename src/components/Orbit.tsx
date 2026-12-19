import { useEffect, useRef } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { AmbientSky } from "./AmbientSky";
import projects from "@/data/projects.json";
import { artwork, earthImage } from "@/lib/artwork";

type Launch = (index: number, bubble: HTMLButtonElement) => void;

function Bubble({ index, launch }: { index: number; launch: Launch }) {
  const work = projects[index];
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    right: number;
    bottom: number;
  } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    const button = ref.current!;
    const reset = () => {
      button.style.removeProperty("--dx");
      button.style.removeProperty("--dy");
      button.classList.remove("held");
      drag.current = null;
    };
    window.addEventListener("resize", reset);
    return () => window.removeEventListener("resize", reset);
  }, []);

  function start(e: PointerEvent<HTMLButtonElement>) {
    moved.current = false;
    if (!e.isPrimary || e.button !== 0 || e.pointerType === "touch") return;
    const button = e.currentTarget;
    const rect = button.getBoundingClientRect();
    const area = button.parentElement!.getBoundingClientRect();
    const dx = parseFloat(button.style.getPropertyValue("--dx")) || 0;
    const dy = parseFloat(button.style.getPropertyValue("--dy")) || 0;
    drag.current = {
      x: e.clientX - dx,
      y: e.clientY - dy,
      left: Math.max(4, area.left - rect.width / 2) - rect.left + dx,
      right: Math.min(innerWidth - 4, area.right + rect.width / 2) - rect.right + dx,
      top: area.top - rect.top + dy,
      bottom: area.bottom - rect.bottom + dy,
    };
    button.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    const button = e.currentTarget;
    if (!d || !button.hasPointerCapture(e.pointerId)) return;
    const x = e.clientX - d.x,
      y = e.clientY - d.y;
    if (
      !moved.current &&
      Math.hypot(
        x - (parseFloat(button.style.getPropertyValue("--dx")) || 0),
        y - (parseFloat(button.style.getPropertyValue("--dy")) || 0),
      ) < 5
    )
      return;
    moved.current = true;
    button.classList.add("held");
    button.style.setProperty("--dx", Math.max(d.left, Math.min(x, d.right)) + "px");
    button.style.setProperty("--dy", Math.max(d.top, Math.min(y, d.bottom)) + "px");
  }

  return (
    <button
      ref={ref}
      type="button"
      className={"satellite s" + index}
      data-work={work.id}
      aria-haspopup="dialog"
      aria-label={"Explore " + work.title}
      style={{ "--light": work.accent } as CSSProperties}
      onPointerDown={start}
      onPointerMove={move}
      onLostPointerCapture={(e) => {
        drag.current = null;
        e.currentTarget.classList.remove("held");
      }}
      onClick={(e) => {
        if (!moved.current || !e.detail) launch(index, e.currentTarget);
      }}
    >
      <span>
        <img
          decoding="async"
          src={artwork(work)}
          width="900"
          height="545"
          alt=""
          draggable={false}
        />
      </span>
      <b>{work.title}</b>
    </button>
  );
}

export function Orbit({ launch }: { launch: Launch }) {
  return (
    <div className="space">
      <i className="zenith" aria-hidden="true" />
      <picture className="planet">
        <img {...earthImage} decoding="async" fetchPriority="high" />
      </picture>
      <AmbientSky />
      <div className="rig">
        <div className="orbit-plane">
          <div className="orbit-lines" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="pilot-drift">
            <div className="float">
              <div className="visor-image" aria-hidden="true" />
              <img
                className="poster"
                alt="Astronaut floating above Earth"
                decoding="async"
                fetchPriority="high"
                width={1536}
                height={1536}
                srcSet="/orbit/pilot.webp 1536w, /orbit/pilot-hd.webp 3072w"
                sizes="(max-width: 550px) 210vw, (max-width: 800px) 145vw, min(125vw, 2100px)"
                src="/orbit/pilot.webp"
              />
            </div>
          </div>
          <div className="bubble-field">
            {projects.map((work, index) => (
              <Bubble key={work.id} index={index} launch={launch} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
