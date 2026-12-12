import { Suspense, lazy, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  Download,
  FileJson,
  FileText,
  Flag,
  HelpCircle,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { LottieMoment } from "@/components/LottieMoment";
import { triggerTrailConfetti } from "@/components/magic/confetti";
import {
  ErrorBanner,
  InfoTooltip,
  SkeletonStack,
  useSlowRequestNotice,
} from "@/components/UiPrimitives";
import { downloadTextFile, roadmapToMarkdown } from "@/api";

const ReadinessRing = lazy(() => import("@/components/ReadinessRing"));

const STAGE_THEME = {
  1: {
    color: "var(--stage-1)",
    textColor: "var(--stage-1-text)",
    softBg: "var(--stage-1-soft)",
  },
  2: {
    color: "var(--stage-2)",
    textColor: "var(--stage-2-text)",
    softBg: "var(--stage-2-soft)",
  },
  3: {
    color: "var(--stage-3)",
    textColor: "var(--stage-3-text)",
    softBg: "var(--stage-3-soft)",
  },
};

function plainFitLine(course) {
  const reasons = course?.why_recommended || [];
  if (reasons.length > 0) return reasons[0];
  const tags = (course?.skill_tags || []).slice(0, 2);
  if (tags.length > 0) return `Builds ${tags.join(" and ")} for this milestone.`;
  return `Aligned to your target role at a ${course.course_difficulty?.toLowerCase() || "balanced"} level.`;
}

function formatWeeks(weeks) {
  if (weeks == null) return "0";
  const rounded = Math.round(Number(weeks) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

const listContainerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const listItemVariants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22 } },
};

