import { Bot, MessageSquare, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ErrorBanner, SlowWakeBanner, useSlowRequestNotice } from "@/components/UiPrimitives";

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

  return (
    <>
      {visibleButton && (
        <Button
          onClick={onOpen}
          className="fixed bottom-4 right-4 z-40 rounded-full px-4 py-2.5 shadow-lg sm:bottom-6 sm:right-6"
        >
          <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
          <span>Ask the advisor</span>
          {activeFilterCount > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--surface)] text-xs font-bold tabular-nums text-[var(--text-primary)]">
              {activeFilterCount}
            </span>
          )}
        </Button>
      )}

      <Sheet open={open} onOpenChange={(next) => (!next ? onClose() : onOpen())}>
        <SheetContent>
          <SheetHeader className="pr-10">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-[var(--stage-1-text)]" strokeWidth={1.75} />
              <SheetTitle>Career Path Advisor</SheetTitle>
            </div>
            <SheetDescription>
              Updates your learning path live behind this sheet · rule-based, no API key
            </SheetDescription>
          </SheetHeader>

          {/* Removable Filter Chips */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] bg-[var(--background)] px-5 py-2.5 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Filters:</span>
              {constraints.difficulty && (
                <button
                  type="button"
                  onClick={() => onRemoveFilter("difficulty")}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--stage-2-soft)] px-2 py-0.5 font-medium text-[var(--stage-2-text)]"
                >
                  <span>{constraints.difficulty}</span>
                  <X className="h-3 w-3" strokeWidth={1.75} />
                </button>
              )}
              {constraints.organization && (
                <button
                  type="button"
                  onClick={() => onRemoveFilter("organization")}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--stage-1-soft)] px-2 py-0.5 font-medium text-[var(--stage-1-text)]"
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

          {/* Chat Bubbles */}
          <div className="flex-1 space-y-3 overflow-y-auto p-5" data-lenis-prevent="">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "ml-8 bg-[var(--primary)] font-medium text-[var(--primary-foreground)]"
                    : "mr-6 border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
                }`}
              >
                <div className="whitespace-pre-line">{m.text}</div>
              </div>
            ))}

            {chatLoading && (
              <div className="space-y-2">
                <SlowWakeBanner visible={isSlowChat} />
                <div
                  role="status"
                  className="mr-6 inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]"
                >
                  <span>Advisor is updating your learning path…</span>
                </div>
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
              <Input
                aria-label="Ask the advisor"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Skip a skill, filter provider..."
                className="flex-1"
              />
              <Button
                type="submit"
                size="icon"
                disabled={chatLoading || !chatInput.trim()}
                aria-label="Send message"
              >
                <Send className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
