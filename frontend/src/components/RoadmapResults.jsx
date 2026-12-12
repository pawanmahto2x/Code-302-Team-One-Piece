import { useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  HelpCircle,
  Star,
  Users,
  X,
} from "lucide-react";
import { downloadTextFile, roadmapToMarkdown } from "../api";
import { ErrorBanner, InfoTooltip, SkeletonStack, useSlowRequestNotice } from "./UiPrimitives";

function plainFitLine(course) {
  const reasons = course?.why_recommended || [];
  if (reasons.length > 0) return reasons[0];
  const tags = (course?.skill_tags || []).slice(0, 2);
  if (tags.length > 0) return `Builds ${tags.join(" and ")} for this stage.`;
  return `Fits ${course.course_difficulty?.toLowerCase() || "this"} stage based on role topic alignment.`;
}

function formatWeeks(weeks) {
  if (weeks == null) return "0";
  const rounded = Math.round(Number(weeks) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export default function RoadmapResults({
  roadmap,
  loading,
  error,
  onRetry,
  onEditGoals,
  constraints,
  onRemoveFilter,
  saveName,
  setSaveName,
  onSave,
  saveNotice,
  savedList,
  savedLoading,
  onLoadSaved,
  onRefreshSaved,
  onAskWhyCourse,
}) {
  const [expandedDetails, setExpandedDetails] = useState({});
  const [skillsOpen, setSkillsOpen] = useState(true);
  const isSlowGenerate = useSlowRequestNotice(loading, 5000);

  const activeFilterCount =
    (constraints.difficulty ? 1 : 0) +
    (constraints.organization ? 1 : 0) +
    constraints.exclude_skills.length +
    (constraints.include_non_english ? 1 : 0);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <ErrorBanner message={error} onRetry={onRetry} />
        <button
          type="button"
          onClick={onEditGoals}
          className="text-sm font-medium text-[var(--accent)] hover:underline"
        >
          Back to profile setup
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl">
        <SkeletonStack count={4} showSlowBanner={isSlowGenerate} />
      </div>
    );
  }

  if (!roadmap) {
    return (
      <div className="mx-auto max-w-2xl border-y border-[var(--border)] py-10 text-left">
        <p className="text-sm text-[var(--text-secondary)]">
          No roadmap generated yet. Start by choosing a target role and your current skills.
        </p>
        <button
          type="button"
          onClick={onEditGoals}
          className="mt-4 inline-flex items-center rounded-[var(--radius-md)] bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
        >
          Create my path
        </button>
      </div>
    );
  }

  const readiness = Math.round(roadmap.skill_gap.readiness_score);

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-20 animate-fade-in">
      {/* 1. Summary First */}
      <section className="space-y-4 border-b border-[var(--border)] pb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="prose-measure space-y-1.5">
            <div className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              {roadmap.target_role} · {roadmap.experience_level}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
              You&apos;re {readiness}% ready for {roadmap.target_role}. Estimated{" "}
              {formatWeeks(roadmap.timeline.total_estimated_weeks)} weeks at{" "}
              {roadmap.timeline.weekly_hours} h/week
            </h1>
            <p className="text-xs tabular-nums text-[var(--text-secondary)]">
              {roadmap.total_courses} courses across 3 stages · {roadmap.timeline.total_estimated_hours}h
              estimate ({roadmap.timeline.is_estimate_note})
            </p>
          </div>

          <button
            type="button"
            onClick={onEditGoals}
            className="self-start rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            Edit goals
          </button>
        </div>

        {/* Clean thin readiness bar */}
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]"
          role="progressbar"
          aria-valuenow={readiness}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Role skill readiness"
        >
          <div
            className="h-full rounded-full bg-[var(--success)] transition-all duration-300"
            style={{ width: `${Math.min(100, roadmap.skill_gap.readiness_score)}%` }}
          />
        </div>

        {/* Save & Export Row */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="text"
            aria-label="Roadmap label"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Name this plan to save..."
            className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] sm:max-w-xs"
          />
          <button
            type="button"
            onClick={onSave}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--accent)] px-3.5 py-1.5 text-sm font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <Bookmark className="h-4 w-4" strokeWidth={1.75} />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `roadmap-${roadmap.target_role.toLowerCase().replace(/\s+/g, "-")}.md`,
                roadmapToMarkdown(roadmap),
                "text/markdown"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            <span>MD</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `roadmap-${roadmap.target_role.toLowerCase().replace(/\s+/g, "-")}.json`,
                JSON.stringify(roadmap, null, 2),
                "application/json"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            <span>JSON</span>
          </button>
        </div>

        {saveNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2 text-sm text-[var(--success)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{saveNotice}</span>
          </div>
        )}
      </section>

      {/* 2. Skill-Gap Snapshot */}
      <section className="space-y-3 border-b border-[var(--border)] pb-6">
        <button
          type="button"
          aria-expanded={skillsOpen}
          onClick={() => setSkillsOpen((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            Skill breakdown ({roadmap.skill_gap.matched_skills.length} matched ·{" "}
            {roadmap.skill_gap.missing_skills.length} to learn ·{" "}
            {roadmap.skill_gap.catalog_gaps.length} not in catalog)
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-secondary)] transition-transform ${
              skillsOpen ? "rotate-180" : ""
            }`}
            strokeWidth={1.75}
          />
        </button>

        {skillsOpen && (
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <div className="text-xs font-medium text-[var(--success)]">
                  Matched ({roadmap.skill_gap.matched_skills.length})
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {roadmap.skill_gap.matched_skills.length === 0 ? (
                    <span className="text-xs text-[var(--text-secondary)]">None selected yet</span>
                  ) : (
                    roadmap.skill_gap.matched_skills.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-xs font-medium text-[var(--success)]"
                      >
                        <Check className="h-3 w-3" strokeWidth={1.75} />
                        {s}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[var(--warning)]">
                  Missing — in catalog ({roadmap.skill_gap.missing_skills.length})
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {roadmap.skill_gap.missing_skills.length === 0 ? (
                    <span className="text-xs text-[var(--text-secondary)]">All covered</span>
                  ) : (
                    roadmap.skill_gap.missing_skills.map((s) => (
                      <span
                        key={s}
                        className="rounded-[var(--radius-sm)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-0.5 text-xs font-medium text-[var(--warning)]"
                      >
                        {s}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[var(--text-secondary)]">
                  Not in catalog ({roadmap.skill_gap.catalog_gaps.length})
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {roadmap.skill_gap.catalog_gaps.length === 0 ? (
                    <span className="text-xs text-[var(--text-secondary)]">None</span>
                  ) : (
                    roadmap.skill_gap.catalog_gaps.map((s) => (
                      <span
                        key={s}
                        className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]"
                      >
                        {s}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            {roadmap.skill_gap.catalog_gap_notice && (
              <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--warning)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span className="prose-measure">{roadmap.skill_gap.catalog_gap_notice}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Removable Active Filters (when applied from advisor) */}
      {activeFilterCount > 0 && (
        <section
          aria-label="Active roadmap filters"
          className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-4 text-xs"
        >
          <span className="font-medium text-[var(--text-secondary)]">Active filters:</span>
          {constraints.difficulty && (
            <button
              type="button"
              onClick={() => onRemoveFilter("difficulty")}
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent-hover)] hover:bg-[var(--surface-muted)]"
            >
              <span>{constraints.difficulty} only</span>
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
          {constraints.organization && (
            <button
              type="button"
              onClick={() => onRemoveFilter("organization")}
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent-hover)] hover:bg-[var(--surface-muted)]"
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
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2.5 py-1 font-medium text-[var(--warning)] hover:opacity-85"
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
              <span>Non-English included</span>
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onRemoveFilter("all")}
            className="ml-auto font-medium text-[var(--accent)] hover:underline"
          >
            Clear all
          </button>
        </section>
      )}

      {/* 4. 3 Stages as a Vertical Timeline with Thin Connecting Line */}
      {roadmap.total_courses === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-6 text-left">
          <p className="text-sm text-[var(--text-secondary)]">
            No courses matched all active filters. Clear filters to restore your sequence.
          </p>
          <button
            type="button"
            onClick={() => onRemoveFilter("all")}
            className="mt-3 text-sm font-medium text-[var(--accent)] hover:underline"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="relative space-y-8 pl-6 sm:pl-7">
          {/* Continuous 1px vertical timeline spine */}
          <div
            aria-hidden="true"
            className="absolute bottom-4 left-2.5 top-2 w-px bg-[var(--border)]"
          />

          {roadmap.stages.map((st) => (
            <section key={st.stage_number} className="relative space-y-3">
              {/* Stage Marker on the Rail */}
              <div
                aria-hidden="true"
                className="absolute -left-6 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--surface)] text-xs font-semibold tabular-nums text-[var(--accent)] sm:-left-7"
              >
                {st.stage_number}
              </div>

              {/* Stage Header */}
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Stage {st.stage_number}: {st.stage_name}
                </h2>
                <span className="inline-flex items-center gap-1 text-xs tabular-nums text-[var(--text-secondary)]">
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                  ~{formatWeeks(st.estimated_weeks)} wks · {st.estimated_hours}h estimate
                </span>
              </div>

              {st.stage_note && (
                <p className="prose-measure text-xs text-[var(--text-secondary)]">{st.stage_note}</p>
              )}

              {/* Course Rows with Hairline Dividers */}
              <div className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
                {st.courses.map((c) => {
                  const isOpen = Boolean(expandedDetails[c.course_id]);
                  return (
                    <article key={c.course_id} className="p-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {c.course_title}
                          </h3>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {c.course_organization} · {c.course_difficulty} ·{" "}
                            {c.course_Certificate_type.toLowerCase()}
                          </div>
                          <p className="prose-measure pt-0.5 text-sm text-[var(--text-secondary)]">
                            {plainFitLine(c)}
                          </p>
                        </div>

                        {/* Quiet Match Number & Optional Weak Match Tooltip */}
                        <div className="flex shrink-0 items-center gap-2.5 sm:flex-col sm:items-end sm:gap-1">
                          <span className="text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                            {Math.round(c.match_score * 100)}% fit
                          </span>
                          {c.is_weak_match && (
                            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-0.5 text-xs font-medium text-[var(--warning)]">
                              <span>weak match</span>
                              <InfoTooltip
                                label="Why is this labeled weak match?"
                                align="right"
                                text="Score is below 64%, kept because your path needs foundational Tier-0 coverage or at least 4 courses."
                              />
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quiet Metadata + Inline Details Toggle */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-[var(--text-secondary)]">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Star className="h-3.5 w-3.5 text-[var(--warning)]" strokeWidth={1.75} />
                            {c.course_rating}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                            {c.enrolled_count.toLocaleString()}
                          </span>
                          <span>~{c.estimated_hours}h est.</span>
                        </div>

                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() =>
                            setExpandedDetails((prev) => ({
                              ...prev,
                              [c.course_id]: !prev[c.course_id],
                            }))
                          }
                          className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                        >
                          <span>{isOpen ? "Hide details" : "Details"}</span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                            strokeWidth={1.75}
                          />
                        </button>
                      </div>

                      {/* Details Expand In-Place */}
                      {isOpen && (
                        <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3 text-xs animate-fade-in">
                          <div className="space-y-1.5">
                            <div className="font-medium text-[var(--text-primary)]">
                              Matching signals
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {(c.why_recommended || []).map((w, idx) => (
                                <span
                                  key={idx}
                                  className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[var(--text-primary)]"
                                >
                                  {w}
                                </span>
                              ))}
                            </div>
                          </div>

                          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--border)] pt-2.5 tabular-nums sm:grid-cols-4">
                            <div>
                              <dt className="text-[var(--text-secondary)]">Topic match</dt>
                              <dd className="font-medium text-[var(--text-primary)]">
                                {Math.round((c.content_sim || 0) * 100)}%
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--text-secondary)]">Skill match</dt>
                              <dd className="font-medium text-[var(--text-primary)]">
                                {Math.round((c.skill_overlap || 0) * 100)}%
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--text-secondary)]">Bayesian rating</dt>
                              <dd className="font-medium text-[var(--text-primary)]">
                                {c.bayesian_rating}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--text-secondary)]">Level fit</dt>
                              <dd className="font-medium text-[var(--text-primary)]">
                                {Math.round((c.difficulty_fit || 0) * 100)}%
                              </dd>
                            </div>
                          </dl>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[var(--text-secondary)] tabular-nums">
                              Topic group #{c.cluster_id}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAskWhyCourse(c.course_title)}
                              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                            >
                              <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>Ask advisor why</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* 5. Saved Roadmaps */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
            Saved roadmaps ({savedList.length})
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
          <SkeletonStack count={2} />
        ) : savedList.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            No saved roadmaps yet. Name your plan above and select Save.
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
    </div>
  );
}
