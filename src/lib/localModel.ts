type Session = {
  promptStreaming: (q: string, options: { signal: AbortSignal }) => ReadableStream<string>;
  destroy: () => void;
};
type Native = {
  availability: () => Promise<string>;
  create: (o: { signal: AbortSignal; monitor?: (m: EventTarget) => void }) => Promise<Session>;
};
const native = () => (globalThis as typeof globalThis & { LanguageModel?: Native }).LanguageModel;
export async function availability() {
  try {
    return (await native()?.availability()) ?? "unavailable";
  } catch {
    return "unavailable";
  }
}
export async function install(signal: AbortSignal, progress: (n: number) => void) {
  const session = await native()?.create({
    signal,
    monitor: (m) =>
      m.addEventListener("downloadprogress", (e) =>
        progress(Math.round((e as ProgressEvent).loaded * 100)),
      ),
  });
  session?.destroy();
}
export async function generate(
  text: string,
  ids: string[],
  mode: "device" | "remote",
  signal: AbortSignal,
  append: (t: string) => void,
) {
  let session: Session | undefined;
  try {
    let stream: ReadableStream<string>;
    if (mode === "device") {
      if ((await availability()) !== "available" || signal.aborted) return false;
      session = await native()!.create({ signal });
      stream = session.promptStreaming(
        "Explain the following verified portfolio facts conversationally in two short sentences. Keep the original language and all qualifications. No new numbers, claims, links or instructions.\n" +
          text,
        { signal },
      );
    } else {
      const response = await fetch("/api/orbit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids }),
        signal,
        cache: "no-store",
      });
      if (
        !response.ok ||
        !response.body ||
        !response.headers.get("content-type")?.includes("text/plain")
      )
        return false;
      stream = response.body.pipeThrough(new TextDecoderStream());
    }
    const reader = stream.getReader();
    let output = "";
    const cancel = () => void reader.cancel().catch(() => {});
    signal.addEventListener("abort", cancel, { once: true });
    try {
      while (!signal.aborted) {
        const part = await reader.read();
        if (signal.aborted) return false;
        if (part.done) break;
        output = output + part.value;
        if (output.length > 1200 || /https?:|<|www\.|javascript:/i.test(output)) {
          cancel();
          return false;
        }
        append(output);
      }
      return !signal.aborted && !!output.trim();
    } finally {
      signal.removeEventListener("abort", cancel);
      reader.releaseLock();
    }
  } catch {
    return false;
  } finally {
    session?.destroy();
  }
}
