import { useMemo, useState } from "react";
import {
  ArrowRight,
  Brain,
  Briefcase,
  Check,
  ChevronsUpDown,
  Cloud,
  Code2,
  Compass,
  HeartPulse,
  Palette,
  Plus,
  Shield,
  Users,
  X,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { BorderBeam } from "@/components/magic/BorderBeam";
import { ShimmerButton } from "@/components/magic/ShimmerButton";
import PopularShelf from "@/components/PopularShelf";
import TrailHeroSvg from "@/components/TrailHeroSvg";
import { ErrorBanner } from "@/components/UiPrimitives";
import {
  useAfterPaint,
  usePopularShelvesQuery,
  useSkillsQuery,
} from "@/hooks/useApiQueries";
import { useAppStore } from "@/store/useAppStore";

const DOMAIN_ICONS = {
  "Data & AI": Brain,
  "Software Engineering": Code2,
  "Cloud & DevOps": Cloud,
  Cybersecurity: Shield,
  "Business & Finance": Briefcase,
  "Design & Creative": Palette,
  "Healthcare & Life Sciences": HeartPulse,
  "Leadership & Management": Users,
};

const LEVEL_OPTIONS = [
  { value: "Beginner", desc: "Foundations first" },
  { value: "Mixed", desc: "Intro + applied mix" },
  { value: "Intermediate", desc: "Applied projects" },
  { value: "Advanced", desc: "Capstone tracks" },
];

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
    desc: "Adjust difficulty or providers via the advisor sheet and save paths in My saved paths.",
  },
];

