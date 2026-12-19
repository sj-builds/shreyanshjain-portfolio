import { useEffect, useRef, useState } from "react";
import { Mic, Volume2, X, ArrowUp } from "lucide-react";
import { answer, compare, valid, facts, type Action, type Answer, type Memory } from "@/lib/guide";
import { availability, generate, install } from "@/lib/localModel";
import { localWorker, modelState } from "@/lib/offlineModel";
import { modelCache } from "@/lib/modelStorage";
import profile from "@/data/profile.json";
import { Links } from "./Projects";
import projects from "@/data/projects.json";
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

type Props = {
  active: boolean;
  close: () => void;
  brief: number;
  sound: boolean;
  track: ReturnType<typeof import("@/lib/music").useMusic>["track"];
  act: (a: Action) => void;
  listen: (v: boolean) => void;
  read: (v: boolean) => void;
  canBack: boolean;
  chapter: string;
};
type Turn = { q: string; response: Answer };
export function Assistant({
  active,
  close,
  brief,
  sound,
  track,
  act,
  listen,
  read,
  canBack,
  chapter,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null),
    transcript = useRef<HTMLDivElement>(null);
  const [history, save] = useState<Turn[]>([]),
    [q, ask] = useState(""),
    [job, mode] = useState(false);
  const [note, notice] = useState(""),
    [extra, stream] = useState(""),
    [capability, cap] = useState("unavailable");
  const [offline, available] = useState("unsupported");
  const [consent, confirm] = useState(false),
    [pending, busy] = useState(false);
  const seen = useRef(0),
    abort = useRef<AbortController | null>(null),
    memo = useRef<Memory>({ related: [] });
  const mic = useRef<Speech | null>(null),
    voice = useRef<SpeechSynthesisUtterance | null>(null),
    storage = useRef("");
  const last = history.at(-1),
    response = last?.response;
  function stop() {
    abort.current?.abort();
    abort.current = null;
    const recorder = mic.current;
    mic.current = null;
    recorder?.abort();
    if (voice.current) {
      voice.current = null;
      window.speechSynthesis?.cancel();
    }
    track.current?.duck(false);
    listen(false);
    read(false);
    busy(false);
    notice("");
    stream("");
  }
  function move(a: Action) {
    if (!valid(a)) return;
    if (a.type === "back" && !canBack) {
      notice("No previous stop in this conversation yet.");
      return;
    }
    stop();
    ref.current?.close();
    act(a);
    if (a.type === "pause" || a.type === "theme" || a.type === "resume") close();
  }
  function send(value: string, match = job) {
    const text = value.trim();
    if (!text) return;
    stop();
    confirm(false);
    const context = memo.current;
    if (
      !context.related.length &&
      projects.some((p) => p.id === chapter) &&
      /this project|this case/i.test(text)
    )
      context.related = [chapter];
    const result = match ? compare(text) : answer(text, context);
    if (result.related.length) context.related = result.related;
    if (result.action?.type === "back" && context.trail?.length)
      context.related = [context.trail.pop()!];
    else if (result.action && "id" in result.action)
      context.trail = [...(context.trail ?? []).slice(-7), chapter];
    context.interview = result.interview;
    save((prev) => [...prev.slice(-23), { q: text, response: result }]);
    ask("");
    if (result.action) move(result.action);
  }
  useEffect(() => {
    const dialog = ref.current!;
    if (!active) {
      dialog.close();
      return;
    }
    dialog.showModal();
    let disposed = false;
    void modelState().then((s) => {
      if (!disposed) available(s);
    });
    void availability().then((s) => {
      if (!disposed) cap(s);
    });
    void navigator.storage
      ?.estimate?.()
      .then((s) => {
        storage.current = s.quota
          ? Math.floor((s.quota - (s.usage ?? 0)) / 1e9) + " GB origin storage available. "
          : "";
      })
      .catch(() => {});
    if (brief !== seen.current) {
      seen.current = brief;
      send("Recruiter brief", false);
    } else if (matchMedia("(pointer:fine)").matches)
      dialog.querySelector("textarea")?.focus({ preventScroll: true });
    const hide = () => {
      if (document.hidden) stop();
    };
    window.addEventListener("visibilitychange", hide);
    return () => {
      disposed = true;
      window.removeEventListener("visibilitychange", hide);
      dialog.close();
      stop();
    };
    // The dialog keeps its transcript mounted while navigating the tour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, brief]);
  useEffect(() => {
    const el = transcript.current;
    if (el && active) el.scrollTop = el.scrollHeight;
  }, [history, active, note, extra]);
  function speak() {
    stop();
    if (!sound || !response || !window.speechSynthesis) {
      notice("Enable sound and use a browser with speech playback.");
      return;
    }
    const line = (voice.current = new SpeechSynthesisUtterance(response.text));
    line.lang = /[\u0900-\u097f]/.test(response.text) ? "hi-IN" : "en-IN";
    line.onend = line.onerror = () => {
      if (voice.current === line) {
        voice.current = null;
        read(false);
        track.current?.duck(false);
      }
    };
    track.current?.duck(true);
    read(true);
    speechSynthesis.speak(line);
  }
  function dictate() {
    stop();
    if (!SpeechInput) {
      notice("Speech input is unavailable. You can type instead.");
      return;
    }
    const rec = (mic.current = new SpeechInput());
    rec.lang = navigator.language;
    rec.onresult = (e) => {
      if (mic.current === rec) ask(e.results[0][0].transcript);
    };
    rec.onend = () => {
      if (mic.current === rec) {
        mic.current = null;
        listen(false);
        track.current?.duck(false);
      }
    };
    rec.onerror = () => {
      if (mic.current === rec) {
        notice("Microphone unavailable. Type instead.");
        rec.onend();
      }
    };
    try {
      track.current?.duck(true);
      listen(true);
      rec.start();
    } catch {
      rec.onerror();
    }
  }
  async function runModel(provider: "device" | "remote" | "install") {
    if (!response) return;
    stop();
    confirm(false);
    busy(true);
    const controller = (abort.current = new AbortController());
    const timer = setTimeout(() => controller.abort(), provider === "install" ? 300000 : 15000);
    try {
      if (provider === "install") {
        await install(controller.signal, (n) => {
          if (!controller.signal.aborted) notice("Browser download · " + n + "%");
        });
        if (abort.current === controller) cap(await availability());
        return;
      }
      const ok = await generate(response.text, response.links, provider, controller.signal, (s) => {
        if (abort.current === controller) stream(s);
      });
      if (abort.current === controller) {
        if (!ok) stream("");
        notice(
          ok
            ? provider === "device"
              ? "Browser model"
              : "Remote model"
            : "Model unavailable. The local answer remains above.",
        );
      }
    } catch {
      if (abort.current === controller) notice("Unavailable. Local answers still work.");
    } finally {
      clearTimeout(timer);
      if (abort.current === controller) {
        abort.current = null;
        busy(false);
      }
    }
  }
  async function optional(task: "download" | "explain" | "delete") {
    if (task !== "delete" && (!response || response.localOnly)) return;
    stop();
    confirm(false);
    busy(true);
    const control = (abort.current = new AbortController());
    const timer = setTimeout(() => control.abort(), task === "download" ? 300000 : 45000);
    try {
      if (task === "delete") {
        await caches.delete(modelCache);
      } else if (task === "download") {
        await localWorker({ task }, control.signal, notice);
      } else {
        if (!response) return;
        const choices = response.links
          .flatMap((id) => {
            const fact = facts.find((f) => f.id === id);
            if (!fact) return [];
            return fact.text
              .split(/(?<=[.!?])\s+/)
              .filter((t) => t.length > 18 && t.length < 190 && !response.text.includes(t))
              .map((t) => fact.title + " · " + t);
          })
          .slice(0, 6);
        if (!choices.length) {
          notice("The answer already includes the relevant details.");
          return;
        }
        notice("SmolLM2 is selecting a source detail on this device…");
        await localWorker({ task, topic: response.text, choices }, control.signal, stream);
      }
      if (abort.current === control) {
        notice(
          task === "delete"
            ? "Local model deleted."
            : task === "download"
              ? "Local model ready."
              : "Source detail selected by SmolLM2 on this device",
        );
      }
    } catch {
      if (abort.current === control) {
        stream("");
        notice(
          "Local model unavailable. Check your connection or storage. Local search still works.",
        );
      }
    } finally {
      clearTimeout(timer);
      const state = await modelState();
      if (abort.current === control) {
        available(state);
        abort.current = null;
        busy(false);
      }
    }
  }
  function reset() {
    stop();
    ask("");
    save([]);
    memo.current = { related: [] };
    confirm(false);
    mode(false);
  }
  return (
    <dialog
      ref={ref}
      className="orbit-chat"
      aria-label="Ask Orbit"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="chat-inside">
        <div className="chat-title">
          <strong>Ask Orbit</strong>
          <small>Local search · in memory</small>
          <button aria-label="Close Orbit" onClick={close}>
            <X />
          </button>
        </div>
        <div className="transcript" ref={transcript}>
          {offline === "ready" && (!response?.links.length || response.localOnly) && (
            <button disabled={pending} onClick={() => void optional("delete")}>
              Delete local model
            </button>
          )}
          {!last && (
            <>
              <h3>What would you like to explore?</h3>
              {[
                "Recruiter brief",
                "Show the projects",
                "Compare LokSrijan and EcoTwin",
                "Which projects have a public link?",
              ].map((t) => (
                <button key={t} onClick={() => send(t, false)}>
                  {t}
                </button>
              ))}
            </>
          )}
          {history.map(({ q: question, response: a }, i) => (
            <article key={i}>
              <small>{question}</small>
              <p aria-live={i === history.length - 1 ? "polite" : "off"}>{a.text}</p>
              {a.destinations?.map((id) => {
                const p = projects.find((item) => item.id === id);
                return p && (p.demo || p.repo) ? (
                  <div key={id} className="destinations">
                    <strong>{p.title}</strong>
                    <Links p={p} />
                  </div>
                ) : null;
              })}
              <div className="references">
                {a.links.map((k) => {
                  const f = facts.find((s) => s.id === k);
                  return (
                    f && (
                      <a
                        key={k}
                        href={f.evidence}
                        target={f.evidence.startsWith("https") ? "_blank" : undefined}
                        rel="noreferrer"
                        onClick={() => {
                          if (f.evidence.startsWith("#")) close();
                        }}
                      >
                        {f.title} ↗
                      </a>
                    )
                  );
                })}
                {a.pdf && (
                  <a target="_blank" href={profile.resume.url} rel="noreferrer">
                    Résumé PDF ↗
                  </a>
                )}
                {a.contact && (
                  <button onClick={() => move({ type: "go", id: "contact" })}>Contact</button>
                )}
                {a.offer && <button onClick={() => move(a.offer!)}>Show me →</button>}
                {a.choices &&
                  projects.map((p) => (
                    <button key={p.id} onClick={() => send("Show " + p.title, false)}>
                      {p.title}
                    </button>
                  ))}
              </div>
            </article>
          ))}
          {response && !response.localOnly && (
            <div className="chat-tools">
              <button onClick={speak}>
                <Volume2 size={16} />
                Read aloud
              </button>
              {response.links.length > 0 && (
                <>
                  {capability === "available" && (
                    <button onClick={() => void runModel("device")}>Explain on device</button>
                  )}
                  {capability === "downloadable" && (
                    <details>
                      <summary>Browser model</summary>
                      <p>
                        {storage.current}May need several GB. Your browser controls the shared
                        model’s size, storage and removal. Stop cancels this request.
                      </p>
                      <button onClick={() => void runModel("install")}>Download via browser</button>
                    </details>
                  )}
                  {offline === "ready" ? (
                    <>
                      <button disabled={pending} onClick={() => void optional("explain")}>
                        Find a detail offline
                      </button>
                      <button disabled={pending} onClick={() => void optional("delete")}>
                        Delete local model
                      </button>
                    </>
                  ) : (
                    offline === "optional" &&
                    capability !== "available" && (
                      <details>
                        <summary>Optional offline model</summary>
                        <p>
                          {storage.current}SmolLM2 selects supporting details in a local worker.
                          Download 106 MB from Hugging Face and a 10 MB engine from this site. Your
                          chat stays here. Stop cancels the download. Delete the model here anytime.
                        </p>
                        <button disabled={pending} onClick={() => void optional("download")}>
                          Download SmolLM2
                        </button>
                      </details>
                    )
                  )}
                  {import.meta.env.VITE_ORBIT_REMOTE === "on" &&
                    (consent ? (
                      <>
                        <p>
                          Send the selected public portfolio facts to the configured AI service for
                          a summary? Your question stays here.
                        </p>
                        <button onClick={() => void runModel("remote")}>Allow once</button>
                        <button onClick={() => confirm(false)}>Stay local</button>
                      </>
                    ) : (
                      <button onClick={() => confirm(true)}>Remote explanation</button>
                    ))}
                </>
              )}
            </div>
          )}
          {(note || pending) && <small role="status">{note || "Working…"}</small>}
          {extra && <p>{extra}</p>}
        </div>
        <div className="chat-tools">
          <button
            aria-pressed={job}
            onClick={() => {
              mode(!job);
              ask("");
            }}
          >
            Match a job
          </button>
          {last && <button onClick={() => send(last.q, !!response?.localOnly)}>Retry</button>}
          {canBack && <button onClick={() => move({ type: "back" })}>Return</button>}
          <button onClick={stop}>Stop</button>
          <button onClick={reset}>Clear</button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(q);
          }}
        >
          <textarea
            aria-label={job ? "Job description" : "Ask a question"}
            placeholder={
              job ? "Paste job requirements for a local comparison" : "Ask or direct the tour…"
            }
            value={q}
            maxLength={4500}
            onChange={(e) => ask(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(q);
              }
            }}
          />
          {!job && (
            <button type="button" aria-label="Dictate one question" onClick={dictate}>
              <Mic size={18} />
            </button>
          )}
          <button className="mint" aria-label="Ask" disabled={!q.trim()}>
            <ArrowUp size={19} />
          </button>
        </form>
        <small>
          {job
            ? "Job matching stays in this tab."
            : "Browser speech services may process audio or spoken text online. Review dictation before sending."}
        </small>
      </div>
    </dialog>
  );
}
