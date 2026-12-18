import { camera } from "@/lib/camera";
import { frameSize } from "@/lib/pose";
import { useEffect, useRef, useState } from "react";
import { Hand } from "lucide-react";
import projects from "@/data/projects.json";
import type { CSSProperties } from "react";
import layers from "@/data/rig.json";

export function Orbit({
  motion,
  launch,
}: {
  motion: boolean;
  launch: (index: number, bubble: HTMLButtonElement) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    if (motion && !broken) return camera(stage.current!);
    return undefined;
  }, [motion, broken]);
  return (
    <div className="space" ref={stage}>
      <i className="zenith" aria-hidden="true" />
      <picture className="planet">
        <source media="(max-width: 800px)" srcSet="/orbit/earth-small.webp" />
        <img src="/orbit/earth.webp" fetchPriority="high" alt="" />
      </picture>
      {motion && !broken && (
        <>
          <canvas className="camera" aria-hidden="true" />
        </>
      )}
      <div className="rig">
        <div className="orbit-plane">
          <div className="orbit-lines" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="rings" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="float">
            <img
              className="poster"
              alt=""
              fetchPriority="high"
              width={1248}
              height={1248}
              src="/orbit/pilot.webp"
            />
            <div className="visor-image" aria-hidden="true" />
            {motion && !broken ? (
              <>
                <div className="pilot" aria-hidden="true">
                  {layers.map(({ name, left, top, width, height, px, py }) => (
                    <picture
                      className="bone"
                      key={name}
                      style={{
                        left: (left * 100) / frameSize + "%",
                        top: (top * 100) / frameSize + "%",
                        width: (width * 100) / frameSize + "%",
                        height: (height * 100) / frameSize + "%",
                        transformOrigin:
                          ((px - left) * 100) / width + "% " + ((py - top) * 100) / height + "%",
                      }}
                    >
                      <img
                        alt=""
                        width={width}
                        height={height}
                        data-bone={name}
                        onError={() => {
                          if (!stage.current?.classList.contains("mesh")) setBroken(true);
                        }}
                      />
                    </picture>
                  ))}
                </div>
                <button type="button" aria-label="Wave to the astronaut" className="greet">
                  <i aria-hidden="true" />
                  <span aria-hidden="true">
                    <Hand size={15} />
                    Say hi
                  </span>
                </button>
              </>
            ) : null}
          </div>
          <svg className="trajectory" viewBox="0 0 600 600" fill="none" aria-hidden="true">
            <defs>
              <linearGradient
                id="trail"
                gradientUnits="userSpaceOnUse"
                x1="42"
                y1="460"
                x2="552"
                y2="212"
              >
                <stop stopColor="currentColor" stopOpacity="0" />
                <stop offset=".36" stopColor="currentColor" stopOpacity=".585" />
                <stop offset=".75" stopColor="white" stopOpacity=".846" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              id="arc"
              d="M26 417 C 21 616 508 418 590 146"
              stroke="url(#trail)"
              strokeWidth=".9"
            />
            <use href="#arc" stroke="url(#trail)" strokeWidth="3.2" opacity=".24" />
            <use
              href="#arc"
              transform="translate(0 11)"
              stroke="url(#trail)"
              strokeDasharray="1 6"
              opacity=".68"
            />
          </svg>
          <i className="tracer" aria-hidden="true" />
          <span className="select-hint">Select a project</span>
          {projects.map((work, index) => (
            <button
              key={work.art}
              type="button"
              className={"satellite s" + index}
              data-work={work.art}
              aria-haspopup="dialog"
              aria-label={"Explore " + work.title + " case study"}
              aria-description={
                motion ? "Drag to move or activate to open the project." : undefined
              }
              style={{ "--light": work.accent } as CSSProperties}
              onClick={(event) => launch(index, event.currentTarget)}
            >
              <span>
                <img
                  src={"/work/" + work.art + ".webp"}
                  decoding="async"
                  width="900"
                  height="545"
                  alt=""
                  draggable="false"
                />
              </span>
              <b>
                {work.title}
                {motion && <small>Drag or click</small>}
              </b>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
