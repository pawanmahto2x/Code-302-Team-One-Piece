import { useEffect, useRef, useState } from "react";
import { AlertCircle, Clock, Info, RefreshCw } from "lucide-react";

/**
 * Tracks whether a loading state has lasted longer than `delayMs` (default 5s)
 * so UI can surface the friendly free-hosting cold-start message.
 */
export function useSlowRequestNotice(isLoading, delayMs = 5000) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setIsSlow(false);
      return;
    }
    const timer = setTimeout(() => setIsSlow(true), delayMs);
    return () => clearTimeout(timer);
  }, [isLoading, delayMs]);

  return isSlow;
}

export function SlowWakeBanner({ visible }) {
  if (!visible) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-sm text-[var(--warning)]"
    >
      <Clock className="h-4 w-4 shrink-0" strokeWidth={1.75} />
      <span>Waking up the server (free hosting), this can take up to a minute</span>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger)]"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--danger-border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--danger)] transition-colors hover:bg-[var(--surface-muted)]"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Retry
        </button>
      )}
    </div>
  );
}

export function SkeletonRow({ lines = 3 }) {
  return (
    <div className="animate-pulse border-b border-[var(--border)] py-4">
      <div className="h-4 w-2/3 rounded-[var(--radius-sm)] bg-[var(--surface-muted)]" />
      <div className="mt-2.5 space-y-2">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className={`h-3 rounded-[var(--radius-sm)] bg-[var(--surface-muted)] ${
              idx === lines - 1 ? "w-1/2" : "w-full"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export function SkeletonStack({ count = 3, showSlowBanner = false }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading content">
      <SlowWakeBanner visible={showSlowBanner} />
      <div className="border-t border-[var(--border)]">
        {Array.from({ length: count }).map((_, idx) => (
          <SkeletonRow key={idx} />
        ))}
      </div>
    </div>
  );
}

export function InfoTooltip({ text, label = "More info", align = "center" }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const alignClass =
    align === "right"
      ? "right-0"
      : align === "left"
      ? "left-0"
      : "left-1/2 -translate-x-1/2";

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        title={text}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onBlur={(e) => {
          if (!wrapRef.current?.contains(e.relatedTarget)) {
            setOpen(false);
          }
        }}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
      >
        <Info className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
      {open && (
        <span
          role="tooltip"
          className={`absolute bottom-full z-50 mb-2 w-60 max-w-[calc(100vw-2rem)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--text-primary)] px-3 py-2 text-xs font-normal leading-relaxed text-[var(--surface)] shadow-md ${alignClass}`}
        >
          {text}
        </span>
      )}
    </span>
  );
}
