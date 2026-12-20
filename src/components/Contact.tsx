import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Check,
  Copy,
  Mail,
  ShieldCheck,
  Send,
  UserRound,
  ArrowRight,
  LoaderCircle,
  CircleCheck,
  ArrowLeft,
} from "lucide-react";
import { AmbientSky } from "./AmbientSky";
import profile from "@/data/profile.json";
import { contactEndpoint } from "@/lib/contactMode";
import { useOnline } from "@/lib/offline";
import { earthImage } from "@/lib/artwork";
import { playCue } from "@/lib/effects";

type Challenge = { id: string; email: string; message: string; expires: number; resend: number };

export function Contact() {
  const online = useOnline();
  const [copied, setCopied] = useState("");
  const [challenge, setChallenge] = useState<Challenge>();
  const [code, setCode] = useState("");
  const [now, setNow] = useState(Date.now);
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState(false);
  const [busy, setBusy] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [messageLength, setMessageLength] = useState(0);
  const [delivered, setDelivered] = useState(false);

  const form = useRef<HTMLFormElement>(null);
  const [interactive, setInteractive] = useState(false);
  useEffect(() => setInteractive(true), []);
  const input = useRef<HTMLInputElement>(null);
  const active = useRef(false);
  const status = useRef<HTMLParagraphElement>(null);
  const checked = useRef(false);
  const preflightRevision = useRef(0);
  const seconds = (end: number) => Math.max(0, Math.ceil((end - now) / 1000));
  const left = challenge ? seconds(challenge.expires) : 0;
  const wait = challenge ? seconds(challenge.resend) : 0;
  useEffect(() => {
    if (!challenge) return;
    input.current?.focus();
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [challenge]);
  useEffect(() => {
    if (!online) {
      preflightRevision.current++;
      checked.current = false;
      setUnavailable(false);
    }
  }, [online]);
  useEffect(() => {
    if (!delivered) return;
    const frame = requestAnimationFrame(() => {
      form.current?.querySelector<HTMLElement>(".signal-again")?.focus({ preventScroll: true });
      status.current?.scrollIntoView({ block: "center", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [delivered]);
  // Some mobile browsers leave the document height unchanged when the keyboard opens.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let frame = 0;
    function revealField() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (
          !viewport ||
          viewport.scale !== 1 ||
          !(field instanceof HTMLElement) ||
          !form.current?.contains(field) ||
          !field.matches("input,textarea")
        )
          return;
        const rect = field.getBoundingClientRect();
        const bottom = viewport.offsetTop + viewport.height - 12;
        const top = viewport.offsetTop + 12;
        if (rect.bottom > bottom && rect.height < bottom - top)
          window.scrollBy({ top: rect.bottom - bottom, behavior: "instant" });
        else if (rect.top < top) window.scrollBy({ top: rect.top - top, behavior: "instant" });
      });
    }
    viewport.addEventListener("resize", revealField);
    return () => {
      viewport.removeEventListener("resize", revealField);
      cancelAnimationFrame(frame);
    };
  }, []);
  // Keep the recovery actions visible on compact screens.
  useEffect(() => {
    if (!failure || !notice) return;
    const frame = requestAnimationFrame(() => {
      const el = status.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewport = window.visualViewport;
      const edge = viewport ? viewport.offsetTop + viewport.height : innerHeight;
      const needed = rect.bottom + (challenge ? 14 : 70) - edge;
      if (needed > 0) window.scrollBy({ top: Math.ceil(needed), behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [failure, notice, challenge]);
  async function preflight() {
    if (!online || checked.current) return;
    checked.current = true;
    const revision = preflightRevision.current;
    try {
      const response = await fetch(contactEndpoint, {
        cache: "no-store",
        signal: AbortSignal.timeout(13000),
      });
      const status = await response.json();
      if (revision === preflightRevision.current)
        setUnavailable(!response.ok || status.ready !== true);
    } catch {
      if (revision === preflightRevision.current) setUnavailable(true);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(profile.email);
      playCue("copied");
      setCopied("Copied");
    } catch {
      setCopied("Select the address to copy it.");
    }
    window.setTimeout(() => setCopied(""), 2600);
  }
  function draft() {
    const fields = new FormData(form.current!);
    const field = (key: string) => String(fields.get(key) ?? "").trim();
    return {
      name: field("name"),
      email: field("email").toLowerCase(),
      message: field("message"),
      honeypot: field("website"),
    };
  }
  async function copyDraft() {
    const data = draft();
    try {
      await navigator.clipboard.writeText(
        [data.message, data.name, data.email].filter(Boolean).join("\n"),
      );
      setNotice("Draft copied.");
    } catch {
      setNotice("Select the text in your draft to copy it.");
    }
  }
  function email() {
    const data = draft();
    location.href =
      "mailto:" +
      profile.email +
      "?subject=Portfolio%20enquiry&body=" +
      encodeURIComponent(data.message + "\n\n" + data.name + "\n" + data.email);
    setNotice(
      "Send the draft in your email app. If it didn’t open, copy my address to email me directly.",
    );
    setFailure(false);
  }
  function edit() {
    setDelivered(false);
    setChallenge(undefined);
    setCode("");
    setNotice("");
    setFailure(false);
    requestAnimationFrame(() =>
      form.current?.querySelector<HTMLInputElement>('[name="email"]')?.focus(),
    );
  }
  async function send(step: "request" | "resend" | "verify") {
    if (!online || active.current) return;
    const data = draft();
    if (data.name.length < 2 || data.message.length < 10) {
      playCue("retry");
      setFailure(true);
      setNotice("Enter at least two characters for your name and ten for your message.");
      return;
    }
    // A late health check must never override an actual submission result.
    preflightRevision.current++;
    active.current = true;

    setBusy(step);
    setNotice("");
    setFailure(false);
    try {
      const res = await fetch(contactEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          step === "request"
            ? { step, ...data }
            : { step, id: challenge?.id, code: step === "verify" ? code : undefined },
        ),
        signal: AbortSignal.timeout(27000),
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        setFailure(true);
        playCue("retry");
        if (result.error === "WRONG_CODE") {
          setCode("");
          input.current?.focus();
          setNotice(
            "That code didn’t match. " +
              result.remaining +
              " " +
              (result.remaining === 1 ? "try" : "tries") +
              " left.",
          );
        } else if (res.status === 410) {
          edit();
          setFailure(true);
          setNotice(
            "That code has expired or was already used. Request a fresh code if you still need to send your message.",
          );
        } else if (result.error === "COOLDOWN")
          setNotice("Please wait a minute before requesting another code.");
        else if (res.status === 429)
          setNotice("Too many attempts. Try again in 15 minutes or email me directly.");
        else if (result.error === "INVALID_INPUT")
          setNotice("Please check your name, email and message.");
        else throw new Error("Unavailable");
        return;
      }
      setUnavailable(false);
      if (result.step === "code" && result.id) {
        playCue("code-ready");
        const t = Date.now();
        setNow(t);
        setCode("");
        setChallenge({
          id: result.id,
          email: data.email,
          message: data.message,
          expires: t + result.expiresIn * 1000,
          resend: t + result.resendIn * 1000,
        });
        setNotice(
          step === "resend"
            ? "I’ve sent a new code. Only the latest code will work."
            : "Look for an email from Shreyansh Jain. Enter the code here to send your message.",
        );
      } else if (result.step === "passkey" && /^[0-9a-f]{64}$/.test(result.token)) {
        location.assign("/verify-contact#token=" + result.token);
      } else if (result.step === "delivered") {
        setChallenge(undefined);
        setCode("");
        form.current?.reset();
        setMessageLength(0);
        setDelivered(true);
        playCue("delivered");
        setNotice("Thanks for reaching out. I’ve received your message and will reply by email.");
      } else throw new Error("Unexpected reply");
    } catch {
      setFailure(true);
      playCue("retry");
      setUnavailable(true);
      setNotice(
        step === "verify"
          ? "I couldn’t confirm delivery. Your draft is still here."
          : "Code delivery is unavailable right now. Your draft is still here.",
      );
    } finally {
      active.current = false;
      setBusy("");
    }
  }
  const feedback = (
    <p
      id="delivery-status"
      ref={status}
      role="status"
      className={"response " + (failure ? "failed" : "")}
    >
      {!online && challenge
        ? "You’re offline. Reconnect to verify your code or request a new one."
        : notice ||
          (unavailable && !busy
            ? "Verification is temporarily unavailable. You can still send your draft by email."
            : "")}
    </p>
  );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (challenge && (!left || code.length !== 6)) return;
    void send(challenge ? "verify" : "request");
  }
  return (
    <section id="contact" className="band" aria-labelledby="contact-title">
      <div className="contact-horizon" aria-hidden="true">
        <img {...earthImage} decoding="async" loading="lazy" />
      </div>
      <AmbientSky />
      <div className="wrap block-section split contact-copy">
        <div className="contact-text">
          <h2 id="contact-title" tabIndex={-1}>
            Let’s talk<span id="contact-period">.</span>
          </h2>
          <p className="lead">
            I’m open to software engineering internships and collaborations on web apps, AI tools
            and application security.
          </p>

          <div className="address">
            <a href={"mailto:" + profile.email}>{profile.email}</a>
            <button onClick={copy} aria-label="Copy email address" title="Copy email">
              {copied === "Copied" ? <Check size={18} /> : <Copy size={18} />}
            </button>
          </div>
          <span className="copy-feedback" role="status">
            {copied}
          </span>
        </div>
        <form
          inert={!interactive}
          method="post"
          ref={form}
          onSubmit={submit}
          className="signal-form"

          onFocus={(event) => {
            if (event.target.matches("input, textarea")) {
              void preflight();
            }
          }}
          aria-label={
            delivered ? "Message sent" : challenge ? "Verify your email" : "Send a message"
          }
          aria-busy={!!busy}
        >
          <div className="signal-sky">
            <div
              className="signal-caption"
              key={delivered ? "sent" : challenge ? "verify" : "draft"}
            >
              <div className="signal-step">
                <span aria-hidden="true" />
                {delivered ? "Email verified" : challenge ? "Step 02 / 02" : "Step 01 / 02"}
              </div>
              <h3>
                {delivered ? "Message sent" : challenge ? "Verify your email" : "New message"}
              </h3>
            </div>
          </div>
          <div hidden={!!challenge || delivered} className="signal-stage">
            <div className="pair">
              <label>
                Your name
                <span className="signal-field">
                  <UserRound aria-hidden="true" size={17} />
                  <input
                    required
                    readOnly={!!busy}
                    name="name"
                    placeholder="Alex Chen"
                    autoComplete="name"
                    minLength={2}
                    maxLength={80}
                  />
                </span>
              </label>
              <label>
                Your email
                <span className="signal-field">
                  <Mail aria-hidden="true" size={17} />
                  <input
                    required
                    readOnly={!!busy}
                    name="email"
                    type="email"
                    placeholder="you@email.com"
                    autoComplete="email"
                    maxLength={120}
                  />
                </span>
              </label>
            </div>
            <label className="trap" aria-hidden="true">
              Website
              <input name="website" autoComplete="off" tabIndex={-1} />
            </label>
            <label>
              Message
              <span className="signal-count" aria-hidden="true">
                {messageLength} / 3000
              </span>
              <textarea
                required
                readOnly={!!busy}
                rows={4}
                name="message"
                minLength={10}
                maxLength={3000}
                onInput={(event) => setMessageLength(event.currentTarget.value.length)}
                placeholder="What are you working on?"
              />
            </label>
            <div className="submit-line">
              {!online && !busy ? (
                <button
                  className="btn primary"
                  type="button"
                  onClick={copyDraft}
                  disabled={!messageLength}
                >
                  <Copy size={17} /> Copy draft
                </button>
              ) : (
                <button disabled={!!busy} className="btn primary" type="submit">
                  {busy ? <LoaderCircle className="signal-spin" size={18} /> : <Send size={17} />}
                  {busy ? "Sending code…" : "Send verification code"}
                  {!busy && <ArrowRight size={18} aria-hidden="true" />}
                </button>
              )}
              <small>
                <ShieldCheck size={16} aria-hidden="true" />
                {online
                  ? "Verify your email with a six-digit code before sending."
                  : "You’re offline. Keep this page open to verify and send when you reconnect."}
              </small>
            </div>
          </div>
          {challenge && (
            <div className="code-entry signal-stage">
              <p>
                We sent a six-digit code to <strong>{challenge.email}</strong>.
              </p>
              <details>
                <summary>Review your message</summary>
                <p>{challenge.message}</p>
              </details>
              <label>
                Verification code
                <span className="signal-digits">
                  <span aria-hidden="true">
                    {Array.from({ length: 6 }, (_, i) => (
                      <i key={i} data-filled={i < code.length} />
                    ))}
                  </span>
                  <input
                    ref={input}
                    name="otp"
                    aria-describedby="delivery-status"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    type="text"
                    required
                    pattern="[0-9]{6}"
                    placeholder="000000"
                    readOnly={!!busy}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                </span>
              </label>
              {feedback}
              <div className="submit-line">
                <button
                  disabled={!online || !!busy || !left || code.length !== 6}
                  className="btn primary"
                  type="submit"
                >
                  {busy === "verify" ? (
                    <LoaderCircle className="signal-spin" size={18} />
                  ) : (
                    <ShieldCheck size={18} />
                  )}
                  {busy === "verify" ? "Verifying…" : "Verify and send"}
                </button>
                <small>
                  {left
                    ? "Expires in " +
                      Math.floor(left / 60) +
                      ":" +
                      String(left % 60).padStart(2, "0")
                    : "Code expired. Edit your draft to start again."}
                </small>
              </div>
              <div className="code-options">
                <button type="button" disabled={!!busy} onClick={edit}>
                  <ArrowLeft size={15} aria-hidden="true" /> Edit draft
                </button>
                {left > 0 && (
                  <button
                    type="button"
                    disabled={!online || !!busy || !!wait}
                    onClick={() => void send("resend")}
                  >
                    {busy === "resend"
                      ? "Sending…"
                      : wait
                        ? "Resend in " + wait + "s"
                        : "Resend code"}
                  </button>
                )}
              </div>
            </div>
          )}
          {delivered && (
            <div className="signal-success" aria-hidden="true">
              <CircleCheck size={54} strokeWidth={1.35} />
            </div>
          )}
          {!challenge && feedback}
          {delivered && (
            <button className="signal-again btn" type="button" onClick={edit}>
              Write another message
            </button>
          )}
          {online && (unavailable || failure) && (
            <button className="mail-backup" type="button" disabled={!!busy} onClick={email}>
              <Mail size={16} /> Open draft in email app
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
