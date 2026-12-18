import { dismissDialog } from "@/lib/dialog";
import { useOfflineCopy, useOnline, prepareOfflineCopy } from "@/lib/offline";
import { useEffect, useRef, useState } from "react";
import {
  X,
  Mic,
  Volume2,
  VolumeX,
  Activity,
  Check,
  Orbit,
  Smartphone,
  Sparkles,
  ArrowUp,
  ArrowUpRight,
  FileText,
  RotateCcw,
  Square,
  Box,
} from "lucide-react";
import projects from "@/data/projects.json";
import { answer, compare, work, palettes, passages, citations, type Answer } from "@/lib/guide";
import { available, summarize, selectEvidence } from "@/lib/localModel";
import profile from "@/data/profile.json";

import { effectsLevel, adjustEffects } from "@/lib/effects";
type Props = {
  brief?: boolean;
  close: () => void;
  theme: string;
  setTheme: (theme: string) => void;
  sound: boolean;
  setSound: () => void;
  getVolume: () => number;
  setVolume: (v: number) => void;
  audioError: boolean;
  track: ReturnType<typeof import("@/lib/music").useMusic>["track"];
  motion: boolean;
  toggle: () => void;
  haptics: boolean;
  setHaptics: (v: boolean) => void;
  guide: boolean;
  choose: (i: number) => void;
};
type Speech = {
  start: () => void;
  abort: () => void;
  lang: string;
  onerror: () => void;
  onend: () => void;
  onresult: (event: { results: { transcript: string }[][] }) => void;
};
type VoiceWindow = Window & {
  SpeechRecognition?: new () => Speech;
  webkitSpeechRecognition?: new () => Speech;
};
const SpeechInput =
  typeof window === "undefined"
    ? undefined
    : ((window as VoiceWindow).SpeechRecognition ??
      (window as VoiceWindow).webkitSpeechRecognition);
