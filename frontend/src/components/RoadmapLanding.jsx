import { useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { SkeletonStack } from "./UiPrimitives";

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Share your target role & skills",
    desc: "Pick from 15 structured career roles, mark existing skills, and set weekly study hours.",
  },
  {
    step: "2",
    title: "Honest skill-gap check",
    desc: "Compares what you know against role requirements and flags skills with zero catalog courses.",
  },
  {
    step: "3",
    title: "3-stage learning timeline",
    desc: "Orders 4–6 non-redundant courses across Foundations, Core Skills, and Career Capstone.",
  },
  {
    step: "4",
    title: "Adjust & save",
    desc: "Use the advisor drawer to filter providers or difficulty and save your plan locally or in SQLite.",
  },
];

export default function RoadmapLanding({
  personas,
  onStartWizard,
  onSelectPersona,
  savedList,
  savedLoading,
  onLoadSaved,
  onRefreshSaved,
}) {
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <div className="mx-auto max-w-2xl space-y-10 animate-fade-in">
      {/* Primary Hero — left-aligned, calm, zero boxed clutter */}
      <section className="space-y-5 pt-2">
        <div className="space-y-3 prose-measure">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Plan your course path step by step
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            Tell us your goal and skills; get a step-by-step course path
          </p>
        </div>

        <div>
          <button
            type="button"
            onClick={onStartWizard}
            className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <span>Create my path</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </section>

      {/* 3 Persona Rows (not identical grid boxes) */}
      <section className="border-t border-[var(--border)] pt-6">
        <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
          Try an example learner
        </h2>

        <div className="mt-3 divide-y divide-[var(--border)] border-y border-[var(--border)] bg-[var(--surface)] rounded-[var(--radius-md)]">
          {personas.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPersona(p)}
              className="group flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-muted)]"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-[var(--text-primary)]">{p.label}</div>
                <div className="mt-0.5 text-xs text-[var(--text-secondary)]">{p.subtitle}</div>
              </div>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                strokeWidth={1.75}
              />
            </button>
          ))}
        </div>
      </section>

      {/* Collapsible About this project (collapsed by default) */}
      <section className="border-t border-[var(--border)] pt-4">
        <button
          type="button"
          aria-expanded={aboutOpen}
          onClick={() => setAboutOpen((v) => !v)}
          className="flex w-full items-center justify-between py-2 text-left text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
        >
          <span>About this project</span>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-secondary)] transition-transform ${
              aboutOpen ? "rotate-180" : ""
            }`}
            strokeWidth={1.75}
          />
        </button>

        {aboutOpen && (
          <div className="mt-3 space-y-6 border-l border-[var(--border)] pl-4 animate-fade-in">
            <div className="prose-measure space-y-1.5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">The Problem</h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Students browsing 891 online courses see compressed star ratings and overlapping
                titles without clear sequence guidance. Code302 compares your current skills against
                15 career profiles, highlights zero-course catalog gaps honestly, and builds a
                balanced 4–6 course roadmap offline using TF-IDF/SVD similarity and diversity
                re-ranking (Team One Piece · TEAM15).
              </p>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">How it works</h3>
              <ol className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                {HOW_IT_WORKS.map((item) => (
                  <li key={item.step} className="flex gap-3 py-2.5">
                    <span className="w-5 shrink-0 text-xs font-semibold tabular-nums text-[var(--accent)]">
                      0{item.step}
                    </span>
                    <div className="prose-measure">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {item.title}:{" "}
                      </span>
                      <span className="text-sm text-[var(--text-secondary)]">{item.desc}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </section>

      {/* Quiet Saved Paths List */}
      {(savedLoading || savedList.length > 0) && (
        <section className="border-t border-[var(--border)] pt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              Saved paths ({savedList.length})
            </h2>
            <button
              type="button"
              onClick={onRefreshSaved}
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Refresh
            </button>
          </div>

          {savedLoading ? (
            <div className="mt-3">
              <SkeletonStack count={2} />
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[var(--border)] border-y border-[var(--border)] bg-[var(--surface)] rounded-[var(--radius-md)]">
              {savedList.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onLoadSaved(item)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-[var(--surface-muted)]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-xs tabular-nums text-[var(--text-secondary)]">
                      {item.target_role} · {item.experience_level} · {item.weekly_hours} h/week
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-[var(--text-secondary)]">
                    {item.source === "sqlite" ? "SQLite" : "Local"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
