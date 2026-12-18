import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { playCue } from "./lib/effects";
import { useMusic } from "./lib/music";
import { cueFor, vibrate } from "./lib/feedback";
import { NavBar } from "./components/NavBar";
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
function savedTheme() {
  if (typeof window === "undefined") return "Aurora";
  try {
    const current = localStorage.getItem("sj-theme");
    if (current === "Mars" || current === "Tokyo") return current;
  } catch {
    /* Session only. */
  }
  return "Aurora";
}
const preference =
  typeof window !== "undefined" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
const subscribe = () => () => {};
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
  const interactive = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [enabledMotion, setMotion] = useState(savedMotion);
  const motion = interactive && enabledMotion;
  useEffect(() => {
    if (!interactive) return;
    const target = location.hash.slice(1);
    if (
      ["hero", "projects", "about", "experience", "skills", "resume", "contact", "certs"].includes(
        target,
      )
    ) {
      document.getElementById(target)?.scrollIntoView({ behavior: "instant" });
    }
  }, [interactive]);
  useEffect(() => {
    function changed() {
      setMotion(savedMotion());
    }
    preference?.addEventListener("change", changed);
    return () => preference?.removeEventListener("change", changed);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.motion = motion ? "on" : "off";
    if (!motion || !("IntersectionObserver" in window)) return;
    const reveals = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const work = entry.target.matches(".work, #about, #experience, #contact");
          if (work) entry.target.classList.toggle("in-view", entry.isIntersecting);
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("arrived");
          if (!work) reveals.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px 56px 0px" },
    );
    document
      .querySelectorAll(".reveal:not(.arrived), .work, #about, #experience, #contact")
      .forEach((element) => reveals.observe(element));
    return () => reveals.disconnect();
  }, [motion]);
  const toggle = () => {
    try {
      localStorage.setItem("sj-motion", motion ? "off" : "on");
    } catch {
      /* Session only. */
    }
    setMotion(!motion);
  };
  const viewer = useRef<ProjectDialogHandle>(null);
  const guideTrigger = useRef<HTMLElement | null>(null);
  const [panel, popup] = useState<"guide" | "brief" | "settings" | null>(null);
  const [theme, setTheme] = useState<string>(savedTheme);
  const { sound, toggleSound, getVolume, setVolume, error, track } = useMusic();
  const [haptics, setHaptics] = useState(() => enabled("sj-touch", true));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("sj-theme", theme);
    } catch {
      /* Session only. */
    }
  }, [theme]);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (
        event.key !== "/" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        document.querySelector("dialog[open]") ||
        (event.target as HTMLElement).closest("input,textarea,[contenteditable]")
      )
        return;
      event.preventDefault();
      guideTrigger.current = document.activeElement as HTMLElement;
      playCue("orbit");
      popup("guide");
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
    };
  }, []);
  function choose(i: number) {
    popup(null);
    viewer.current?.open(projects[i], guideTrigger.current ?? undefined);
  }
  return (
    <div
      className="portfolio"
      onPointerDownCapture={(e) => {
        const target = (e.target as Element).closest<HTMLElement>("button,a,summary");
        if (
          !target ||
          !motion ||
          !e.isPrimary ||
          e.button !== 0 ||
          target.matches(".greet,.satellite,.work button")
        )
          return;
        target.animate?.([{ translate: "0 0" }, { translate: "0 2px" }, { translate: "0 0" }], {
          duration: 155,
          easing: "ease-out",
        });
      }}
      onClickCapture={(e) => {
        const target = (e.target as Element).closest("button,a,summary");
        if (!target) return;
        const cue = cueFor(target);
        if (
          !target.closest(
            ".satellite,.proof,.case-links button,.model-nav,.detail .dismiss,.signal-form,.address,.sound-toggle,[aria-label='Master sound'],.references",
          )
        )
          playCue(
            target.matches(".ask,.brief")
              ? "orbit"
              : target.matches(".greet")
                ? "wave"
                : target.matches(".xray")
                  ? "xray"
                  : target.closest(".modes")
                    ? "next"
                    : "select",
          );
        if (haptics && !target.matches(".setting")) vibrate(cue);
      }}
    >
      <a className="skip" href="#projects">
        Skip to projects
      </a>
      <NavBar sound={sound} toggleSound={toggleSound} settings={() => popup("settings")} />
      {error && !panel && (
        <span className="audio-notice" role="status">
          Music unavailable. Tap the speaker to retry.
        </span>
      )}
      <main>
        <Hero
          motion={motion}
          launch={(i, bubble) => viewer.current?.open(projects[i], bubble)}
          ask={(brief, el) => {
            guideTrigger.current = el;
            popup(brief ? "brief" : "guide");
          }}
        />
        <Projects motion={motion} viewer={viewer} />
        <About viewer={viewer} />
        <Experience />
        <Contact />
      </main>
      <footer className="wrap">
        <Logo />
        <span suppressHydrationWarning>© {new Date().getFullYear()} Shreyansh Jain</span>
        <SocialLinks />
      </footer>
      {panel && (
        <Controls
          close={() => popup(null)}
          brief={panel === "brief"}
          guide={panel !== "settings"}
          choose={choose}
          motion={motion}
          toggle={toggle}
          sound={sound}
          setSound={toggleSound}
          audioError={error}
          getVolume={getVolume}
          setVolume={setVolume}
          track={track}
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
