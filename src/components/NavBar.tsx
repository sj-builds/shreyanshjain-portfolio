import { List, X, Volume2, VolumeX, SlidersHorizontal, Orbit as LogoOrbit } from "lucide-react";
import { useEffect, useRef } from "react";
import { Logo } from "./Identity";
import projects from "@/data/projects.json";
import profile from "@/data/profile.json";
import { Links } from "./Projects";
import { stops } from "@/lib/flight";
type Nav = {
  sound: boolean;
  toggleSound: () => void;
  settings: () => void;
  ask: () => void;
  quick: () => void;
};
export function NavBar({ sound, toggleSound, settings, ask, quick }: Nav) {
  return (
    <header className="skybar">
      <Logo />
      <button className="quick" aria-label="Quick view" onClick={quick}>
        <List size={19} />
        <span>Quick view</span>
      </button>
      <div className="sky-actions">
        <button className="ask" onClick={ask} aria-label="Ask Orbit">
          <LogoOrbit size={19} />
          <span>Ask Orbit</span>
        </button>
        <button
          className="sound-toggle"
          onClick={toggleSound}
          aria-label={sound ? "Mute sound" : "Enable sound"}
          aria-pressed={sound}
        >
          {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>
        <button onClick={settings} aria-label="Settings">
          <SlidersHorizontal size={18} />
        </button>
        <a href="#contact">
          Contact <span>↗</span>
        </a>
      </div>
    </header>
  );
}
export function Quick({ workOnly, close }: { workOnly: boolean; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={"panel outline" + (workOnly ? " work-list" : "")}
      ref={ref}
      aria-labelledby="quick-label"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel-inner">
        <button
          className="dismiss"
          aria-label={workOnly ? "Close selected work" : "Close quick view"}
          onClick={close}
        >
          <X />
        </button>
        <h2 id="quick-label">{workOnly ? "Selected work" : "Quick view"}</h2>
        {!workOnly && (
          <div className="links">
            <a href={profile.resume.url} target="_blank" rel="noreferrer">
              Résumé ↗
            </a>
            <a href="#contact">Contact</a>
          </div>
        )}
        {stops.map((s) => {
          const p = projects.find((p) => s.id === p.id);
          if (workOnly && !p) return null;
          return (
            <div className="stop-link" key={s.id}>
              <a href={"#" + s.id}>
                <small>{String(workOnly ? s.order - 1 : s.order).padStart(2, "0")}</small> {s.title}
              </a>
              {p && (
                <div className="links destinations">
                  <Links p={p} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </dialog>
  );
}
