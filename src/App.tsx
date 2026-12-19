import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { playCue } from "./lib/effects";
import { useMusic } from "./lib/music";
import { cueFor, vibrate } from "./lib/feedback";
import { NavBar, Quick, type Playback } from "./components/NavBar";
import { Hero as HeroView } from "./components/Hero";
import { Orbit } from "./components/Orbit";
import { Projects as ProjectsView } from "./components/Projects";
import { Profile as ProfileView } from "./components/Profile";
import { Contact as ContactView } from "./components/Contact";
import { Controls } from "./components/Controls";
import { SocialLinks as SocialLinksView } from "./components/Identity";
import { Assistant as AssistantView } from "./components/Assistant";
import { ids, initial, chapterFrom, smooth, captions, type Demo } from "./lib/flight";
import type { Action } from "./lib/guide";
// Only the chapter controls need to reconcile on every camera crossing.
const Hero = memo(HeroView);
const Profile = memo(ProfileView);
const Projects = memo(ProjectsView);
const Contact = memo(ContactView);
const SocialLinks = memo(SocialLinksView);
const Assistant = memo(AssistantView, (prev, next) => !prev.active && !next.active);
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
    [panel, popup] = useState<"quick" | "settings" | "projects" | null>(null);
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
  const interrupt = useCallback(() => {
    cancelAnimationFrame(movement.current);
    play((v) => (v === "play" ? "paused" : v));
  }, []);
  const go = useCallback((id: string, instant = false, push = true, focus = true) => {
    const el = document.getElementById(id);
    if (!el || !ids.includes(id)) return;
    cancelAnimationFrame(movement.current);
    popup(null);
    if (push && location.hash !== "#" + id) {
      const visible = document.querySelector<HTMLElement>(".world")?.dataset.stop;
      if (visible && visible !== id && !location.hash.startsWith("#case/")) {
        history.replaceState({ at: scrollY, viewport: innerHeight }, "", "#" + visible);
      }
      history.pushState({}, "", "#" + id);
    }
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
    const liveId = document.querySelector<HTMLElement>(".world")?.dataset.stop ?? "hero";
    if (
      Math.abs(ids.indexOf(id) - ids.indexOf(liveId)) > 1 ||
      Math.abs(y - to) > innerHeight * 1.85
    ) {
      document
        .querySelector(".world")
        ?.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 245 });
      end();
      return;
    }
    const start = performance.now();
    const tick = (time: number) => {
      const t = Math.max(0, (time - start) / 960);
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
      popup("projects");
      return;
    }
    if (hash.startsWith("#case/")) history.replaceState({}, "", "#" + id);
    popup(null);
    open(false);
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
      const saved = history.state;
      if (Number.isFinite(saved?.at) && saved.viewport === innerHeight)
        scrollTo({ top: saved.at, behavior: "instant" });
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
        focus: restore.current ?? document.querySelector<HTMLElement>("#" + ids[index] + " h2"),
      },
    ];
    open(false);
    popup(null);
    if (a.type === "skill") set({ skill: a.slot });
    go(a.id);
  }
  const ask = useCallback(
    (isBrief = false) => {
      restore.current = document.activeElement as HTMLElement;
      interrupt();
      open(true);
      if (isBrief) request((n) => n + 1);
    },
    [interrupt],
  );
  const briefHero = useCallback(() => ask(true), [ask]);
  const start = useCallback(() => {
    open(false);
    play("play");
  }, []);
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
                      : el.matches(".switches button,.rail button")
                        ? "target"
                        : "select",
          );
        const href = el.getAttribute("href");
        if (!el.closest(".transport")) interrupt();
        if (href === "#projects") {
          e.preventDefault();
          popup("projects");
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
        go(chapterFrom(href));
      }}
    >
      <a className="skip" href="#resumeiq">
        Skip to projects
      </a>
      <Orbit change={change} state={{ d, motion, listening, reading, busy: !!panel || chat }} />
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
        <Hero motion={motion} brief={briefHero} play={start} />
        <Projects />
        <Profile d={d} set={set} />
        <section className="stop" id="orbit">
          <div className="copy">
            <small className="kicker">Ask Orbit Local guide</small>
            <h2 tabIndex={-1}>What interests you?</h2>
            <p>Ask about my experience, compare projects or find the right GitHub link.</p>
            <div className="row">
              <button className="mint ask" onClick={() => ask()}>
                Ask Orbit /
              </button>
              <button className="brief" onClick={() => ask(true)}>
                Recruiter brief
              </button>
            </div>
            <p>Try “Which projects can I visit?”</p>
          </div>
        </section>
        <Contact active={ids[index] === "contact"} />
      </main>
      <footer className="finish">
        <SocialLinks />
        <span>© {new Date().getFullYear()} Shreyansh Jain</span>
        <a href="#hero">Back to orbit ↑</a>
      </footer>

      {(panel === "quick" || panel === "projects") && (
        <Quick
          workOnly={panel === "projects"}
          motion={motion}
          close={() => popup(null)}
          play={start}
        />
      )}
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
