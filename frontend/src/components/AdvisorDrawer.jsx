import { useEffect } from "react";
import { Bot, MessageSquare, Send, X } from "lucide-react";
import { ErrorBanner, SkeletonStack, SlowWakeBanner, useSlowRequestNotice } from "./UiPrimitives";

const EXAMPLE_PROMPTS = [
  "Beginner only",
  "Only Google courses",
  "Skip Python",
  "Why this course?",
];

export default function AdvisorDrawer({
  visibleButton,
  open,
  onOpen,
  onClose,
  messages,
  chatInput,
  setChatInput,
  chatLoading,
  chatError,
  onSend,
  onRetry,
  constraints,
  onRemoveFilter,
}) {
  const isSlowChat = useSlowRequestNotice(chatLoading, 5000);

  const activeFilterCount =
    (constraints.difficulty ? 1 : 0) +
    (constraints.organization ? 1 : 0) +
    constraints.exclude_skills.length +
    (constraints.include_non_english ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <>
      {visibleButton && (
        <button
          type="button"
          onClick={onOpen}
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-foreground)] shadow-lg transition-colors hover:bg-[var(--accent-hover)] sm:bottom-6 sm:right-6"
        >
          <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
          <span>Ask the advisor</span>
          {activeFilterCount > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--surface)] text-xs font-semibold tabular-nums text-[var(--accent)]">
              {activeFilterCount}
            </span>
          )}
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/30"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Career Path Advisor"
            className="animate-drawer-in flex h-full w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Bot className="h-5 w-5 text-[var(--accent)]" strokeWidth={1.75} />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Career Path Advisor
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Rule-based guidance · updates your roadmap directly
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close advisor panel"
                onClick={onClose}
                className="rounded-[var(--radius-sm)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            {/* Active Filter Chips */}
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] bg-[var(--background)] px-5 py-2.5 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">Filters:</span>
                {constraints.difficulty && (
                  <button
                    type="button"
                    onClick={() => onRemoveFilter("difficulty")}
                    className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--accent-soft)] px-2 py-0.5 font-medium text-[var(--accent-hover)]"
                  >
                    <span>{constraints.difficulty}</span>
                    <X className="h-3 w-3" strokeWidth={1.75} />
                  </button>
                )}
                {constraints.organization && (
                  <button
                    type="button"
                    onClick={() => onRemoveFilter("organization")}
                    className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--accent-soft)] px-2 py-0.5 font-medium text-[var(--accent-hover)]"
                  >
                    <span>Org: {constraints.organization}</span>
                    <X className="h-3 w-3" strokeWidth={1.75} />
                  </button>
                )}
                {constraints.exclude_skills.map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => onRemoveFilter("exclude_skill", sk)}
                    className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-0.5 font-medium text-[var(--warning)]"
                  >
                    <span>Skip: {sk}</span>
                    <X className="h-3 w-3" strokeWidth={1.75} />
                  </button>
                ))}
              </div>
            )}

            {/* Conversation */}
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "ml-8 bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "mr-6 border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
                  }`}
                >
                  <div className="whitespace-pre-line">{m.text}</div>
                </div>
              ))}

              {chatLoading && (
                <div className="space-y-2">
                  <SlowWakeBanner visible={isSlowChat} />
                  <SkeletonStack count={1} />
                </div>
              )}

              {chatError && <ErrorBanner message={chatError} onRetry={onRetry} />}
            </div>

            {/* 4 Quiet Example Prompts + Input */}
            <div className="space-y-3 border-t border-[var(--border)] p-4">
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onSend(q)}
                    disabled={chatLoading}
                    className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)] disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSend();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  aria-label="Ask the advisor a question"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask to skip a skill or filter provider..."
                  className="min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  aria-label="Send message"
                  className="inline-flex items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent)] px-3.5 py-2 text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
