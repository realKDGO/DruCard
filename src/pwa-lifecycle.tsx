import { useEffect, useRef, useState, type ReactNode } from "react";
import { APP_NAME } from "./config";

declare const __APP_VERSION__: string;
declare global { interface Navigator { standalone?: boolean } }
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const INSTALL_SEEN = "dealt_install_prompt_seen";
const logo = <img src="/brand-logo.png" alt="" style={{ width: 60, height: 60, borderRadius: 18 }} />;

const clean = (v: string) => v.trim().replace(/^v/i, "");
const newerThan = (remote: string, current: string) => {
  const a = clean(remote).split(".").map(Number), b = clean(current).split(".").map(Number);
  if (a.length !== 3 || a.some((x) => !Number.isInteger(x))) return false;
  for (let i = 0; i < 3; i++) { const d = a[i] - (b[i] || 0); if (d) return d > 0; }
  return false;
};
const deployedVersion = async () => {
  const r = await fetch("/version.json", { cache: "no-store" });
  if (!r.ok) throw new Error("Version unavailable");
  const data = await r.json();
  if (!/^\d+\.\d+\.\d+$/.test(data.version)) throw new Error("Invalid version");
  return data.version as string;
};
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isMedian = () => Boolean((window as typeof window & { median?: unknown }).median) || /median|gonative/i.test(navigator.userAgent);

/**
 * Install prompt + update prompt.
 * Game progress lives in localStorage, so updating never loses an active game.
 * The update prompt can be dismissed so nobody is interrupted mid-turn.
 */
export default function PwaLifecycle() {
  const installEvent = useRef<InstallEvent | null>(null);
  const registration = useRef<ServiceWorkerRegistration | null>(null);
  const [install, setInstall] = useState<"prompt" | "instructions" | null>(null);
  const [update, setUpdate] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [nextVersion, setNextVersion] = useState("");
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isStandalone() || isMedian() || localStorage.getItem(INSTALL_SEEN)) return;
    let handled = false;
    const show = (type: "prompt" | "instructions") => { if (handled) return; handled = true; localStorage.setItem(INSTALL_SEEN, "1"); setInstall(type); };
    const before = (e: Event) => { e.preventDefault(); installEvent.current = e as InstallEvent; show("prompt"); };
    addEventListener("beforeinstallprompt", before);
    const fallback = setTimeout(() => { if (/iphone|ipad|ipod/i.test(navigator.userAgent)) show("instructions"); }, 3000);
    return () => { clearTimeout(fallback); removeEventListener("beforeinstallprompt", before); };
  }, []);

  useEffect(() => {
    const flag = () => { setUpdate(true); deployedVersion().then(setNextVersion).catch(() => {}); };
    const watch = (reg: ServiceWorkerRegistration) => {
      registration.current = reg;
      if (reg.waiting) flag();
      reg.addEventListener("updatefound", () => {
        const worker = reg.installing;
        worker?.addEventListener("statechange", () => { if (worker.state === "installed" && navigator.serviceWorker.controller) flag(); });
      });
    };
    const supplied = (e: Event) => watch((e as CustomEvent<ServiceWorkerRegistration>).detail);
    addEventListener("dealt:sw-registration", supplied);
    navigator.serviceWorker?.getRegistration().then((found) => { if (found) watch(found); });
    return () => removeEventListener("dealt:sw-registration", supplied);
  }, []);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try { const latest = await deployedVersion(); if (active && newerThan(latest, __APP_VERSION__)) { setNextVersion(clean(latest)); setUpdate(true); } } catch { /* offline */ }
    };
    void check();
    const refresh = () => { if (document.visibilityState !== "hidden") { void check(); void registration.current?.update().catch(() => {}); } };
    const timer = setInterval(refresh, 60000);
    addEventListener("focus", refresh); addEventListener("online", refresh); document.addEventListener("visibilitychange", refresh);
    return () => { active = false; clearInterval(timer); removeEventListener("focus", refresh); removeEventListener("online", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);

  const promptInstall = async () => {
    const ev = installEvent.current;
    if (ev) { await ev.prompt(); await ev.userChoice; installEvent.current = null; }
    setInstall(null);
  };

  const updateNow = async () => {
    if (updating) return;
    setUpdating(true); setError("");
    const reload = () => location.reload();
    navigator.serviceWorker?.addEventListener("controllerchange", reload, { once: true });
    try {
      const reg = registration.current || await navigator.serviceWorker?.getRegistration();
      if (!reg) throw new Error("No worker");
      if (!reg.waiting) await reg.update();
      if (!reg.waiting) throw new Error("Not ready");
      reg.waiting.postMessage({ type: "SKIP_WAITING" });
      setTimeout(() => { setUpdating(false); setError("The update is taking longer than expected. Try again."); }, 30000);
    } catch {
      navigator.serviceWorker?.removeEventListener("controllerchange", reload);
      setUpdating(false); setError("The update is not ready yet. Check your connection and try again.");
    }
  };

  if (update && !dismissed)
    return (
      <Modal icon={logo} over="UPDATE AVAILABLE" title="A new version is ready" close={() => setDismissed(true)}>
        <p>{nextVersion ? `Version ${nextVersion}. ` : ""}Your game is saved on this device and will still be here after updating.</p>
        {error && <p role="status">{error}</p>}
        <button className="primary wide" disabled={updating} onClick={updateNow}>{updating ? "Updating…" : "Update now"}</button>
        <button className="secondary wide" onClick={() => setDismissed(true)}>Later</button>
      </Modal>
    );
  if (install === "prompt")
    return (
      <Modal icon={logo} over={`INSTALL ${APP_NAME}`} title="Play like a real app" close={() => setInstall(null)}>
        <p>Install {APP_NAME} for full-screen play, even without a connection.<br />Version {__APP_VERSION__}</p>
        <button className="primary wide" onClick={promptInstall}>Install</button>
        <button className="secondary wide" onClick={() => setInstall(null)}>Not now</button>
      </Modal>
    );
  if (install === "instructions")
    return (
      <Modal icon={logo} over={`INSTALL ${APP_NAME}`} title="Add to Home Screen" close={() => setInstall(null)}>
        <p>Tap the Share icon in Safari, then choose <b>Add to Home Screen</b>.</p>
        <button className="primary wide" onClick={() => setInstall(null)}>Got it</button>
      </Modal>
    );
  return null;
}

function Modal({ icon, over, title, children, close }: { icon: ReactNode; over: string; title: string; children: ReactNode; close: () => void }) {
  return (
    <div className="pwa-modal-backdrop" role="presentation" onPointerDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <section className="pwa-modal" role="dialog" aria-modal="true" aria-labelledby="pwa-modal-title">
        <button className="pwa-modal-close" aria-label="Close" onClick={close}>×</button>
        <i>{icon}</i><small>{over}</small><h2 id="pwa-modal-title">{title}</h2>
        {children}
      </section>
    </div>
  );
}
