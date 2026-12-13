import { Suspense, lazy, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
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
import PopularShelf from "@/components/PopularShelf";
import {
  ErrorBanner,
  InfoTooltip,
  SkeletonStack,
  useSlowRequestNotice,
} from "@/components/UiPrimitives";
import { downloadTextFile, roadmapToMarkdown } from "@/api";
import { usePopularShelvesQuery } from "@/hooks/useApiQueries";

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
  roleDomain = "",
  isExamplePersona = false,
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
  onAskWhyCourse,
  onSelectShelfCourse,
}) {
  const [toastMsg, setToastMsg] = useState("");
  const [expandedCourses, setExpandedCourses] = useState({});
  const reducedMotion = useReducedMotion();
  const isSlowGenerate = useSlowRequestNotice(loading, 5000);
  const changedSet = new Set(changedCourseIds);
  const popularRoleQuery = usePopularShelvesQuery({ domain: roleDomain, limit: 8 });

  function toggleCourseExpanded(courseId) {
    setExpandedCourses((prev) => ({ ...prev, [courseId]: !prev[courseId] }));
  }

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
      <div className="w-full space-y-4">
        <ErrorBanner message={error} onRetry={onRetry} />
        <Button variant="outline" onClick={onEditGoals}>
          Back to builder
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="w-full space-y-4">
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
      <Card className="w-full p-8">
        <p className="text-sm text-[var(--text-secondary)]">
          You haven&apos;t built a path yet. Choose a career role and your current skills to map
          your learning path.
        </p>
        <Button className="mt-4" onClick={onEditGoals}>
          Build my path
        </Button>
      </Card>
    );
  }

  const readiness = Math.round(roadmap.skill_gap.readiness_score);
  const matchedCount = (roadmap.skill_gap.matched_skills || []).length;
  const totalRoleSkillsCount =
    matchedCount +
    (roadmap.skill_gap.missing_skills || []).length +
    (roadmap.skill_gap.catalog_gaps || []).length;
  const hasGoalChip = Boolean(roadmap.goal_text);

  return (
    <div className="w-full min-w-0 space-y-8 pb-20">
      {/* Example Persona Banner */}
      {isExamplePersona && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
          <span>Based on an example profile. Edit goals to use yours.</span>
          <button
            type="button"
            onClick={onEditGoals}
            className="font-semibold text-[var(--primary-text)] hover:underline"
          >
            Edit goals
          </button>
        </div>
      )}

      {/* Two-Column Split at >=1280px: Sticky Summary Sidebar (Left) + Your Learning Path Timeline (Right) */}
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-12">
        <aside className="min-w-0 xl:col-span-5 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto">
          {/* 1. Summary Card with Recharts Radial Ring + NumberTicker */}
          <Card className="w-full rounded-[var(--radius-lg)] p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <Suspense
                    fallback={
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-[var(--surface-muted)] text-base font-bold tabular-nums">
                        {readiness}%
                      </div>
                    }
                  >
                    <ReadinessRing readiness={readiness} />
                  </Suspense>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                    <span className="tabular-nums">
                      {matchedCount}/{totalRoleSkillsCount} skills
                    </span>
                    <InfoTooltip
                      label="How readiness is computed"
                      text={`${matchedCount} of ${totalRoleSkillsCount} skills this role needs, based on the skills you selected.`}
                    />
                  </span>
                </div>

                <div className="min-w-0 space-y-1">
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

              <Button variant="outline" size="sm" onClick={onEditGoals} className="shrink-0 self-start">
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
                className="h-9 min-w-[150px] flex-1"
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
            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-3 xl:grid-cols-1">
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
                          0 courses cover {s} in this snapshot. Learn via official docs alongside
                          your learning path.
                        </TooltipContent>
                      </Tooltip>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Goal Focus Chip + Small Collapsed Coverage Notes */}
            {hasGoalChip && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3 text-xs">
                <span className="text-[var(--text-secondary)]">Focus:</span>
                <button
                  type="button"
                  onClick={() => onRemoveFilter("goal_text")}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--primary-soft)] px-2.5 py-1 font-medium text-[var(--primary-text)]"
                >
                  <span>{roadmap.goal_text}</span>
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            )}

            {((roadmap.skill_gap.catalog_gaps || []).length > 0 ||
              (roadmap.skill_gap.thin_coverage || []).length > 0) && (
              <div className="mt-4 space-y-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-secondary)]">
                {(roadmap.skill_gap.catalog_gaps || []).length > 0 && (
                  <p className="prose-measure leading-relaxed">
                    Not covered by this course list: {roadmap.skill_gap.catalog_gaps.join(", ")}.
                    You&apos;ll need another source for these.{" "}
                    <span className="inline-flex align-middle">
                      <InfoTooltip
                        label="Why are these missing?"
                        text="This offline 891-course Coursera snapshot has 0 English courses for those skills, so the recommender omits them instead of returning unrelated topics."
                      />
                    </span>
                  </p>
                )}
                {(roadmap.skill_gap.thin_coverage || []).length > 0 && (
                  <p className="prose-measure leading-relaxed">
                    Thin coverage (1–2 courses): {roadmap.skill_gap.thin_coverage.join(", ")}.{" "}
                    <span className="inline-flex align-middle">
                      <InfoTooltip
                        label="What is thin coverage?"
                        text="Only 1–2 English courses in this catalog snapshot cover these skills, limiting provider variety."
                      />
                    </span>
                  </p>
                )}
              </div>
            )}
          </Card>
        </aside>

        {/* Right Column: Active Filters + Your Learning Path Timeline */}
        <div className="min-w-0 space-y-6 xl:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Your learning path
            </h2>
            <span className="text-xs text-[var(--text-secondary)]">
              Foundations → Core Skills → Career Capstone
            </span>
          </div>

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

          {/* 2. Continuous Vertical Timeline with Teal, Sky & Tangerine Nodes */}
          {roadmap.total_courses === 0 ? (
            <Card className="p-6">
              <p className="text-sm text-[var(--text-secondary)]">
                No courses matched all active filters. Clear filters to restore your learning path.
              </p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => onRemoveFilter("all")}>
                Clear all filters
              </Button>
            </Card>
          ) : (
            <div className="relative space-y-8 pl-7 sm:pl-9">
              {/* Continuous Spine */}
              <div
                aria-hidden="true"
                className="absolute bottom-6 left-3 top-2 w-0.5 rounded-full bg-[var(--border)] sm:left-3.5"
              />

              {roadmap.stages.map((st) => {
                const stStyle = STAGE_THEME[st.stage_number] || STAGE_THEME[3];
                return (
                  <section key={st.stage_number} className="relative space-y-3">
                    {/* Colored Milestone Node */}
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
                        <h3 className="text-base font-semibold text-[var(--text-primary)]">
                          {st.stage_name}
                        </h3>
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
                              className={`w-full min-w-0 p-4 transition-colors ${
                                isUpdated
                                  ? "border-[var(--stage-2)] bg-[var(--stage-2-soft)]/30"
                                  : ""
                              }`}
                            >
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="break-words text-sm font-semibold text-[var(--text-primary)]">
                                      {c.course_title}
                                    </h4>
                                    {isUpdated && (
                                      <Badge variant="neutral">
                                        <Sparkles className="h-3 w-3 text-[var(--stage-2-text)]" strokeWidth={1.75} />
                                        Updated
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="break-words text-xs text-[var(--text-secondary)]">
                                    {c.course_organization} · {c.course_difficulty} ·{" "}
                                    {c.course_Certificate_type.toLowerCase()}
                                  </div>
                                </div>

                                {/* Thin Match Meter + Quiet Readout + Optional Weak Match Tooltip */}
                                <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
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
                                        Match score is under 64%—included to cover Tier-0
                                        prerequisites or keep at least 4 courses in your learning
                                        path.
                                      </TooltipContent>
                                    </Tooltip>
                                  )}
                                </div>
                              </div>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums text-[var(--text-secondary)]">
                                <div className="flex flex-wrap items-center gap-3">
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

                                <button
                                  type="button"
                                  aria-expanded={Boolean(expandedCourses[c.course_id])}
                                  aria-controls={`course-details-${c.course_id}`}
                                  onClick={() => toggleCourseExpanded(c.course_id)}
                                  className="inline-flex items-center gap-1 font-medium text-[var(--primary-text)] hover:underline"
                                >
                                  <span>Details</span>
                                  <ChevronDown
                                    className={`h-4 w-4 transition-transform duration-200 ${
                                      expandedCourses[c.course_id] ? "rotate-180" : ""
                                    }`}
                                    strokeWidth={1.75}
                                  />
                                </button>
                              </div>

                              {/* Expandable Reason, Skill Tags & Score Breakdown */}
                              <AnimatePresence initial={false}>
                                {expandedCourses[c.course_id] && (
                                  <motion.div
                                    id={`course-details-${c.course_id}`}
                                    initial={reducedMotion ? false : { height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
                                    transition={{ duration: 0.2, ease: "easeOut" }}
                                    className="overflow-hidden"
                                  >
                                    <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3 text-xs">
                                      <p className="prose-measure text-sm text-[var(--text-secondary)]">
                                        {plainFitLine(c)}
                                      </p>

                                      <div className="flex flex-wrap gap-1.5">
                                        {(c.why_recommended || []).map((w, idx) => (
                                          <Badge key={`why-${idx}`} variant="neutral">
                                            {w}
                                          </Badge>
                                        ))}
                                        {(c.skill_tags || []).map((tag) => (
                                          <Badge key={`tag-${tag}`} variant="neutral">
                                            {tag}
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
                                          <dt className="text-[var(--text-secondary)]">
                                            Skill overlap
                                          </dt>
                                          <dd className="font-semibold text-[var(--text-primary)]">
                                            {Math.round((c.skill_overlap || 0) * 100)}%
                                          </dd>
                                        </div>
                                        <div>
                                          <dt className="text-[var(--text-secondary)]">
                                            Bayes rating
                                          </dt>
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
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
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
        </div>
      </div>

      {/* 3. Popular in Role Domain Shelf (strictly non-ML discovery shelf) */}
      <div className="border-t border-[var(--border)] pt-6">
        <PopularShelf
          title={roleDomain ? `Popular in ${roleDomain}` : "Popular in this field"}
          subtitle="Sorted by learner enrollments (not factored into match %)"
          courses={popularRoleQuery.data?.popular_with_learners || []}
          loading={popularRoleQuery.isPending}
          error={popularRoleQuery.error?.message}
          onRetry={() => popularRoleQuery.refetch()}
          onSelectCourse={onSelectShelfCourse}
        />
      </div>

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
