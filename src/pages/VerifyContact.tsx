import { useEffect, useState, useRef, useCallback } from "react";
import {
  startAuthentication,
  startRegistration,
  browserSupportsWebAuthn,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import { ShieldCheck, KeyRound } from "lucide-react";
type Review = { draft: { name: string; email: string; message: string } } & (
  | { step: "enroll"; options: PublicKeyCredentialCreationOptionsJSON }
  | { step: "email" }
  | { step: "confirm"; options: PublicKeyCredentialRequestOptionsJSON }
);
function currentToken() {
  const params = new URLSearchParams(location.hash.slice(1));
  return params.get("token") ?? new URLSearchParams(location.search).get("token");
}
export function VerifyContact() {
  const [token] = useState(currentToken);
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [done, setDone] = useState(false);
  const started = useRef(false);
  const processStep = useCallback(
    async (info: Review | null) => {
      if (busy) return;
      setBusy(true);
      setNotice("");
      async function api(step: string, proof?: unknown) {
        const response = await fetch("/api/verify-contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, step, proof }),
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(24000),
        });
        if (!response.ok) throw new Error(String(response.status));
        const data = await response.json();
        if (data.success !== true) throw new Error();
        return data;
      }
      try {
        if (info) {
          const proof =
            info.step === "email"
              ? undefined
              : info.step === "enroll"
                ? await startRegistration({ optionsJSON: info.options })
                : await startAuthentication({ optionsJSON: info.options });
          const result = await api(info.step, proof);
          if (result.step === "delivered") {
            setDone(true);
            setReview(null);
            return;
          }
          if (result.step !== "registered") throw new Error();
          setNotice("Passkey created. Approve this message to finish.");
        }
        const data = await api("review");
        setReview(data);
      } catch (e) {
        setReview(null);
        const code = e instanceof Error ? e.message : "";
        setNotice(
          code === "410"
            ? "That link has expired or was already used. Check your email before sending a new message."
            : code === "429"
              ? "Too many attempts. Wait a few minutes and request a new link."
              : "Approval did not complete. Reopen the email link and try again.",
        );
      } finally {
        setBusy(false);
      }
    },
    [busy, token],
  );
  useEffect(() => {
    history.replaceState(null, "", location.pathname);
    if (started.current) return;
    started.current = true;
    if (token) void processStep(null);
  }, [token, processStep]);
  const blocked = !token || (review && review.step !== "email" && !browserSupportsWebAuthn());
  return (
    <main className="verify-page">
      <section className="panel">
        <div className="panel-inner">
          <h3>
            <ShieldCheck />
            {done ? "Message received" : "Confirm your message"}
          </h3>
          {done ? (
            <p>Your message is in Shreyansh’s verified inbox.</p>
          ) : blocked ? (
            <p>
              {!token
                ? "Open the original link from your verification email."
                : "Open the email link in a browser with passkey support."}
            </p>
          ) : (
            <>
              {review && (
                <>
                  <p>
                    From {review.draft.name} · {review.draft.email}
                  </p>
                  <blockquote>{review.draft.message}</blockquote>
                  <p>
                    {review.step === "email"
                      ? "Confirm to send this message."
                      : review.step === "enroll"
                        ? "Create a passkey for this email address. You’ll use it to confirm this and future messages."
                        : "Use your device’s passkey prompt to confirm and send this message."}{" "}
                    Only approve a message you wrote.
                  </p>
                </>
              )}
              {notice && <p role="status">{notice}</p>}
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => void processStep(review)}
              >
                <KeyRound size={18} />
                {busy
                  ? "Checking…"
                  : review?.step === "enroll"
                    ? "Create passkey"
                    : review
                      ? "Confirm and send"
                      : "Review again"}
              </button>
            </>
          )}
          <a className="github-link" href="/">
            Back to portfolio
          </a>
        </div>
      </section>
    </main>
  );
}
