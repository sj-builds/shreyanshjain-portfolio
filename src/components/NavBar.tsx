import {
  List,
  ArrowLeft,
  ArrowRight,
  X,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Orbit as LogoOrbit,
  Play,
  Pause,
  RotateCcw,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Logo } from "./Identity";
import projects from "@/data/projects.json";
import profile from "@/data/profile.json";
import { Links } from "./Projects";
import { stops, captions } from "@/lib/flight";
export type Playback = "off" | "paused" | "play";
type Nav = {
  sound: boolean;
  toggleSound: () => void;
  settings: () => void;
  ask: () => void;
  quick: () => void;
  go: (id: string, instant?: boolean) => void;
  i: number;
  playback: Playback;
  play: (v: Playback) => void;
  narrate: boolean;
  narration: () => void;
};
export function NavBar({
  sound,
  toggleSound,
  settings,
  ask,
  quick,
  go,
  i,
  playback,
  play,
  narrate,
  narration,
}: Nav) {
  const now = stops[i],
    next = stops[i + 1],
    run = playback === "play";
  return (
    <>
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
      <nav className="tourbar" aria-label="Chapter navigation">
        <button disabled={!i} aria-label="Previous chapter" onClick={() => go(stops[i - 1].id)}>
          <ArrowLeft size={19} />
        </button>
        <button onClick={quick} className="here" aria-label="Chapter index">
          <b>{String(i + 1).padStart(2, "0")} / 10</b>
          <span>{now.id === "experience" ? "Experience" : now.title}</span>
        </button>
        <div className="ticks">
          {stops.map((s, n) => (
            <button
              key={s.id}
              title={s.title}
              aria-current={n === i ? "step" : undefined}
              aria-label={"Go to " + s.title}
              onClick={() => go(s.id)}
            >
              <i />
            </button>
          ))}
        </div>
        <button
          className="forward"
          aria-label={next ? "Next chapter, " + next.title : "Back to orbit"}
          onClick={() => go(next?.id ?? "hero")}
        >
          {next ? (
            <>
              <small>Next</small>
              <span>{next.id === "experience" ? "Experience" : next.title}</span>
              <ArrowRight size={18} />
            </>
          ) : (
            "Back to orbit ↑"
          )}
        </button>
      </nav>
      {playback !== "off" && (
        <aside className="transport">
          <p aria-live="polite">{captions[i]}</p>
          <div className="row">
            <button onClick={() => play(run ? "paused" : "play")}>
              {run ? <Pause size={16} /> : <Play size={16} />}
              {run ? "Pause" : "Resume"}
            </button>
            <button
              onClick={() => {
                go("hero", true);
                play("play");
              }}
            >
              <RotateCcw size={15} />
              Restart
            </button>
            <button aria-pressed={narrate} onClick={narration}>
              Narration {narrate ? "on" : "off"}
            </button>
            <button onClick={() => play("off")}>Exit</button>
          </div>
        </aside>
      )}
    </>
  );
}
export function Quick({
  workOnly,
  close,
  play,
  motion,
}: {
  workOnly: boolean;
  close: () => void;
  play: () => void;
  motion: boolean;
}) {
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
            {motion && (
              <button
                onClick={() => {
                  close();
                  play();
                }}
              >
                Play tour
              </button>
            )}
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
