import { ArrowRight } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ShimmerButton } from "@/components/magic/ShimmerButton";
import { SkeletonStack } from "@/components/UiPrimitives";
import TrailHeroSvg from "@/components/TrailHeroSvg";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Share your goal & skills",
    desc: "Pick from 15 structured roles, mark existing skills, and choose weekly study hours.",
  },
  {
    step: "02",
    title: "Honest skill-gap mapping",
    desc: "Compares what you know against role requirements and flags skills missing from the catalog.",
  },
  {
    step: "03",
    title: "Three milestone stages",
    desc: "Orders 4–6 diverse courses across Foundations, Core Skills, and Career Capstone.",
  },
  {
    step: "04",
    title: "Refine & save",
    desc: "Adjust difficulty or providers via the advisor sheet and persist roadmaps to SQLite.",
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
  return (
    <div className="space-y-12">
      {/* Hero Split: Left Copy + Primary Shimmer CTA | Right Animated Trail SVG */}
      <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-4">
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[48px] sm:leading-[1.08]">
              Pick a career. Get your learning path.
            </h1>
            <p className="prose-measure text-base leading-relaxed text-[var(--text-secondary)]">
              891 real courses, ranked by a trained recommender and ordered from basics to
              job-ready.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ShimmerButton onClick={onStartWizard}>
              <span>Build my path</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </ShimmerButton>
          </div>
        </div>

        <div className="lg:col-span-6">
          <TrailHeroSvg />
        </div>
      </section>

      {/* Or try an example (3 Persona Rows) */}
      <section className="mx-auto max-w-3xl space-y-3 border-t border-[var(--border)] pt-8">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Or try an example
        </h2>

        <div className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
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
                className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--primary-text)]"
                strokeWidth={1.75}
              />
            </button>
          ))}
        </div>
      </section>

      {/* About this project in shadcn Accordion (collapsed by default) */}
      <section className="mx-auto max-w-3xl border-t border-[var(--border)] pt-4">
        <Accordion type="single" collapsible>
          <AccordionItem value="about" className="border-b-0">
            <AccordionTrigger className="text-sm font-medium text-[var(--text-primary)]">
              About this project
            </AccordionTrigger>
            <AccordionContent className="space-y-6 pt-2">
              <div className="prose-measure space-y-1.5">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">The Problem</h3>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Students face choice overload across 891 online courses with compressed star
                  ratings and overlapping titles. Code302 compares your skills against 15 career
                  profiles, surfaces 0-course catalog gaps honestly, and builds a 3-stage course
                  trail using TF-IDF + SVD matching and diversity re-ranking (Team One Piece ·
                  TEAM15).
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">How it works</h3>
                <ol className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
                  {HOW_IT_WORKS.map((item) => (
                    <li key={item.step} className="flex gap-3 px-4 py-3">
                      <span className="w-6 shrink-0 text-xs font-semibold tabular-nums text-[var(--primary-text)]">
                        {item.step}
                      </span>
                      <div className="prose-measure text-sm">
                        <span className="font-medium text-[var(--text-primary)]">
                          {item.title}:{" "}
                        </span>
                        <span className="text-[var(--text-secondary)]">{item.desc}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </section>

      {/* Saved Paths if present */}
      {(savedLoading || savedList.length > 0) && (
        <section className="mx-auto max-w-3xl space-y-3 border-t border-[var(--border)] pt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Saved paths ({savedList.length})
            </h2>
            <button
              type="button"
              onClick={onRefreshSaved}
              className="text-xs font-medium text-[var(--primary-text)] hover:underline"
            >
              Refresh
            </button>
          </div>

          {savedLoading ? (
            <SkeletonStack count={2} />
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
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
