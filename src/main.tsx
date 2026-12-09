import "./prevent-zoom";
import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import App from "./App";
import PwaLifecycle from "./pwa-lifecycle";
import Gate from "./runtime";
import "./styles.css";
import "./pwa-lifecycle.css";

const Admin = lazy(() => import("./admin/Admin"));
const isAdmin = window.location.pathname.startsWith("/admin");

// Safety net: if the Admin panel is ever served from the game shell (index.html),
// point the manifest at the Admin one so it never advertises the game identity.
if (isAdmin) {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (link && !link.href.endsWith("/admin.webmanifest")) link.href = "/admin.webmanifest";
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isAdmin ? <Suspense fallback={null}><Admin /></Suspense> : <><Gate><App /></Gate><PwaLifecycle /><Analytics /></>}
  </StrictMode>,
);

if ("serviceWorker" in navigator && window.location.protocol === "https:" && !isAdmin) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).then((registration) => {
      window.dispatchEvent(new CustomEvent("dealt:sw-registration", { detail: registration }));
    }).catch(() => console.warn("Service worker registration failed."));
  });
}
