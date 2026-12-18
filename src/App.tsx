import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { playCue } from "./lib/effects";
import { useMusic } from "./lib/music";
import { cueFor, vibrate } from "./lib/feedback";
import { NavBar, Quick, type Playback } from "./components/NavBar";
import { Hero } from "./components/Hero";
import { Orbit } from "./components/Orbit";
import { Case, Projects } from "./components/Projects";
import { Profile } from "./components/Profile";
import { Contact } from "./components/Contact";
import { Controls } from "./components/Controls";
import { SocialLinks } from "./components/Identity";
import { Assistant } from "./components/Assistant";
import { ids, initial, chapterFrom, smooth, captions, type Demo } from "./lib/flight";
import type { Action } from "./lib/guide";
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

  const [index, change] = useState(0),
    [d, update] = useState(initial),
    [page, view] = useState(""),
    [panel, popup] = useState<"quick" | "settings" | null>(null);
  const [chat, open] = useState(false),
    [brief, request] = useState(0),
    [listening, listen] = useState(false),
    [reading, read] = useState(false);
  const [theme, setTheme] = useState(savedTheme),
    [haptics, touch] = useState(() => enabled("sj-touch", true));
  const { sound, toggleSound, getVolume, setVolume, error, track } = useMusic();
  const [playback, play] = useState<Playback>("off"),
    [narrate, narration] = useState(false);
  const movement = useRef(0),
    restore = useRef<HTMLElement | null>(null),
    previous = useRef<{ y: number; d: Demo; hash: string; focus: HTMLElement | null }[]>([]);
  const set = useCallback((part: Partial<Demo>) => update((old) => ({ ...old, ...part })), []);
  const current = projects.find((p) => p.id === page);
  const interrupt = useCallback(() => {
    cancelAnimationFrame(movement.current);
    play((v) => (v === "play" ? "paused" : v));
  }, []);
  const go = useCallback((id: string, instant = false, push = true, focus = true) => {
    const el = document.getElementById(id);
    if (!el || !ids.includes(id)) return;
    cancelAnimationFrame(movement.current);
    popup(null);
    view("");
    if (push && location.hash !== "#" + id) history.pushState({}, "", "#" + id);
    const y = scrollY,
      to = Math.min(document.documentElement.scrollHeight - innerHeight, el.offsetTop);
    const end = () => {
      window.scrollTo({ top: to, behavior: "instant" });
      if (focus) el.querySelector<HTMLElement>("h1,h2")?.focus({ preventScroll: true });
    };
    if (!savedMotion() || instant || Math.abs(y - to) < 5) {
      end();
      return;
    }
    if (Math.abs(y - to) > innerHeight * 1.65) {
      document
        .querySelector(".world")
        ?.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 245 });
      end();
      return;
    }
    const start = performance.now();
    const tick = (time: number) => {
      const t = (time - start) / 860;
      if (t >= 1) return end();
      window.scrollTo({ top: y + (to - y) * smooth(0, 1, t), behavior: "instant" });
      movement.current = requestAnimationFrame(tick);
    };
    movement.current = requestAnimationFrame(tick);
  }, []);
  const route = useCallback(() => {
    const hash = location.hash,
      id = chapterFrom(hash);
    if (hash === "#case/vault" || hash === "#projects") {
      history.replaceState({}, "", "#projects");
      view("");
      popup("quick");
      return;
    }
    const inspect = projects.find((p) => hash === "#case/" + p.id);
    if (inspect) {
      go(inspect.id, true, false, false);
      view(inspect.id);
      return;
    }
    if (hash === "#lab" || hash === "#certs") {
      document.getElementById(hash.slice(1))?.setAttribute("open", "");
      go(hash === "#lab" ? "skills" : "experience", true, false);
      return;
    }
    go(id, true, false, false);
  }, [go]);
  useEffect(() => {
    if (!interactive) return;
    const prev = history.scrollRestoration;
    history.scrollRestoration = "manual";
    if (location.hash) route();
    const user = () => interrupt();
    const hide = () => {
      if (document.hidden) interrupt();
    };
    const pop = () => {
      interrupt();
      route();
    };
    const key = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.defaultPrevented ||
        document.querySelector("dialog[open]") ||
        (e.target as Element).closest(
          e.key === "/"
            ? "input:not([type=range]),textarea,select,[contenteditable]"
            : "input,textarea,select,[contenteditable]",
        )
      )
        return;
      if (
        [
          " ",
          "ArrowUp",
          "ArrowDown",
          "PageUp",
          "PageDown",
          "Home",
          "End",
          "Escape",
          "ArrowLeft",
          "ArrowRight",
          "/",
        ].includes(e.key)
      )
        interrupt();
      if (e.key === "/") {
        e.preventDefault();
        open(true);
        playCue("orbit");
        restore.current = document.activeElement as HTMLElement;
      }
      if (e.key === "Escape") {
        open(false);
        popup(null);
        play("off");
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const i = ids.indexOf(
          document.querySelector<HTMLElement>(".world")?.dataset.stop ?? "hero",
        );
        const id = ids[i + (e.key === "ArrowRight" ? 1 : -1)];
        if (id) {
          e.preventDefault();
          go(id);
        }
      }
    };
    const settings = () => setMotion(savedMotion());
    preference?.addEventListener("change", settings);
    const controller = new AbortController(),
      { signal } = controller;
    for (const type of ["wheel", "touchstart", "pointerdown", "focusin"])
      window.addEventListener(
        type,
        (e) => {
          const el = e.target;
          if (el instanceof Element && el.closest(".transport")) return;
          if (type !== "focusin" || (el instanceof Element && el.matches("textarea,input,select")))
            user();
        },
        { signal, passive: true },
      );
    document.addEventListener("visibilitychange", hide, { signal });
    window.addEventListener("popstate", pop, { signal });
    document.addEventListener("keydown", key, { signal });
    return () => {
      controller.abort();
      preference?.removeEventListener("change", settings);
      history.scrollRestoration = prev;
      cancelAnimationFrame(movement.current);
    };
  }, [go, interactive, interrupt, route]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("sj-theme", theme);
    } catch {
      /* session */
    }
  }, [theme]);
  useEffect(() => {
    document.documentElement.dataset.motion = motion ? "on" : "off";
    if (!motion) play("off");
  }, [motion]);
  useEffect(() => {
    if (playback !== "play" || !motion) return;
    const t = window.setTimeout(() => {
      if (index === ids.length - 1) play("off");
      else go(ids[index + 1], false, true, false);
    }, 9000);
    return () => clearTimeout(t);
  }, [playback, index, motion, go]);
  useEffect(() => {
    if (playback !== "play" || !narrate || !sound || !window.speechSynthesis) return;
    const voice = new SpeechSynthesisUtterance(captions[index]),
      music = track.current;
    music?.duck(true);
    voice.onend = voice.onerror = () => music?.duck(false);
    speechSynthesis.speak(voice);
    return () => {
      speechSynthesis.cancel();
      music?.duck(false);
    };
  }, [index, narrate, playback, sound, track]);
  function back() {
    const item = previous.current.pop();
    if (!item) return;
    interrupt();
    update(item.d);
    open(false);
    view("");
    history.replaceState({}, "", item.hash || location.pathname);
    requestAnimationFrame(() => {
      scrollTo({ top: item.y, behavior: "instant" });
      item.focus?.focus({ preventScroll: true });
    });
  }
  function act(a: Action) {
    interrupt();
    if (a.type === "back") return back();
    if (a.type === "pause") return;
    if (a.type === "resume") {
      if (motion) {
        open(false);
        play("play");
      }
      return;
    }
    if (a.type === "theme") {
      setTheme(a.value);
      return;
    }
    previous.current = [
      ...previous.current.slice(-7),
      {
        y: scrollY,
        d,
        hash: "#" + ids[index],
        focus:
          ids[index] === "air"
            ? document.querySelector<HTMLElement>("#air .plot input")
            : (restore.current ?? document.querySelector<HTMLElement>("#" + ids[index] + " h2")),
      },
    ];
    open(false);
    popup(null);
    if (a.type === "case") {
      history.pushState({ inspection: true }, "", "#case/" + a.id);
      route();
      return;
    }
    if (a.type === "step") set({ step: a.step, invalid: false });
    if (a.type === "pollutant") set({ month: a.month, series: a.series, compare: a.compare });
    if (a.type === "skill") set({ skill: a.slot });
    go(a.id, true);
    if (a.type === "pollutant")
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>("#air .plot input")?.focus({ preventScroll: true }),
      );
  }
  function ask(isBrief = false) {
    restore.current = document.activeElement as HTMLElement;
    interrupt();
    open(true);
    if (isBrief) request((n) => n + 1);
  }
  const start = () => {
    open(false);
    play("play");
  };
  function closeCase() {
    playCue("visor-out");
    if (history.state?.inspection) history.back();
    else {
      history.replaceState({}, "", "#" + page);
      view("");
      document.querySelector<HTMLElement>("#" + page + " h2")?.focus({ preventScroll: true });
    }
  }
  return (
    <div
      className="portfolio follow-sj"
      onClickCapture={(e) => {
        const el = (e.target as Element).closest<HTMLElement>("a,button,summary");
        if (!el) return;
        if (haptics) vibrate(cueFor(el));
        if (!el.closest(".signal-form,.address,.sound-toggle,.transport,.setting,.orbit-chat"))
          playCue(
            el.matches(".greet")
              ? "wave"
              : el.matches(".ask,.brief")
                ? "orbit"
                : el.matches(".xray")
                  ? "xray"
                  : el.matches(".follow")
                    ? "visor-in"
                    : el.matches(".forward")
                      ? "next"
                      : el.matches(".model-target,.steps button")
                        ? "target"
                        : "select",
          );
        const href = el.getAttribute("href");
        if (href === "#projects") {
          e.preventDefault();
          popup("quick");
          return;
        }
        if (href === "#lab" || href === "#certs") {
          e.preventDefault();
          history.pushState({}, "", href);
          route();
          return;
        }
        if (!href?.startsWith("#") || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        interrupt();
        popup(null);
        open(false);
        if (href.startsWith("#case/")) {
          history.replaceState({}, "", "#" + chapterFrom(href));
          history.pushState({ inspection: true }, "", href);
          route();
        } else go(chapterFrom(href));
      }}
    >
      <a className="skip" href="#resumeiq">
        Skip to projects
      </a>
      <Orbit change={change} state={{ d, motion, listening, reading, busy: !!current }} set={set} />
      <NavBar
        sound={sound}
        toggleSound={toggleSound}
        settings={() => popup("settings")}
        ask={() => ask()}
        quick={() => popup("quick")}
        go={go}
        i={index}
        playback={playback}
        play={(v) => {
          interrupt();
          play(v);
        }}
        narrate={narrate}
        narration={() => {
          if (!sound) toggleSound();
          narration(!narrate);
        }}
      />
      {error && <div className="audio-notice">Music unavailable. Tap the speaker to retry.</div>}
      <main>
        <Hero motion={motion} brief={() => ask(true)} play={start} />
        <Projects d={d} set={set} />
        <Profile d={d} set={set} />
        <section className="stop" id="orbit">
          <div className="copy">
            <small className="kicker">Ask Orbit / Local guide</small>
            <h2 tabIndex={-1}>What interests you?</h2>
            <p>
              Ask for a comparison, practise a technical interview or tell me which demonstration
              you’d like to see.
            </p>
            <div className="row">
              <button className="mint ask" onClick={() => ask()}>
                Ask Orbit /
              </button>
              <button className="brief" onClick={() => ask(true)}>
                Recruiter brief
              </button>
            </div>
            <p>Try “Show me how ResumeIQ checks a PDF.”</p>
          </div>
        </section>
        <Contact />
      </main>
      <footer className="finish">
        <SocialLinks />
        <span>© {new Date().getFullYear()} Shreyansh Jain</span>
        <a href="#hero">Back to orbit ↑</a>
      </footer>
      {current && <Case project={current} motion={motion} close={closeCase} />}
      {panel === "quick" && <Quick motion={motion} close={() => popup(null)} play={start} />}
      {panel === "settings" && (
        <Controls
          close={() => popup(null)}
          motion={motion}
          toggle={() => {
            try {
              localStorage.setItem("sj-motion", motion ? "off" : "on");
            } catch {
              /* session */
            }
            setMotion(!motion);
          }}
          sound={sound}
          setSound={toggleSound}
          audioError={error}
          getVolume={getVolume}
          setVolume={setVolume}
          theme={theme}
          setTheme={setTheme}
          haptics={haptics}
          setHaptics={(v) => {
            touch(v);
            save("sj-touch", v);
          }}
        />
      )}
      <Assistant
        active={chat}
        close={() => open(false)}
        brief={brief}
        sound={sound}
        track={track}
        act={act}
        listen={listen}
        read={read}
        canBack={!!previous.current.length}
        chapter={ids[index]}
      />
    </div>
  );
}