export default function RoadmapResults({
  roadmap,
  changedCourseIds = [],
  loading,
  error,
  onRetry,
  onEditGoals,
  constraints,
  onRemoveFilter,
  saveName,
  setSaveName,
  onSave,
  saving,
  saveNotice,
  savedList,
  savedLoading,
  onLoadSaved,
  onRefreshSaved,
  onAskWhyCourse,
}) {
  const [toastMsg, setToastMsg] = useState("");
  const isSlowGenerate = useSlowRequestNotice(loading, 5000);
  const changedSet = new Set(changedCourseIds);

  useEffect(() => {
    if (!saveNotice) return;
    setToastMsg(saveNotice);
    const t = setTimeout(() => setToastMsg(""), 4500);
    return () => clearTimeout(t);
  }, [saveNotice]);

  async function handleSaveWithCelebration() {
    const res = await onSave();
    if (res) {
      triggerTrailConfetti();
    }
  }

  const activeFilterCount =
    (constraints.difficulty ? 1 : 0) +
    (constraints.organization ? 1 : 0) +
    constraints.exclude_skills.length +
    (constraints.include_non_english ? 1 : 0);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <ErrorBanner message={error} onRetry={onRetry} />
        <Button variant="outline" onClick={onEditGoals}>
          Back to builder
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center gap-4">
          <LottieMoment name="building" className="h-14 w-24 shrink-0" label="Building path" />
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Updating your course sequence…
          </p>
        </div>
        <SkeletonStack count={4} showSlowBanner={isSlowGenerate} />
      </div>
    );
  }

  if (!roadmap) {
    return (
      <Card className="mx-auto max-w-2xl p-8">
        <p className="text-sm text-[var(--text-secondary)]">
          You haven&apos;t built a path yet. Choose a career role and your current skills to map
          your trail.
        </p>
        <Button className="mt-4" onClick={onEditGoals}>
          Build my path
        </Button>
      </Card>
    );
  }

  const readiness = Math.round(roadmap.skill_gap.readiness_score);

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-20">
      {/* 1. Summary Strip with Recharts Radial Ring + NumberTicker */}
      <Card className="rounded-[var(--radius-lg)] p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Suspense
              fallback={
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-[var(--surface-muted)] text-base font-bold tabular-nums">
                  {readiness}%
                </div>
              }
            >
              <ReadinessRing readiness={readiness} />
            </Suspense>

            <div className="prose-measure space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {roadmap.target_role} · {roadmap.experience_level}
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Estimated{" "}
                <span className="tabular-nums">
                  {formatWeeks(roadmap.timeline.total_estimated_weeks)} weeks
                </span>{" "}
                at{" "}
                <span className="tabular-nums">{roadmap.timeline.weekly_hours} h/week</span>
              </h1>
              <p className="text-xs tabular-nums text-[var(--text-secondary)]">
                {roadmap.total_courses} courses across 3 milestones ·{" "}
                {roadmap.timeline.total_estimated_hours}h estimate
              </p>
            </div>
          </div>

          <Button variant="outline" size="sm" onClick={onEditGoals} className="self-start">
            Edit goals
          </Button>
        </div>

        {/* Save & Export Dropdown */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4">
          <Input
            aria-label="Roadmap label"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Name this roadmap..."
            className="h-9 w-full sm:max-w-xs"
          />
          <Button size="sm" onClick={handleSaveWithCelebration} disabled={saving}>
            <Bookmark className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{saving ? "Saving..." : "Save"}</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Export</span>
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() =>
                  downloadTextFile(
                    `roadmap-${roadmap.target_role.toLowerCase().replace(/\s+/g, "-")}.md`,
                    roadmapToMarkdown(roadmap),
                    "text/markdown"
                  )
                }
              >
                <FileText className="mt-0.5 h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                <div>
                  <div className="text-sm font-medium">Markdown (.md)</div>
                  <div className="text-xs text-[var(--text-secondary)]">Formatted checklist</div>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() =>
                  downloadTextFile(
                    `roadmap-${roadmap.target_role.toLowerCase().replace(/\s+/g, "-")}.json`,
                    JSON.stringify(roadmap, null, 2),
                    "application/json"
                  )
                }
              >
                <FileJson className="mt-0.5 h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                <div>
                  <div className="text-sm font-medium">JSON (.json)</div>
                  <div className="text-xs text-[var(--text-secondary)]">Full structured output</div>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Skill Breakdown Pills */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-3">
          <div>
            <div className="text-xs font-semibold text-[var(--success)]">
              Matched ({roadmap.skill_gap.matched_skills.length})
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {roadmap.skill_gap.matched_skills.length === 0 ? (
                <span className="text-xs text-[var(--text-secondary)]">None selected yet</span>
              ) : (
                roadmap.skill_gap.matched_skills.map((s) => (
                  <Badge key={s} variant="success">
                    <Check className="h-3 w-3" strokeWidth={2} />
                    {s}
                  </Badge>
                ))
              )}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[var(--warning)]">
              Missing ({roadmap.skill_gap.missing_skills.length})
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {roadmap.skill_gap.missing_skills.length === 0 ? (
                <span className="text-xs text-[var(--text-secondary)]">All covered</span>
              ) : (
                roadmap.skill_gap.missing_skills.map((s) => (
                  <Badge key={s} variant="warning">
                    {s}
                  </Badge>
                ))
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
              <span>Catalog gaps ({roadmap.skill_gap.catalog_gaps.length})</span>
              <InfoTooltip
                label="What are catalog gaps?"
                text="Skills required by the role that have 0 matching courses in this 891-course snapshot—reported honestly instead of padded."
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {roadmap.skill_gap.catalog_gaps.length === 0 ? (
                <span className="text-xs text-[var(--text-secondary)]">None</span>
              ) : (
                roadmap.skill_gap.catalog_gaps.map((s) => (
                  <Tooltip key={s}>
                    <TooltipTrigger asChild>
                      <span>
                        <Badge variant="neutral">{s}</Badge>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      0 courses cover {s} in this snapshot. Learn via official docs after finishing
                      the trail.
                    </TooltipContent>
                  </Tooltip>
                ))
              )}
            </div>
          </div>
        </div>

        {roadmap.skill_gap.catalog_gap_notice && (
          <div className="mt-4 flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--warning)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span className="prose-measure">{roadmap.skill_gap.catalog_gap_notice}</span>
          </div>
        )}
      </Card>

      {/* Active Removable Filter Chips */}
      {activeFilterCount > 0 && (
        <section
          aria-label="Active advisor filters"
          className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs"
        >
          <span className="font-semibold text-[var(--text-secondary)]">Active filters:</span>
          {constraints.difficulty && (
            <button
              type="button"
              onClick={() => onRemoveFilter("difficulty")}
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--stage-2-soft)] px-2.5 py-1 font-medium text-[var(--stage-2-text)]"
            >
              <span>{constraints.difficulty} only</span>
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
          {constraints.organization && (
            <button
              type="button"
              onClick={() => onRemoveFilter("organization")}
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--stage-1-soft)] px-2.5 py-1 font-medium text-[var(--stage-1-text)]"
            >
              <span>Org: {constraints.organization}</span>
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
          {constraints.exclude_skills.map((sk) => (
            <button
              key={sk}
              type="button"
              onClick={() => onRemoveFilter("exclude_skill", sk)}
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2.5 py-1 font-medium text-[var(--warning)]"
            >
              <span>Skip: {sk}</span>
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          ))}
          {constraints.include_non_english && (
            <button
              type="button"
              onClick={() => onRemoveFilter("include_non_english")}
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 font-medium text-[var(--text-primary)]"
            >
              <span>Non-English</span>
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onRemoveFilter("all")}
            className="ml-auto font-medium text-[var(--primary-text)] hover:underline"
          >
            Clear all
          </button>
        </section>
      )}

      {/* 2. THE TRAIL: Continuous Vertical Timeline with Teal, Sky & Tangerine Nodes */}
      {roadmap.total_courses === 0 ? (
        <Card className="p-6">
          <p className="text-sm text-[var(--text-secondary)]">
            No courses matched all active filters. Clear filters to restore your trail.
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => onRemoveFilter("all")}>
            Clear all filters
          </Button>
        </Card>
      ) : (
        <div className="relative space-y-8 pl-7 sm:pl-9">
          {/* Continuous Trail Spine */}
          <div
            aria-hidden="true"
            className="absolute bottom-6 left-3 top-2 w-0.5 rounded-full bg-[var(--border)] sm:left-3.5"
          />

          {roadmap.stages.map((st) => {
            const stStyle = STAGE_THEME[st.stage_number] || STAGE_THEME[3];
            return (
              <section key={st.stage_number} className="relative space-y-3">
                {/* Colored Milestone Node on the Trail */}
                <div
                  aria-hidden="true"
                  className="absolute -left-7 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 bg-[var(--surface)] shadow-xs sm:-left-9 sm:h-7 sm:w-7"
                  style={{ borderColor: stStyle.color, color: stStyle.textColor }}
                >
                  <Flag className="h-3 w-3" strokeWidth={2} />
                </div>

                {/* Milestone Header */}
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-semibold tabular-nums"
                      style={{ backgroundColor: stStyle.softBg, color: stStyle.textColor }}
                    >
                      Milestone {st.stage_number}
                    </span>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      {st.stage_name}
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs tabular-nums text-[var(--text-secondary)]">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />~
                    {formatWeeks(st.estimated_weeks)} wks · {st.estimated_hours}h estimate
                  </span>
                </div>

                {st.stage_note && (
                  <p className="prose-measure text-xs text-[var(--text-secondary)]">
                    {st.stage_note}
                  </p>
                )}

                {/* Staggered Course Rows */}
                <motion.div
                  variants={listContainerVariants}
                  initial="hidden"
                  animate="show"
                  className="space-y-3"
                >
                  {st.courses.map((c) => {
                    const isUpdated = changedSet.has(c.course_id);
                    const matchPct = Math.round(c.match_score * 100);
                    return (
                      <motion.div key={c.course_id} variants={listItemVariants}>
                        <Card
                          className={`p-4 transition-colors ${
                            isUpdated
                              ? "border-[var(--stage-2)] bg-[var(--stage-2-soft)]/30"
                              : ""
                          }`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                                  {c.course_title}
                                </h3>
                                {isUpdated && (
                                  <Badge variant="neutral">
                                    <Sparkles className="h-3 w-3 text-[var(--stage-2-text)]" strokeWidth={1.75} />
                                    Updated
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-[var(--text-secondary)]">
                                {c.course_organization} · {c.course_difficulty} ·{" "}
                                {c.course_Certificate_type.toLowerCase()}
                              </div>
                              <p className="prose-measure pt-0.5 text-sm text-[var(--text-secondary)]">
                                {plainFitLine(c)}
                              </p>
                            </div>

                            {/* Thin Match Meter + Quiet Readout + Optional Weak Match Tooltip */}
                            <div className="flex shrink-0 flex-col items-start gap-1.5 sm:w-28 sm:items-end">
                              <div className="flex w-full items-center justify-between gap-2 sm:justify-end">
                                <span className="text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                                  {matchPct}% match
                                </span>
                              </div>
                              <Progress
                                value={matchPct}
                                className="h-1 w-24"
                                indicatorClassName={
                                  c.is_weak_match ? "bg-[var(--warning)]" : ""
                                }
                              />
                              {c.is_weak_match && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span>
                                      <Badge variant="warning" className="cursor-help">
                                        weak match
                                      </Badge>
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    Match score is under 64%—included to cover Tier-0 prerequisites
                                    or keep at least 4 courses in the trail.
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs tabular-nums text-[var(--text-secondary)]">
                            <span className="inline-flex items-center gap-1">
                              <Star className="h-3.5 w-3.5 text-[var(--warning)]" strokeWidth={1.75} />
                              {c.course_rating}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                              {c.enrolled_count.toLocaleString()}
                            </span>
                            <span>~{c.estimated_hours}h estimate</span>
                          </div>

                          {/* Details Expand in shadcn Accordion */}
                          <Accordion type="single" collapsible className="mt-2 border-t border-[var(--border)]">
                            <AccordionItem value="details" className="border-b-0">
                              <AccordionTrigger className="py-2 text-xs font-medium text-[var(--primary-text)]">
                                Details
                              </AccordionTrigger>
                              <AccordionContent className="space-y-3 text-xs">
                                <div className="flex flex-wrap gap-1.5">
                                  {(c.why_recommended || []).map((w, idx) => (
                                    <Badge key={idx} variant="neutral">
                                      {w}
                                    </Badge>
                                  ))}
                                </div>

                                <dl className="grid grid-cols-2 gap-3 rounded-[var(--radius-sm)] bg-[var(--background)] p-3 tabular-nums sm:grid-cols-4">
                                  <div>
                                    <dt className="text-[var(--text-secondary)]">Topic fit</dt>
                                    <dd className="font-semibold text-[var(--text-primary)]">
                                      {Math.round((c.content_sim || 0) * 100)}%
                                    </dd>
                                  </div>
                                  <div>
                                    <dt className="text-[var(--text-secondary)]">Skill overlap</dt>
                                    <dd className="font-semibold text-[var(--text-primary)]">
                                      {Math.round((c.skill_overlap || 0) * 100)}%
                                    </dd>
                                  </div>
                                  <div>
                                    <dt className="text-[var(--text-secondary)]">Bayes rating</dt>
                                    <dd className="font-semibold text-[var(--text-primary)]">
                                      {c.bayesian_rating}
                                    </dd>
                                  </div>
                                  <div>
                                    <dt className="text-[var(--text-secondary)]">Level fit</dt>
                                    <dd className="font-semibold text-[var(--text-primary)]">
                                      {Math.round((c.difficulty_fit || 0) * 100)}%
                                    </dd>
                                  </div>
                                </dl>

                                <div className="flex items-center justify-between">
                                  <span className="text-[var(--text-secondary)] tabular-nums">
                                    Topic cluster #{c.cluster_id}
                                  </span>
                                  <Button
                                    variant="link"
                                    size="sm"
                                    className="h-auto p-0 text-xs"
                                    onClick={() => onAskWhyCourse(c.course_title)}
                                  >
                                    <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                                    Ask advisor why
                                  </Button>
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        </Card>
                      </motion.div>
                    );
                  })}
                </motion.div>
              </section>
            );
          })}
        </div>
      )}

      {/* 3. Saved Roadmaps */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Saved roadmaps ({savedList.length})
          </h2>
          <Button variant="link" size="sm" onClick={onRefreshSaved} className="h-auto p-0 text-xs">
            Refresh
          </Button>
        </div>

        {savedLoading ? (
          <SkeletonStack count={2} />
        ) : savedList.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            No saved roadmaps yet. Name your roadmap above and press Save.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
            {savedList.slice(0, 6).map((item) => (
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

      {/* Floating Save Toast with Lottie Success */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 z-40 flex max-w-sm items-center gap-3 rounded-[var(--radius-md)] border border-[var(--success-border)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] shadow-lg sm:bottom-6 sm:left-6"
        >
          <LottieMoment name="success" className="h-7 w-7 shrink-0" label="Saved" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
