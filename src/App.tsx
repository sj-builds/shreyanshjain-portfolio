import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { playCue, useEffects } from "./lib/effects";
import { Assistant } from "./components/Assistant";
import type { Action } from "./lib/guide";
import { cueFor, vibrate } from "./lib/feedback";
import { NavBar } from "./components/NavBar";
import { AmbientSky } from "./components/AmbientSky";
import { Hero } from "./components/Hero";
import { Projects, type ProjectDialogHandle } from "./components/Projects";
import { About, Experience } from "./components/Profile";
import { Contact } from "./components/Contact";
import { Logo, SocialLinks } from "./components/Identity";

import { Controls } from "./components/Controls";
import projects from "@/data/projects.json";
function enabled(key: string, defaultValue: boolean) {
  if (typeof window === "undefined") return defaultValue;
  try {
    return (localStorage.getItem(key) ?? String(defaultValue)) === "true";
  } catch {
    return defaultValue;
  }
}
function save(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* Session only. */
  }
}
const preference =
  typeof window !== "undefined" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
function savedMotion() {
  if (!preference) return false;
  try {
    const setting = localStorage.getItem("sj-motion");
    if (setting) return setting === "on";
  } catch {
    /* Storage may be disabled. */
  }
  return !preference?.matches;
}

export function App() {
  // Mount the guide on first use, then keep its conversation between visits.
  // A closed guide no longer causes a second render of the page on startup.
  const [guideMounted, setGuideMounted] = useState(false);
  const [motion, setMotion] = useState(
    () => typeof document !== "undefined" && document.documentElement.dataset.motion === "on",
  );
  const [theme, setTheme] = useState(() =>
    typeof document === "undefined"
      ? "Aurora"
      : (document.documentElement.dataset.theme ?? "Aurora"),
  );
  const [haptics, setHaptics] = useState(() => enabled("sj-touch", true));
  const [panel, popup] = useState<"settings" | "guide" | null>(null);
  const viewer = useRef<ProjectDialogHandle>(null);
  const trail = useRef<number[]>([]);
  const { sound, toggleSound, error } = useEffects();
  function openGuide() {
    setGuideMounted(true);
    popup("guide");
  }
  useEffect(() => {
    const update = () => setMotion(savedMotion());
    // Preserve earlier links to project detail pages.
    function followLegacyLink() {
      const hash = location.hash;
      if (!hash.startsWith("#case/") && hash !== "#vault" && hash !== "#orbit") return;
      const id = hash.slice(6);
      const target =
        hash === "#orbit" ? "hero" : projects.some((p) => p.id === id) ? id : "projects";
      history.replaceState(history.state, "", "#" + target);
      document.getElementById(target)?.scrollIntoView({ behavior: "instant" });
    }
    followLegacyLink();
    window.addEventListener("hashchange", followLegacyLink);
    preference?.addEventListener("change", update);
    const key = (e: KeyboardEvent) => {
      if (
        e.key !== "/" ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        document.querySelector("dialog[open]") ||
        (e.target as Element)?.closest?.("input,textarea,[contenteditable]")
      )
        return;
      e.preventDefault();
      openGuide();
    };
    window.addEventListener("keydown", key);
    return () => {
      preference?.removeEventListener("change", update);
      window.removeEventListener("keydown", key);
      window.removeEventListener("hashchange", followLegacyLink);
    };
  }, []);
  useLayoutEffect(() => {
    const value = motion ? "on" : "off";
    if (document.documentElement.dataset.motion !== value)
      document.documentElement.dataset.motion = value;
  }, [motion]);
  useLayoutEffect(() => {
    if (document.documentElement.dataset.theme === theme) return;
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("sj-theme", theme);
    } catch {
      /* Session only. */
    }
  }, [theme]);
  function toggle() {
    setMotion(!motion);
    try {
      localStorage.setItem("sj-motion", motion ? "off" : "on");
    } catch {
      /* Session only. */
    }
  }
  function act(a: Action) {
    popup(null);
    if (a.type === "theme") {
      setTheme(a.value);
      return;
    }
    if (a.type === "back") {
      window.scrollTo({ top: trail.current.pop() ?? 0 });
      return;
    }
    const target =
      a.type === "skill"
        ? document.querySelectorAll<HTMLElement>("#skills .skill")[a.slot]
        : document.getElementById(a.id === "orbit" ? "hero" : a.id);
    if (!target) return;
    trail.current = [...trail.current.slice(-7), window.scrollY];
    if (target instanceof HTMLDetailsElement) target.open = true;
    target.scrollIntoView({ block: "start" });
  }
  return (
    <div
      className="portfolio"
      onClickCapture={(e) => {
        const el = (e.target as Element).closest("button,a,summary");
        if (!el) return;
        if (haptics) vibrate(cueFor(el));
        if (
          !el.closest(
            ".signal-form,.address,.sound-toggle,.setting,.orbit-chat,.satellite,.work button,.detail button",
          )
        )
          playCue(el.matches(".ask") ? "orbit" : "select");
      }}
    >
      <AmbientSky paths />
      <a className="skip" href="#projects">
        Skip to projects
      </a>
      <NavBar sound={sound} toggleSound={toggleSound} settings={() => popup("settings")} />
      {error && !panel && (
        <span className="audio-notice" role="status">
          Sound effects unavailable. Tap the speaker to retry.
        </span>
      )}
      <main>
        <Hero
          motion={motion}
          launch={(i, bubble) => viewer.current?.open(projects[i], bubble)}
          ask={openGuide}
        />
        <Projects motion={motion} viewer={viewer} />
        <About />
        <Experience />
        <Contact />
      </main>
      <footer className="wrap">
        <Logo />
        <span suppressHydrationWarning>© {new Date().getFullYear()} Shreyansh Jain</span>
        <SocialLinks />
      </footer>
      {guideMounted && (
        <Assistant
          active={panel === "guide"}
          close={() => popup(null)}
          act={act}
          canBack={trail.current.length > 0}
          chapter={location.hash.slice(1) || "hero"}
        />
      )}
      {panel === "settings" && (
        <Controls
          close={() => popup(null)}
          motion={motion}
          toggle={toggle}
          sound={sound}
          setSound={toggleSound}
          audioError={error}
          theme={theme}
          setTheme={setTheme}
          haptics={haptics}
          setHaptics={(v) => {
            setHaptics(v);
            save("sj-touch", v);
            if (v) vibrate("switch");
          }}
        />
      )}
    </div>
  );
}
