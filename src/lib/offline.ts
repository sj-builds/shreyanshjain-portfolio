import { useSyncExternalStore } from "react";

function subscribe(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}
export function useOnline() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine !== false,
    () => true,
  );
}

type CopyState = "preparing" | "ready" | "incomplete" | "unavailable" | "reopen";
let state: CopyState = "preparing";
const listeners = new Set<() => void>();
function update(value: CopyState) {
  state = value;
  listeners.forEach((listener) => listener());
}
export function useOfflineCopy() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => state,
    () => state,
  );
}

// Let open tabs finish on their current version. An older worker may not
// understand status messages, so also track the browser's update lifecycle.
let observed: ServiceWorkerRegistration | undefined;
function watchUpdate(registration: ServiceWorkerRegistration) {
  if (observed === registration) return;
  observed = registration;
  const track = () => {
    const worker = registration.installing;
    if (!worker) return;
    update("preparing");
    worker.addEventListener("statechange", () => {
      if (worker.state === "redundant" && registration.active !== worker) update("incomplete");
      if (worker.state === "installed" && registration.active) update("reopen");
    });
  };
  registration.addEventListener("updatefound", track);
  track();
}

export async function prepareOfflineCopy() {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) {
    update("unavailable");
    return;
  }
  try {
    const sw = navigator.serviceWorker;
    const reg =
      (await sw.getRegistration("/")) ?? (await sw.register("/sw.js", { updateViaCache: "none" }));
    watchUpdate(reg);
    if (reg.installing) return;
    if (reg.waiting && reg.active) return update("reopen");
    if (state === "incomplete" && navigator.onLine) {
      update("preparing");
      await reg.update();
      if (reg.installing || reg.waiting) return;
    }
    const worker = reg.active ?? (await sw.ready).active;
    worker?.postMessage("check-offline-copy");
  } catch {
    update("incomplete");
  }
}

export function startOffline() {
  if (!("serviceWorker" in navigator)) {
    update("unavailable");
    return;
  }
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (observed?.installing || (observed?.waiting && observed.active)) return;
    if (event.origin === location.origin && event.data?.type === "offline-copy")
      update(event.data.ready === true ? "ready" : "incomplete");
  });
  navigator.serviceWorker.addEventListener("controllerchange", prepareOfflineCopy);
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) {
    update("unavailable");
    return;
  }
  window.addEventListener("online", prepareOfflineCopy);
  // Start the background download after the initial paint and interaction.
  // The explicit retry control remains available immediately.
  const install = () => void prepareOfflineCopy();
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(install, { timeout: 5000 });
  } else {
    window.setTimeout(install, 1200);
  }
}
