import { useEffect, useState, useRef } from "react";
import { cueFor, play, vibrate } from "./lib/feedback";
import { NavBar } from "./components/NavBar";
import { Hero } from "./components/Hero";
import { Projects } from "./components/Projects";
import { About, Experience } from "./components/Profile";
import { Contact } from "./components/Contact";
import { Logo, SocialLinks } from "./components/Identity";

import { Controls } from "./components/Controls";
import projects from "@/data/projects.json";
function enabled(key: string, defaultValue: boolean) {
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
  try {
    const current = localStorage.getItem("sj-theme");
    if (current === "Mars" || current === "Tokyo") return current;
  } catch {
    /* Session only. */
  }
  return "Aurora";
}
const preference = matchMedia("(prefers-reduced-motion: reduce)");
function savedMotion() {
  try {
    const setting = localStorage.getItem("sj-motion");
    if (setting) return setting === "on";
  } catch {
    /* Storage may be disabled. */
  }
  return !preference.matches;
}

export function App() {
  const [motion, setMotion] = useState(savedMotion);
  useEffect(() => {
    const target = location.hash.slice(1);
    if (
      ["hero", "projects", "about", "experience", "skills", "resume", "contact", "certs"].includes(
        target,
      )
    ) {
      document.getElementById(target)?.scrollIntoView({ behavior: "instant" });
    }
  }, []);
  useEffect(() => {
    function changed() {
      setMotion(!preference.matches);
    }
    preference.addEventListener("change", changed);
    return () => preference.removeEventListener("change", changed);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.motion = motion ? "on" : "off";
    if (!motion || !("IntersectionObserver" in window)) return;
    const reveals = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const work = entry.target.classList.contains("work");
          if (work) entry.target.classList.toggle("in-view", entry.isIntersecting);
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("arrived");
          if (!work) reveals.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -5% 0px" },
    );
    document
      .querySelectorAll(".reveal:not(.arrived), .work")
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
  const [selected, setSelected] = useState<(typeof projects)[number] | null>(null);
  const [panel, popup] = useState<"guide" | "settings" | null>(null);
  const [theme, setTheme] = useState<string>(savedTheme);
  const [sound, setSound] = useState(() => enabled("sj-sound", false));
  const [haptics, setHaptics] = useState(() => enabled("sj-touch", true));
  const lastHover = useRef(0);
  function toggleSound() {
    setSound(!sound);
    save("sj-sound", !sound);
    if (!sound) ping("switch");
  }

  const audio = useRef<AudioContext | null>(null);
  const transition = useRef<Animation[]>([]);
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
        transition.current.length ||
        (event.target as HTMLElement).closest("input,textarea,[contenteditable]")
      )
        return;
      event.preventDefault();
      popup("guide");
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      transition.current.forEach((t) => t.cancel());
      void audio.current?.close();
      audio.current = null;
    };
  }, []);
  function ping(cue: Parameters<typeof play>[1], x = 0) {
    if (!window.AudioContext) return;
    try {
      play((audio.current ??= new AudioContext()), cue, x);
    } catch {
      /* Optional audio. */
    }
  }
  function choose(i: number) {
    popup(null);
    setSelected(projects[i]);
  }
  function launch(i: number) {
    if (transition.current.length) return;
    const space = document.querySelector<HTMLElement>(".space");
    const rig = space?.querySelector(".rig")?.getBoundingClientRect();
    const copy = document.querySelector<HTMLElement>(".inside");
    if (!motion || !space?.animate || !copy || !rig) {
      choose(i);
      return;
    }
    space.setAttribute("data-flying", projects[i].art);
    space.dispatchEvent(new Event("launch"));
    void import("./lib/model").catch(() => undefined);
    const rect = space.getBoundingClientRect();
    const x = rig.left + rig.width * 0.504 - rect.left;
    const y = rig.top + rig.height * 0.294 - rect.top;
    const origin = x + "px " + y + "px";
    const dx = innerWidth * 0.5 - rect.left - x,
      dy = innerHeight * 0.5 - rect.top - y;
    const move = (d: number, s: number) =>
      "translate3d(" + dx * d + "px," + dy * d + "px,0) scale(" + s + ")";
    const flight = space.animate(
      [
        { transformOrigin: origin, transform: move(0, 1) },
        { transformOrigin: origin, transform: move(0.69, 1.72), offset: 0.54, opacity: 1 },
        { transformOrigin: origin, transform: move(1, 5.2), opacity: 0.03 },
      ],
      { duration: 615, easing: "cubic-bezier(.54,0,.48,1)", fill: "forwards" },
    );
    transition.current = [
      flight,
      copy.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-18px)" }], {
        duration: 210,
        fill: "forwards",
      }),
    ];
    flight.onfinish = () => {
      if (!document.querySelector("dialog[open]")) choose(i);
      window.setTimeout(() => {
        space.removeAttribute("data-flying");
        transition.current.forEach((t) => t.cancel());
        transition.current = [];
      }, 180);
    };
  }
  return (
    <div
      className="portfolio"
      onPointerOver={(e) => {
        if (
          !sound ||
          !audio.current ||
          e.pointerType !== "mouse" ||
          e.timeStamp - lastHover.current < 115
        )
          return;
        const control = (e.target as Element).closest("nav a,.satellite,.work button,.btn,.ask");
        if (!control || (e.relatedTarget instanceof Node && control.contains(e.relatedTarget)))
          return;
        lastHover.current = e.timeStamp;
        ping("hover", (e.clientX * 2) / innerWidth - 1);
      }}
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
        target.animate?.([{ scale: "1" }, { scale: ".94", offset: 0.32 }, { scale: "1" }], {
          duration: 275,
          easing: "ease-out",
        });
      }}
      onClickCapture={(e) => {
        const target = (e.target as Element).closest("button,a,summary");
        if (!target) return;
        const cue = cueFor(target);
        if (sound && !target.matches(".sound-toggle,.setting"))
          ping(cue, e.clientX ? (2 * e.clientX) / innerWidth - 1 : 0);
        if (haptics && !target.matches(".setting")) vibrate(cue);
      }}
    >
      <a className="skip" href="#projects">
        Skip to projects
      </a>
      <NavBar sound={sound} toggleSound={toggleSound} settings={() => popup("settings")} />
      <main>
        <Hero motion={motion} launch={launch} ask={() => popup("guide")} />
        <Projects motion={motion} selected={selected} setSelected={setSelected} />
        <About />
        <Experience />
        <Contact />
      </main>
      <footer className="wrap">
        <Logo />
        <span>© {new Date().getFullYear()} Shreyansh Jain</span>
        <SocialLinks />
      </footer>
      {panel && (
        <Controls
          close={() => popup(null)}
          guide={panel === "guide"}
          choose={choose}
          motion={motion}
          toggle={toggle}
          sound={sound}
          setSound={toggleSound}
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
