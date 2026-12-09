import { useEffect, useId, useRef, type ReactNode } from "react";
import { APP_NAME, LEVEL_META } from "../config";
import type { Level } from "../types";

const PATHS = {
  back: "M15 18l-6-6 6-6", plus: "M12 5v14M5 12h14", trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  edit: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4", up: "M12 19V5M5 12l7-7 7 7", down: "M12 5v14M19 12l-7 7-7-7",
  check: "M5 12.5l4.5 4.5L19 7.5", x: "M6 6l12 12M18 6L6 18", soundOn: "M4 10v4h4l5 4V6L8 10H4zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11",
  soundOff: "M4 10v4h4l5 4V6L8 10H4zM17 9.5l4 5M21 9.5l-4 5", search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4",
  history: "M4 12a8 8 0 108-8 8 8 0 00-5.7 2.3L4 8.5M4 4v4.5h4.5M12 8v4l3 2", shuffle: "M16 4h4v4M20 4l-6 6M4 20l6-6M16 20h4v-4M20 20l-5-5M4 4l4 4",
  play: "M7 5l12 7-12 7z", gear: "M12 15a3 3 0 100-6 3 3 0 000 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1",
  cards: "M5 8l7-4 7 4-7 4-7-4zM5 12l7 4 7-4M5 16l7 4 7-4", home: "M4 11l8-7 8 7M6 10v10h12V10", users: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.5a3 3 0 010 5.5M18 14.5c1.8.7 3 2.4 3 4.5",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The one and only card-back design: a geometric emblem on a deep dark field. */
export function CardBack() {
  return (
    <div className="cardback" aria-hidden="true">
      <svg viewBox="0 0 200 280" className="cardback-art" fill="none">
        <rect x="9" y="9" width="182" height="262" rx="16" stroke="#7c5cff" strokeOpacity=".55" />
        <rect x="16" y="16" width="168" height="248" rx="11" stroke="#7c5cff" strokeOpacity=".22" />
        <g transform="translate(100 140)" stroke="#a78bfa" strokeWidth="1.2">
          <circle r="52" strokeOpacity=".5" />
          <circle r="34" strokeOpacity=".35" />
          <path d="M0 -62 L62 0 L0 62 L-62 0 Z" strokeOpacity=".8" />
          <path d="M0 -44 L44 0 L0 44 L-44 0 Z" strokeOpacity=".45" />
          <path d="M-44 -44 L44 44 M44 -44 L-44 44" strokeOpacity=".25" />
          <path d="M0 -16 L16 0 L0 16 L-16 0 Z" fill="#7c5cff" fillOpacity=".35" strokeOpacity=".9" />
        </g>
        <g stroke="#a78bfa" strokeOpacity=".5">
          <path d="M26 44h20M26 44v20M174 44h-20M174 44v20M26 236h20M26 236v-20M174 236h-20M174 236v-20" />
        </g>
        <text x="100" y="252" textAnchor="middle" fontSize="11" letterSpacing="7" fill="#a78bfa" fillOpacity=".7" fontFamily="Cormorant Garamond, Georgia, serif">{APP_NAME}</text>
      </svg>
    </div>
  );
}

export function LevelPill({ level }: { level: Level }) {
  const m = LEVEL_META[level];
  return <span className="lv-pill" style={{ ["--c" as any]: m.color }}>{m.label}</span>;
}

export function ScreenHeader({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="topbar">
      {onBack ? <button type="button" className="icon-btn" onClick={onBack} aria-label="Back"><Icon name="back" /></button> : <span className="icon-btn ghost-slot" />}
      <h1 className="topbar-title">{title}</h1>
      <div className="topbar-right">{right ?? <span className="icon-btn ghost-slot" />}</div>
    </header>
  );
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  return <div className="toast-region" role="status" aria-live="polite">{message && <div className="toast">{message}</div>}</div>;
}

interface ConfirmProps { title: string; body: string; confirmLabel: string; danger?: boolean; onConfirm: () => void; onCancel: () => void }

/** Accessible confirmation dialog: focus starts on Cancel, Escape cancels, Tab stays inside. */
export function ConfirmDialog({ title, body, confirmLabel, danger, onConfirm, onCancel }: ConfirmProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; previous?.focus?.(); };
  }, []);
  return (
    <div className="scrim" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div
        ref={ref} className="dialog" role="alertdialog" aria-modal="true" aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (e.key === "Escape") { e.preventDefault(); onCancel(); }
          if (e.key === "Tab") {
            const items = ref.current?.querySelectorAll<HTMLElement>("button,input,select,textarea");
            if (!items?.length) return;
            const first = items[0], last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
          }
        }}
      >
        <h2 id={titleId}>{title}</h2>
        <p>{body}</p>
        <div className="dialog-actions">
          <button type="button" className="secondary" data-autofocus onClick={onCancel}>Cancel</button>
          <button type="button" className={danger ? "primary danger" : "primary"} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

/** Generic modal shell for forms. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input,textarea,select,button")?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; previous?.focus?.(); };
  }, []);
  return (
    <div className="scrim" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="dialog sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } }}>
        <div className="sheet-head"><h2 id={titleId}>{title}</h2><button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" /></button></div>
        {children}
      </div>
    </div>
  );
}
