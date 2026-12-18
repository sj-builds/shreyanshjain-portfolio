import { modelKey, modelCache } from "./modelStorage";
export async function modelState() {
  try {
    if (
      !isSecureContext ||
      !globalThis.caches ||
      !globalThis.Worker ||
      !globalThis.WebAssembly ||
      !globalThis.crypto?.subtle
    )
      return "unsupported";
    if (await caches.match(modelKey, { cacheName: modelCache })) return "ready";
    const s = await navigator.storage?.estimate?.();
    const ram = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    return (ram && ram < 4) || (s?.quota && s.quota - (s.usage ?? 0) < 125000000)
      ? "unsupported"
      : "optional";
  } catch {
    return "unsupported";
  }
}

export function localWorker(
  input: { task: "download" } | { task: "explain"; topic: string; choices: string[] },
  signal: AbortSignal,
  update: (text: string) => void,
) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./inferenceWorker.ts", import.meta.url), { type: "module" });
    const close = () => {
      signal.removeEventListener("abort", cancel);
      worker.terminate();
    };
    const cancel = () => {
      close();
      reject(new Error("Offline model interrupted"));
    };
    signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = worker.onmessageerror = cancel;
    worker.onmessage = ({ data }) => {
      if (data.error) return cancel();
      if (data.done) {
        close();
        resolve();
        return;
      }
      if (typeof data.text === "string") update(data.text);
    };
    worker.postMessage(input);
  });
}
