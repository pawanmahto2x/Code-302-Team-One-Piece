import { AlertCircle, Clock, Info, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export { useSlowRequestNotice } from "@/hooks/useApiQueries";

export function SlowWakeBanner({ visible }) {
  if (!visible) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-sm text-[var(--warning)]"
    >
      <Clock className="h-4 w-4 shrink-0" strokeWidth={1.75} />
      <span>waking up the server (free hosting, up to a minute)</span>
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
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="border-[var(--danger-border)] text-[var(--danger)]"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Retry
        </Button>
      )}
    </div>
  );
}

export function SkeletonStack({ count = 3, showSlowBanner = false }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      <SlowWakeBanner visible={showSlowBanner} />
      <div className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
        {Array.from({ length: count }).map((_, idx) => (
          <div key={idx} className="space-y-2.5 p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function InfoTooltip({ text, label = "More info" }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:text-[var(--primary-text)]"
        >
          <Info className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}