export default function RoadmapLanding({
  personas,
  roles,
  rolesLoading,
  rolesError,
  onRetryRoles,
  targetRole,
  setTargetRole,
  userSkills,
  setUserSkills,
  experienceLevel,
  setExperienceLevel,
  weeklyHours,
  setWeeklyHours,
  goalText,
  setGoalText,
  submitting,
  onSelectPersona,
  onSubmit,
}) {
  const afterPaint = useAfterPaint();
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setExplorePrefillQuery = useAppStore((s) => s.setExplorePrefillQuery);

  const popularAllQuery = usePopularShelvesQuery({ limit: 8, enabled: afterPaint });
  const popularBegQuery = usePopularShelvesQuery({
    level: "Beginner",
    limit: 8,
    enabled: afterPaint,
  });
  const skillsCatalogQuery = useSkillsQuery({ enabled: afterPaint });

  const [roleOpen, setRoleOpen] = useState(false);
  const [skillSearchOpen, setSkillSearchOpen] = useState(false);
  const [skillQuery, setSkillQuery] = useState("");

  const roleNames = useMemo(() => Object.keys(roles || {}), [roles]);
  const currentRoleInfo = roles?.[targetRole] || {};
  const RoleIcon = DOMAIN_ICONS[currentRoleInfo.domain] || Compass;

  const coreSkillsList = currentRoleInfo.core_skills || [];
  const advancedSkillsList = currentRoleInfo.advanced_skills || [];
  const catalogSkills = skillsCatalogQuery.data?.skills || [];

  const roleSkillLowerSet = useMemo(
    () => new Set([...coreSkillsList, ...advancedSkillsList].map((s) => s.toLowerCase())),
    [coreSkillsList, advancedSkillsList]
  );

  const extraSelectedSkills = useMemo(
    () => userSkills.filter((s) => !roleSkillLowerSet.has(s.toLowerCase())),
    [userSkills, roleSkillLowerSet]
  );

  function toggleSkill(skill) {
    setUserSkills((prev) =>
      prev.some((s) => s.toLowerCase() === skill.toLowerCase())
        ? prev.filter((s) => s.toLowerCase() !== skill.toLowerCase())
        : [...prev, skill]
    );
  }

  function addSkillByName(skillName) {
    const clean = (skillName || "").trim();
    if (!clean) return;
    setUserSkills((prev) =>
      prev.some((s) => s.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
    );
    setSkillQuery("");
    setSkillSearchOpen(false);
  }

  function handleSelectShelfCourse(course) {
    setExplorePrefillQuery({
      query: course.course_title,
      skills: (course.skill_tags || []).slice(0, 2),
    });
    setActiveTab("explore");
  }

  const approxWeeks = Math.max(1, Math.round(135 / Math.max(1, Number(weeklyHours) || 10)));
  const skillsSummaryText =
    userSkills.length === 0
      ? "None yet"
      : userSkills.length === 1
      ? "1 skill selected"
      : `${userSkills.length} skills selected`;

  return (
    <div className="w-full min-w-0 space-y-[clamp(28px,3.5vw,56px)]">
      {/* Two-Column Split at >=1024px: Left Hero + Path Illustration | Right Inline Path Builder Form */}
      <div className="grid grid-cols-1 items-start gap-[clamp(24px,3vw,48px)] lg:grid-cols-12">
        <section className="min-w-0 space-y-6 lg:col-span-5" aria-label="Introduction and learning path overview">
          <div className="space-y-4">
            <div className="space-y-3">
              <h1 className="fluid-hero-title font-bold text-[var(--text-primary)]">
                Pick a career. Get your learning path.
              </h1>
              <p className="prose-measure text-[clamp(15px,0.95rem+0.2vw,18px)] leading-relaxed text-[var(--text-secondary)]">
                891 real courses, ranked by a trained recommender and ordered from basics to
                job-ready.
              </p>
            </div>

            {/* Demoted Example Presets as Quiet Text Links */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs text-[var(--text-secondary)]">
              <span>Or try an example:</span>
              {personas.map((p, idx) => (
                <span key={p.id} className="inline-flex items-center gap-2">
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <button
                    type="button"
                    onClick={() => onSelectPersona(p)}
                    className="font-medium text-[var(--primary-text)] underline-offset-4 hover:underline"
                  >
                    {p.label}
                  </button>
                </span>
              ))}
            </div>
          </div>

          <TrailHeroSvg />
        </section>

        {/* Inline Landing Path Builder Form */}
        <section
          id="path-builder-form"
          aria-label="Build your learning path"
          className="min-w-0 w-full lg:col-span-7"
        >
          <Card className="relative w-full overflow-hidden rounded-[var(--radius-lg)]">
            <BorderBeam duration={10} />
            <CardContent className="p-5 sm:p-7">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSubmit();
              }}
              className="space-y-6"
            >
              {/* 1. Target Career Role (Searchable Combobox) */}
              <div className="space-y-2">
                <label
                  id="landing-role-label"
                  htmlFor="landing-role-trigger"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Target career role
                </label>

                {rolesError && <ErrorBanner message={rolesError} onRetry={onRetryRoles} />}

                {rolesLoading ? (
                  <Skeleton className="h-12 w-full rounded-[var(--radius-sm)]" />
                ) : (
                  <Popover open={roleOpen} onOpenChange={setRoleOpen}>
                    <PopoverTrigger asChild>
                      <button
                        id="landing-role-trigger"
                        type="button"
                        role="combobox"
                        aria-labelledby="landing-role-label"
                        aria-expanded={roleOpen}
                        className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--surface-muted)]/60"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <RoleIcon
                            className="h-4 w-4 shrink-0 text-[var(--stage-1-text)]"
                            strokeWidth={1.75}
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                              {targetRole}
                            </span>
                            {currentRoleInfo.description && (
                              <span className="block truncate text-xs text-[var(--text-secondary)]">
                                {currentRoleInfo.description}
                              </span>
                            )}
                          </span>
                        </span>
                        <ChevronsUpDown
                          className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                          strokeWidth={1.75}
                        />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-0">
                      <Command className="border-0">
                        <CommandInput placeholder="Search 15 career roles..." />
                        <CommandList>
                          <CommandEmpty>No career roles matched your search.</CommandEmpty>
                          <CommandGroup heading="15 Career Profiles">
                            {roleNames.map((name) => {
                              const info = roles[name] || {};
                              const Icon = DOMAIN_ICONS[info.domain] || Compass;
                              const selected = targetRole === name;
                              return (
                                <CommandItem
                                  key={name}
                                  value={`${name} ${info.domain || ""} ${info.description || ""}`}
                                  onSelect={() => {
                                    setTargetRole(name);
                                    setRoleOpen(false);
                                  }}
                                >
                                  <Icon
                                    className="h-4 w-4 shrink-0 text-[var(--stage-1-text)]"
                                    strokeWidth={1.75}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-sm font-medium text-[var(--text-primary)]">
                                      {name}
                                    </div>
                                    <div className="truncate text-xs text-[var(--text-secondary)]">
                                      {info.description}
                                    </div>
                                  </div>
                                  {selected && (
                                    <Check
                                      className="h-4 w-4 shrink-0 text-[var(--primary-text)]"
                                      strokeWidth={2}
                                    />
                                  )}
                                </CommandItem>
                              );
                            })}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                )}
              </div>

              {/* 2. Skills You Already Have (Grouped Role Chips + None yet + Searchable Add from GET /api/skills) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Skills you already have
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={userSkills.length === 0}
                      onClick={() => setUserSkills([])}
                      className={`inline-flex h-7 items-center rounded-[var(--radius-sm)] border px-2.5 text-xs font-medium transition-colors ${
                        userSkills.length === 0
                          ? "border-[var(--primary)]/50 bg-[var(--primary-soft)] text-[var(--primary-text)]"
                          : "border-[var(--border)] bg-[var(--background)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
                      }`}
                    >
                      None yet
                    </button>

                    {/* Searchable Add Skill Combobox (/api/skills) */}
                    <Popover open={skillSearchOpen} onOpenChange={setSkillSearchOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label="Add another skill from catalog"
                          aria-expanded={skillSearchOpen}
                          className="h-7 gap-1 px-2.5 text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Add skill</span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="end" className="w-[clamp(260px,24vw,340px)] p-0">
                        <Command className="border-0">
                          <CommandInput
                            value={skillQuery}
                            onValueChange={setSkillQuery}
                            placeholder="Search 140+ skills (e.g., SQL, Git)..."
                          />
                          <CommandList>
                            <CommandEmpty>
                              {skillQuery.trim() ? (
                                <button
                                  type="button"
                                  onClick={() => addSkillByName(skillQuery)}
                                  className="inline-flex items-center gap-1 font-medium text-[var(--primary-text)] hover:underline"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Add &ldquo;{skillQuery.trim()}&rdquo;
                                </button>
                              ) : (
                                "No skills found."
                              )}
                            </CommandEmpty>
                            <CommandGroup heading="Catalog Skills">
                              {catalogSkills.map((item) => {
                                const already = userSkills.some(
                                  (u) => u.toLowerCase() === item.skill.toLowerCase()
                                );
                                return (
                                  <CommandItem
                                    key={item.skill}
                                    value={item.skill}
                                    onSelect={() => addSkillByName(item.skill)}
                                  >
                                    <span className="flex-1 text-sm">{item.skill}</span>
                                    <span className="text-[11px] tabular-nums text-[var(--text-secondary)]">
                                      {item.english_course_count} courses
                                    </span>
                                    {already && (
                                      <Check
                                        className="h-3.5 w-3.5 text-[var(--success)]"
                                        strokeWidth={2}
                                      />
                                    )}
                                  </CommandItem>
                                );
                              })}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                {coreSkillsList.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                      Core skills for {targetRole}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {coreSkillsList.map((sk) => {
                        const active = userSkills.some(
                          (u) => u.toLowerCase() === sk.toLowerCase()
                        );
                        return (
                          <button
                            key={sk}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleSkill(sk)}
                            className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs transition-colors ${
                              active
                                ? "border-[var(--success-border)] bg-[var(--success-bg)] font-medium text-[var(--success)]"
                                : "border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                            }`}
                          >
                            {active ? (
                              <Check className="h-3 w-3" strokeWidth={2} />
                            ) : (
                              <Plus
                                className="h-3 w-3 text-[var(--text-secondary)]"
                                strokeWidth={1.75}
                              />
                            )}
                            <span>{sk}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {advancedSkillsList.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                      Specialized skills
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {advancedSkillsList.map((sk) => {
                        const active = userSkills.some(
                          (u) => u.toLowerCase() === sk.toLowerCase()
                        );
                        return (
                          <button
                            key={sk}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleSkill(sk)}
                            className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs transition-colors ${
                              active
                                ? "border-[var(--success-border)] bg-[var(--success-bg)] font-medium text-[var(--success)]"
                                : "border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                            }`}
                          >
                            {active ? (
                              <Check className="h-3 w-3" strokeWidth={2} />
                            ) : (
                              <Plus
                                className="h-3 w-3 text-[var(--text-secondary)]"
                                strokeWidth={1.75}
                              />
                            )}
                            <span>{sk}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {extraSelectedSkills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-[var(--text-secondary)]">Added:</span>
                    {extraSelectedSkills.map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-1 text-xs font-medium text-[var(--success)]"
                      >
                        <span>{sk}</span>
                        <button
                          type="button"
                          onClick={() => toggleSkill(sk)}
                          aria-label={`Remove ${sk}`}
                          className="rounded-sm p-0.5 hover:bg-black/10"
                        >
                          <X className="h-3 w-3" strokeWidth={1.75} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Level Segmented Control + Weekly Hours Slider */}
              <div className="grid grid-cols-1 gap-5 border-t border-[var(--border)] pt-5 sm:grid-cols-12">
                <div className="space-y-2 sm:col-span-7">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Current level
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Current experience level"
                    className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-muted)] p-1 sm:grid-cols-4"
                  >
                    {LEVEL_OPTIONS.map((opt) => {
                      const selected = experienceLevel === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setExperienceLevel(opt.value)}
                          className={`rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            selected
                              ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {opt.value}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 sm:col-span-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor="landing-hours-slider"
                      className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      Weekly pace
                    </label>
                    <span className="text-xs font-semibold tabular-nums text-[var(--primary-text)]">
                      {weeklyHours} h/week
                    </span>
                  </div>
                  <input
                    id="landing-hours-slider"
                    type="range"
                    min={2}
                    max={40}
                    value={weeklyHours}
                    onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    className="mt-2 w-full accent-[var(--primary)]"
                  />
                  <div className="flex justify-between text-[11px] tabular-nums text-[var(--text-secondary)]">
                    <span>2 h/wk</span>
                    <span>20 h/wk</span>
                    <span>40 h/wk</span>
                  </div>
                </div>
              </div>

              {/* 4. Optional Specific Goal Text */}
              <div className="space-y-1.5">
                <label
                  htmlFor="landing-goal-text"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Anything specific you want to learn? (optional)
                </label>
                <Input
                  id="landing-goal-text"
                  value={goalText}
                  onChange={(e) => setGoalText(e.target.value)}
                  placeholder="(e.g. computer vision, SQL for finance)"
                />
              </div>

              {/* Live Preview Line + Submit Action */}
              <div className="flex flex-col gap-4 border-t border-[var(--border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p
                  aria-live="polite"
                  className="prose-measure text-xs leading-relaxed tabular-nums text-[var(--text-secondary)]"
                >
                  <strong className="text-[var(--text-primary)]">{targetRole}</strong> ·{" "}
                  {skillsSummaryText} · {experienceLevel} · about{" "}
                  <strong className="text-[var(--text-primary)]">{approxWeeks} weeks</strong> at{" "}
                  {weeklyHours} h/week (estimate)
                  {goalText.trim() ? ` · Focus: "${goalText.trim()}"` : ""}
                </p>

                <ShimmerButton
                  type="submit"
                  disabled={submitting || rolesLoading}
                  className="shrink-0"
                >
                  <span>{submitting ? "Building path..." : "Build my path"}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </ShimmerButton>
              </div>
            </form>
          </CardContent>
        </Card>
      </section>
      </div>

      {/* About this project in shadcn Accordion (collapsed by default) */}
      <section className="w-full border-t border-[var(--border)] pt-4">
        <Accordion type="single" collapsible>
          <AccordionItem value="about" className="border-b-0">
            <AccordionTrigger className="text-sm font-medium text-[var(--text-primary)]">
              About this project
            </AccordionTrigger>
            <AccordionContent className="grid grid-cols-1 gap-6 pt-2 lg:grid-cols-12">
              <div className="prose-measure space-y-1.5 lg:col-span-5">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">The Problem</h3>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Students face choice overload across 891 online courses with compressed star
                  ratings and overlapping titles. CareerPath Recommender compares your skills
                  against 15 career profiles, surfaces 0-course catalog gaps honestly, and builds
                  a 3-stage learning path using TF-IDF + SVD matching and diversity re-ranking
                  (Code302 - Team One Piece (TEAM15)).
                </p>
              </div>

              <div className="space-y-2 lg:col-span-7">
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

      {/* Popular Discovery Shelves (deferred after paint; non-ML browse shelves) */}
      <div className="w-full space-y-8 border-t border-[var(--border)] pt-6">
        <PopularShelf
          title="Popular with learners"
          subtitle="English courses sorted by enrollment"
          courses={popularAllQuery.data?.popular_with_learners || []}
          loading={popularAllQuery.isPending}
          error={popularAllQuery.error?.message}
          onRetry={() => popularAllQuery.refetch()}
          onSelectCourse={handleSelectShelfCourse}
        />

        <PopularShelf
          title="Top rated for beginners"
          subtitle="Sorted by Bayesian-smoothed rating"
          courses={popularBegQuery.data?.top_rated || []}
          loading={popularBegQuery.isPending}
          error={popularBegQuery.error?.message}
          onRetry={() => popularBegQuery.refetch()}
          onSelectCourse={handleSelectShelfCourse}
        />
      </div>
    </div>
  );
}
