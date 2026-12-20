import { StrictMode, lazy, Suspense } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./App";
import { startOffline } from "./lib/offline";
import "./future.css";
import "./orbit.css";
import "./bubbles.css";
import "./scroll.css";
import "./components/ambient.css";

const Admin = lazy(async () => {
  const [page] = await Promise.all([import("./pages/Admin"), import("./console.css")]);
  return { default: page.Admin };
});
const Verify = lazy(async () => {
  const page = await import("./pages/VerifyContact");
  return { default: page.VerifyContact };
});

const path = location.pathname.replace(/\/+$/, "");
const page = path === "/admin" ? <Admin /> : path === "/verify-contact" ? <Verify /> : <App />;
const root = document.getElementById("root")!;
if ((!path || path === "/index.html") && root.firstElementChild) {
  // Start the two large decodes before hydration. The browser schedules all
  // other pictures as they approach the viewport. Never block native input.
  for (const image of root.querySelectorAll<HTMLImageElement>("#hero img[fetchpriority=high]")) {
    void image.decode?.().catch(() => {
      // A change of srcset during rotation can cancel the old decode.
    });
  }
  hydrateRoot(
    root,
    <StrictMode>
      <App />
    </StrictMode>,
  );
} else
  createRoot(root).render(
    <StrictMode>
      <Suspense
        fallback={
          <main className="loading" role="status">
            Loading…
          </main>
        }
      >
        {page}
      </Suspense>
    </StrictMode>,
  );

// Wait for interactive content before preparing repeat visits.
if (import.meta.env.PROD && (!path || path === "/index.html")) {
  if (document.readyState === "complete") startOffline();
  else window.addEventListener("load", startOffline, { once: true });
}