type Turn = { id: number; question: string; result: Answer };
function Evidence({ question }: { question: string }) {
  const [quotes, setQuotes] = useState<string[]>();
  const [searching, search] = useState(false);
  const job = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      job.current?.abort();
      job.current = null;
    },
    [],
  );
  async function find() {
    search(true);
    const run = (job.current = new AbortController());
    const timeout = setTimeout(() => run.abort(), 18000);
    const result = await selectEvidence(
      question,
      passages.map((p) => p.text),
      run.signal,
    );
    clearTimeout(timeout);
    if (job.current !== run) return;
    setQuotes(citations(result).map((p) => p.text));
    search(false);
  }
  return quotes ? (
    <aside aria-live="polite" className="evidence">
      <small>Portfolio excerpts selected on this device</small>
      {quotes.length ? (
        quotes.map((text) => <p key={text}>{text}</p>)
      ) : (
        <p>No additional passages found.</p>
      )}
    </aside>
  ) : (
    <button className="github-link" onClick={find} disabled={searching}>
      <Sparkles size={16} />
      {searching ? "Finding evidence…" : "Find evidence on device"}
    </button>
  );
}
function Summary({ text }: { text: string }) {
  const [value, set] = useState("");
  const [pending, setPending] = useState(false);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  async function start() {
    setPending(true);
    const controller = (job.current = new AbortController());
    const timer = setTimeout(() => controller.abort(), 12000);
    const response = await summarize(text, controller.signal);
    clearTimeout(timer);
    if (job.current === controller) {
      set(response ?? "The local model was unavailable. The full answer is above.");
      setPending(false);
    }
  }
  return value ? (
    <aside aria-live="polite">
      <small>On-device AI summary</small>
      {value}
    </aside>
  ) : (
    <button className="github-link" onClick={start} disabled={pending}>
      <Sparkles size={16} />
      {pending ? "Summarizing…" : "Summarize on device"}
    </button>
  );
}
function Guide({ brief, sound, choose, setTheme, close, motion, track }: Props) {
  const online = useOnline();
  const [query, setQuery] = useState("");
  const [match, setMatch] = useState(false);
  const sequence = useRef(0);
  const [questions, setQuestions] = useState<Turn[]>(() =>
    brief ? [{ id: 0, question: "Recruiter brief", result: answer("Recruiter brief") }] : [],
  );
  const [matches, setMatches] = useState<Turn[]>([]);
  const history = match ? matches : questions;
  const setHistory = match ? setMatches : setQuestions;
  const [listening, listen] = useState(false);
  const [native, setNative] = useState(false);
  const [notice, setNotice] = useState("");
  const [speaking, speak] = useState(false);
  const active = useRef<Speech | null>(null);
  const speaker = useRef<SpeechSynthesisUtterance | null>(null);
  const stream = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const playing = track.current;
    playing?.duck(listening || speaking);
    return () => playing?.duck(false);
  }, [listening, speaking, track]);
  const last = history.at(-1)?.result;
  function cancel() {
    const mic = active.current;
    active.current = null;
    mic?.abort();
    if (speaker.current) window.speechSynthesis?.cancel();
    speaker.current = null;
  }
  useEffect(() => {
    let live = true;
    void available().then((ok) => {
      if (live) setNative(ok);
    });
    return () => {
      live = false;
      cancel();
    };
  }, []);
  useEffect(() => {
    const area = stream.current;
    const message = area?.lastElementChild as HTMLElement | null;
    if (area && message)
      area.scrollTo({ top: message.offsetTop - 5, behavior: motion ? "smooth" : "instant" });
  }, [history, motion]);
  function stop() {
    cancel();
    speak(false);
    listen(false);
    setNotice("");
  }
  function read(text: string) {
    stop();
    if (speaking || !window.speechSynthesis) return;
    const line = (speaker.current = new SpeechSynthesisUtterance(text));
    line.lang = "en-IN";
    line.onend = line.onerror = () => {
      if (line === speaker.current) speak(false);
    };
    speak(true);
    speechSynthesis.speak(line);
  }
  function run(q: string) {
    if (!q.trim()) return;
    stop();
    const context = history
      .slice()
      .reverse()
      .find((turn) => turn.result.related?.length)?.result.related;
    const result = match ? compare(q) : answer(q, context);
    if (result.theme) setTheme(result.theme);
    const only = result.related?.length === 1 ? result.related[0] : undefined;
    if (
      !match &&
      !result.links?.length &&
      !/implementation|challenge|stack|questions|details/i.test(q) &&
      only !== undefined &&
      only < projects.length &&
      /^(show|open|view|explore|launch)\b/i.test(q.trim())
    ) {
      choose(only);
      return;
    }
    const id = ++sequence.current;
    setHistory((h) => [
      ...h.slice(-11),
      { id, question: match ? "Job comparison" : q.trim(), result },
    ]);
    if (!match) setQuery("");
  }
  function voice() {
    if (!SpeechInput) return;
    if (listening) {
      stop();
      return;
    }
    stop();
    const mic = new SpeechInput();
    active.current = mic;
    mic.lang = "en-IN";
    listen(true);
    mic.onresult = (e) => {
      if (active.current === mic) run(e.results[0][0].transcript);
    };
    mic.onerror = () => {
      if (active.current === mic) {
        setNotice("Voice input is unavailable. Type your question instead.");
        listen(false);
      }
    };
    mic.onend = () => {
      if (active.current === mic) listen(false);
    };
    try {
      mic.start();
    } catch {
      mic.onerror();
    }
  }
  function go(id: string) {
    close();
    requestAnimationFrame(() => {
      const section = document.getElementById(id);
      if (section instanceof HTMLDetailsElement) section.open = true;
      if (!section) return;
      if (location.hash !== "#" + id) window.history.pushState(null, "", "#" + id);
      section.scrollIntoView({ block: "start", behavior: motion ? "smooth" : "instant" });
      const focus = section.querySelector("summary") ?? section;
      if (!focus.hasAttribute("tabindex")) focus.setAttribute("tabindex", "-1");
      focus.focus({ preventScroll: true });
    });
  }
  return (
    <>
      <div className="switcher">
        {["Ask a question", "Match a job"].map((label, i) => (
          <button
            key={label}
            aria-pressed={match === !!i}
            onClick={() => {
              if (match === !!i) return;
              stop();
              setMatch(!!i);
              setQuery("");
            }}
          >
            {label}
          </button>
        ))}
        {!!history.length && (
          <button
            aria-label="Clear conversation"
            title="Clear conversation"
            onClick={() => {
              stop();
              setHistory([]);
              setQuery("");
            }}
          >
            <RotateCcw size={16} />
          </button>
        )}
      </div>
      <div className="transcript" ref={stream} role="log" aria-label="Conversation">
        {!history.length && (
          <div className="welcome">
            <p>
              {match
                ? "Paste a role to see which skills are listed and which projects demonstrate them. The comparison stays on this device."
                : "I’m Orbit. Compare projects, explore the code or ask what to cover in a technical interview."}
            </p>
          </div>
        )}
        {history.map(({ id, question, result }, index) => {
          const current = index === history.length - 1;
          return (
            <div className="turn" key={id}>
              <div className="question">{question}</div>
              <div className="reply">
                <Orbit size={18} />
                <p>{result.text}</p>
              </div>
              <div className="references">
                {result.related?.map((i) => (
                  <button
                    className="github-link"
                    key={i}
                    onClick={() =>
                      i < projects.length ? choose(i) : go("lab-" + (i - projects.length))
                    }
                  >
                    {i < projects.length ? <Box size={16} /> : <FileText size={16} />}
                    {work[i].title}
                  </button>
                ))}
                {result.links?.map((link) => (
                  <a
                    className="github-link"
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ArrowUpRight size={16} />
                    {link.label}
                  </a>
                ))}
                {result.resume && (
                  <a
                    className="github-link"
                    href={profile.resume.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <FileText size={16} />
                    View résumé
                  </a>
                )}
                {result.section && (
                  <button className="github-link" onClick={() => go(result.section!)}>
                    <ArrowUpRight size={16} />
                    {result.section === "certs" ? "Certifications" : "Go to " + result.section}
                  </button>
                )}
                {sound && current && window.speechSynthesis && !match && (
                  <button
                    className="speak"
                    aria-label={speaking ? "Stop reading" : "Read answer aloud"}
                    onClick={() => read(result.text)}
                  >
                    {speaking ? <Square size={15} /> : <Volume2 size={17} />}
                  </button>
                )}
                {native && current && !match && !result.theme && <Evidence question={question} />}
                {native && current && !match && result.text.length > 160 && (
                  <Summary text={result.text} />
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!match && (
        <div className="suggestions">
          {(
            last?.follow ??
            (last
              ? ["AI projects", "Résumé", "Switch to Mars"]
              : ["Recruiter brief", "AI projects", "Live demos", "Internships"])
          ).map((item) => (
            <button key={item} onClick={() => run(item)}>
              {item}
            </button>
          ))}
        </div>
      )}
      <form
        className="prompt"
        onSubmit={(e) => {
          e.preventDefault();
          run(query);
        }}
      >
        {match ? (
          <textarea
            rows={3}
            aria-label="Job description"
            placeholder="Paste a job description"
            maxLength={24000}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        ) : (
          <input
            value={query}
            aria-label="Portfolio question"
            maxLength={1200}
            autoComplete="off"
            placeholder={
              listening
                ? "Listening…"
                : history.length
                  ? "Ask a follow-up…"
                  : "Ask about a project or skill…"
            }
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        {!match && SpeechInput && online && (
          <button
            type="button"
            title="Use voice input"
            aria-label={listening ? "Stop listening" : "Use voice input"}
            aria-pressed={listening}
            onClick={voice}
          >
            <Mic size={19} />
          </button>
        )}
        <button
          type="submit"
          aria-label={match ? "Compare skills" : "Ask question"}
          disabled={!query.trim()}
        >
          <ArrowUp size={20} />
        </button>
      </form>
      <small role="status">
        {notice ||
          (match
            ? "Matches listed skills and common technology names."
            : SpeechInput && online
              ? "Text stays on this device. Voice may use your browser’s online service."
              : "Answers come from this portfolio and stay on this device.")}
      </small>
    </>
  );
}
// Keep frequent slider updates local so they never reconcile the 3D scene.
function MusicLevel({
  getVolume,
  setVolume,
  label,
}: Pick<Props, "getVolume" | "setVolume"> & { label: string }) {
  const [level, setLevel] = useState(getVolume);
  return (
    <label className="music-level">
      {label}
      <input
        type="range"
        min={0}
        max={100}
        aria-label={label + " volume"}
        aria-valuetext={level + "%"}
        value={level}
        onChange={(e) => {
          const next = e.currentTarget.valueAsNumber;
          setLevel(next);
          setVolume(next);
        }}
      />
      <span>{level}%</span>
    </label>
  );
}

function OfflineStatus() {
  const state = useOfflineCopy();
  const online = useOnline();
  const labels = {
    ready: "Available offline",
    reopen: "Close all portfolio tabs and reopen to finish the offline update.",
    preparing: "Preparing offline copy…",
    incomplete: "Offline copy incomplete",
    unavailable: "Offline storage unavailable",
  };
  return (
    <div className="offline-copy" role="status">
      <span data-ready={state === "ready"}>{labels[state]}</span>
      {state === "incomplete" && online && (
        <button type="button" onClick={() => void prepareOfflineCopy()}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Controls(props: Props) {
  const { close, guide, motion, toggle, theme, setTheme, sound, setSound, haptics, setHaptics } =
    props;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    if (matchMedia("(pointer:fine)").matches)
      dialog.querySelector("input")?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);
  const dismiss = () => dismissDialog(ref.current, close);
  return (
    <dialog
      ref={ref}
      className={guide ? "panel assistant" : "panel"}
      aria-labelledby="controls-label"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
    >
      <div className="panel-inner">
        <button className="dismiss" aria-label="Close" onClick={dismiss}>
          <X size={20} />
        </button>
        <h3 id="controls-label">
          <Orbit size={25} />
          {guide ? "Orbit AI" : "Settings"}
          {guide && <span className="local-label">On device</span>}
        </h3>
        {guide ? (
          <Guide {...props} />
        ) : (
          <>
            <p>Choose a theme</p>
            <div className="palettes">
              {palettes.map((t) => (
                <button key={t} aria-pressed={theme === t} onClick={() => setTheme(t)}>
                  <i />
                  {t}
                  {theme === t && <Check size={16} />}
                </button>
              ))}
            </div>
            <button className="setting" role="switch" aria-checked={motion} onClick={toggle}>
              <Activity />
              Motion <i />
            </button>
            <button
              className="setting"
              role="switch"
              aria-checked={sound}
              aria-label="Master sound"
              onClick={setSound}
            >
              {sound ? <Volume2 /> : <VolumeX />}
              <span className="track-title">
                Sound<small>Blue Hour in Orbit</small>
              </span>
              <i />
            </button>
            {props.audioError && <p role="status">Music unavailable. Tap Sound to retry.</p>}
            <MusicLevel label="Effects" getVolume={effectsLevel} setVolume={adjustEffects} />
            <MusicLevel label="Music" getVolume={props.getVolume} setVolume={props.setVolume} />
            <OfflineStatus />
            {"vibrate" in navigator && (
              <button
                className="setting"
                role="switch"
                aria-checked={haptics}
                onClick={() => setHaptics(!haptics)}
              >
                <Smartphone />
                Touch feedback <i />
              </button>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
