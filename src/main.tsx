import { StrictMode, lazy, Suspense } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./App";
import "./future.css";
import "./orbit.css";
import "./components/flight.css";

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
if (
  import.meta.env.PROD &&
  !path &&
  "serviceWorker" in navigator &&
  !(navigator as Navigator & { connection?: { saveData: boolean } }).connection?.saveData
) {
  const install = () => void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  if (document.readyState === "complete") install();
  else window.addEventListener("load", install, { once: true });
}
