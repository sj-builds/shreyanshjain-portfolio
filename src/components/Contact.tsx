import { useState } from "react";
import type { FormEvent } from "react";
import { Check, Copy, Mail } from "lucide-react";
import profile from "@/data/profile.json";

import { emailOnly } from "@/lib/contactMode";
export function Contact() {
  const [copied, setCopied] = useState("");
  const [state, setState] = useState<"idle" | "pending" | "sent" | "failed">("idle");
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied("Copied");
    } catch {
      setCopied("Select the address to copy it.");
    }
    window.setTimeout(() => setCopied(""), 2600);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "pending") return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const field = (key: string) => String(fields.get(key) ?? "").trim();
    const payload = {
      name: field("name"),
      email: field("email").toLowerCase(),
      subject: "Portfolio enquiry",
      message: field("message"),
      honeypot: field("website"),
    };
    if (payload.name.length < 2 || payload.message.length < 10) {
      setState("failed");
      setMessage("Enter at least two characters for your name and ten for your message.");
      return;
    }
    if (emailOnly) {
      const body = payload.message + "\n\n" + payload.name + "\n" + payload.email;
      location.href =
        "mailto:" +
        profile.email +
        "?subject=" +
        encodeURIComponent(payload.subject) +
        "&body=" +
        encodeURIComponent(body);
      setMessage(
        "Send the draft in your email app. If it didn’t open, copy my address and send your message directly.",
      );
      return;
    }
    setState("pending");
    setMessage("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(18000),
      });
      if (res.status === 429) {
        setState("failed");
        setMessage("Too many requests. Try again later.");
        return;
      }
      if (!res.ok || !(await res.json()).success) throw new Error("Delivery unavailable");
      setState("sent");
      setMessage(
        "Open the link in your inbox within 30 minutes, then review and confirm your message.",
      );
      form.reset();
    } catch {
      setState("failed");
      setMessage(
        "Your message couldn’t be submitted. Your draft is still here. Try again or email me directly.",
      );
    }
  }
  return (
    <section id="contact" className="band" aria-labelledby="contact-title">
      <div className="wrap block-section split">
        <div className="reveal">
          <h2 id="contact-title">
            Let’s talk<span>.</span>
          </h2>
          <p className="lead">
            I’m open to software engineering internships and collaborations on web apps, AI tools
            and application security.
          </p>
          {!emailOnly && (
            <p>
              Check your inbox for a link to review and send your message. Or email me directly.
            </p>
          )}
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
        <form onSubmit={submit} className="reveal">
          <div className="pair">
            <label>
              Your name
              <input required name="name" autoComplete="name" minLength={2} maxLength={80} />
            </label>
            <label>
              Your email
              <input required name="email" type="email" autoComplete="email" maxLength={120} />
            </label>
          </div>
          <label className="trap" aria-hidden="true">
            Website
            <input name="website" autoComplete="off" tabIndex={-1} />
          </label>
          <label>
            Message
            <textarea
              required
              rows={4}
              name="message"
              minLength={10}
              maxLength={emailOnly ? 1000 : 3000}
              placeholder="What are you working on?"
            />
          </label>
          <div className="submit-line">
            <button disabled={state === "pending"} className="btn primary" type="submit">
              <Mail size={18} />
              {emailOnly ? "Create email draft" : state === "pending" ? "Sending…" : "Verify email"}
            </button>
            <small>
              {emailOnly ? "Opens your email app." : "Confirm by email within 30 minutes."}
            </small>
          </div>
          <p role="status" className={"response " + state}>
            {message}
          </p>
        </form>
      </div>
    </section>
  );
}
