import { useEffect, useRef } from "react";
import { Hand } from "lucide-react";
import { camera, type State } from "@/lib/camera";
import type { SetDemo } from "@/lib/flight";
import projects from "@/data/projects.json";
import { buildings } from "@/data/campus";

export function Orbit({
  state,
  change,
  set,
}: {
  state: State;
  change: (i: number) => void;
  set: SetDemo;
}) {
  const el = useRef<HTMLDivElement>(null),
    current = useRef(state),
    ref = useRef<ReturnType<typeof camera> | null>(null);
  useEffect(() => {
    current.current = state;
    ref.current?.refresh();
  }, [state]);
  useEffect(() => {
    const instance = camera(el.current!, () => current.current, change);
    ref.current = instance;
    return () => {
      instance.close();
      ref.current = null;
    };
  }, [change]);
  const wave = () => window.dispatchEvent(new Event("sj-wave"));
  return (
    <div ref={el} className="world">
      <div className="tour-sky" />
      <div className="deck" aria-hidden="true">
        <div />
        <i />
      </div>
      <div className="suit-poster" aria-hidden="true">
        <img src="/orbit/pilot.webp" width="1248" height="1248" alt="" />
      </div>
      <canvas className="camera" aria-hidden="true" />
      <div hidden className="mirrors">
        {projects.map((p) => (
          <img key={p.id} src={"/work/" + p.id + (p.id === "resumeiq" ? ".svg" : ".webp")} alt="" />
        ))}
      </div>
      <svg className="sample-beam" aria-hidden="true">
        <path fill="none" strokeWidth="1.3" strokeDasharray="2 5" />
      </svg>
      <svg className="sample-beam" aria-hidden="true">
        <path className="horizon-guide" strokeWidth="2" fill="none" />
      </svg>
      <i hidden className="spark" />
      <button className="greet" onFocus={wave} onMouseEnter={wave} onClick={wave}>
        <Hand size={16} /> Say hello
      </button>
      {buildings.map(([name], i) => (
        <button
          hidden
          className="model-target"
          key={name}
          aria-label={"Highlight " + name}
          aria-pressed={state.d.building === i}
          onClick={() =>
            set({ building: i, other: i === state.d.other ? state.d.building : state.d.other })
          }
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
}
