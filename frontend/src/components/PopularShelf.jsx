import { Clock, Star, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBanner } from "@/components/UiPrimitives";

export default function PopularShelf({
  title,
  subtitle = "",
  courses = [],
  loading = false,
  error = null,
  onRetry,
  onSelectCourse,
}) {
  return (
    <section className="w-full min-w-0 space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h2>
        {subtitle && (
          <span className="text-xs text-[var(--text-secondary)]">{subtitle}</span>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={onRetry} />}

      {loading ? (
        <div className="flex gap-3 overflow-x-auto pb-2" data-lenis-prevent="">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton
              key={idx}
              className="min-h-32 w-[clamp(230px,24vw,296px)] shrink-0 rounded-[var(--radius-md)]"
            />
          ))}
        </div>
      ) : courses.length === 0 ? null : (
        <div
          className="flex w-full gap-3 overflow-x-auto pb-2"
          data-lenis-prevent=""
          role="region"
          aria-label={title}
        >
          {courses.map((c) => {
            const inner = (
              <Card className="flex h-full w-[clamp(230px,24vw,296px)] shrink-0 flex-col justify-between p-3.5 text-left transition-colors hover:border-[var(--primary)]/50 hover:bg-[var(--surface-muted)]/40">
                <div className="space-y-1">
                  <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--text-primary)]">
                    {c.course_title}
                  </h3>
                  <div className="truncate text-xs text-[var(--text-secondary)]">
                    {c.course_organization}
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-[var(--border)] pt-2 text-xs text-[var(--text-secondary)]">
                  <div className="truncate">
                    {c.course_difficulty} · {c.course_Certificate_type.toLowerCase()}
                  </div>
                  <div className="flex items-center justify-between gap-2 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 text-[var(--warning)]" strokeWidth={1.75} />
                      {c.course_rating}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {c.enrolled_count.toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />~
                      {c.estimated_hours}h
                    </span>
                  </div>
                </div>
              </Card>
            );

            if (onSelectCourse) {
              return (
                <button
                  key={c.course_id}
                  type="button"
                  onClick={() => onSelectCourse(c)}
                  className="shrink-0 rounded-[var(--radius-md)] text-left focus-visible:outline-none"
                >
                  {inner}
                </button>
              );
            }

            return (
              <div key={c.course_id} className="shrink-0">
                {inner}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
