import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Building2,
  ChevronDown,
  Command as CommandIcon,
  Filter,
  Globe,
  Layers,
  Search,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { LottieMoment } from "@/components/LottieMoment";
import PopularShelf from "@/components/PopularShelf";
import {
  ErrorBanner,
  InfoTooltip,
  SkeletonStack,
  useSlowRequestNotice,
} from "@/components/UiPrimitives";
import { usePopularShelvesQuery, useRecommendQuery } from "@/hooks/useApiQueries";
import { useAppStore } from "@/store/useAppStore";

const QUICK_SEARCH_PRESETS = [
  { query: "machine learning python", skills: ["Python", "Machine Learning"], label: "Machine Learning with Python" },
  { query: "data analysis sql excel tableau", skills: ["SQL", "Excel", "Data Visualization"], label: "Data Analysis & BI Tools" },
  { query: "cloud architecture aws google cloud", skills: ["Cloud Computing", "AWS"], label: "Cloud Architecture (AWS & GCP)" },
  { query: "cybersecurity networking risk", skills: ["Cybersecurity", "Networking"], label: "Cybersecurity & Networking" },
  { query: "ux ui web design typography", skills: ["UX/UI Design", "HTML & CSS"], label: "UX/UI & Web Design" },
];

export default function ExploreTab({ commandDialogTrigger = 0 }) {
  const explorePrefillQuery = useAppStore((s) => s.explorePrefillQuery);
  const setExplorePrefillQuery = useAppStore((s) => s.setExplorePrefillQuery);
  const reducedMotion = useReducedMotion();

  const [queryInput, setQueryInput] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [certificateType, setCertificateType] = useState("");
  const [organization, setOrganization] = useState("");
  const [useMmr, setUseMmr] = useState(true);
  const [includeNonEnglish, setIncludeNonEnglish] = useState(false);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteInput, setPaletteInput] = useState("");
  const [diffOpen, setDiffOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);
  const [orgOpen, setOrgOpen] = useState(false);
  const [expandedCourses, setExpandedCourses] = useState({});
  const [submittedPayload, setSubmittedPayload] = useState(null);

  useEffect(() => {
    if (commandDialogTrigger > 0) {
      setPaletteOpen(true);
    }
  }, [commandDialogTrigger]);

  useEffect(() => {
    if (!explorePrefillQuery) return;
    const q = explorePrefillQuery.query || "";
    const sk = explorePrefillQuery.skills || [];
    setQueryInput(q);
    setSkillsText(sk.join(", "));
    setSubmittedPayload({
      query: q,
      skills: sk,
      target_difficulty: null,
      difficulty: null,
      certificate_type: null,
      organization: null,
      use_mmr: true,
      include_non_english: false,
      top_k: 12,
    });
    setExplorePrefillQuery(null);
  }, [explorePrefillQuery, setExplorePrefillQuery]);

  const popularQuery = usePopularShelvesQuery({ limit: 8 });
  const recommendQuery = useRecommendQuery(submittedPayload);
  const isSlow = useSlowRequestNotice(recommendQuery.isFetching, 5000);
  const results = recommendQuery.data;
  const hasSearched = Boolean(submittedPayload);

  function toggleCourseExpanded(courseId) {
    setExpandedCourses((prev) => ({ ...prev, [courseId]: !prev[courseId] }));
  }

  function triggerSearch(overrides = {}) {
    const nextQ = overrides.query !== undefined ? overrides.query : queryInput;
    const nextSkillsStr = overrides.skillsText !== undefined ? overrides.skillsText : skillsText;
    const nextDiff = overrides.difficulty !== undefined ? overrides.difficulty : difficulty;
    const nextCert =
      overrides.certificateType !== undefined ? overrides.certificateType : certificateType;
    const nextOrg = overrides.organization !== undefined ? overrides.organization : organization;
    const nextMmr = overrides.useMmr !== undefined ? overrides.useMmr : useMmr;
    const nextNonEn =
      overrides.includeNonEnglish !== undefined ? overrides.includeNonEnglish : includeNonEnglish;

    const skills = Array.isArray(overrides.skills)
      ? overrides.skills
      : nextSkillsStr
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    setSubmittedPayload({
      query: nextQ,
      skills,
      target_difficulty: nextDiff || null,
      difficulty: nextDiff || null,
      certificate_type: nextCert || null,
      organization: nextOrg.trim() || null,
      use_mmr: nextMmr,
      include_non_english: nextNonEn,
      top_k: 12,
    });
  }

  function resetToShelves() {
    setQueryInput("");
    setSkillsText("");
    setDifficulty("");
    setCertificateType("");
    setOrganization("");
    setIncludeNonEnglish(false);
    setUseMmr(true);
    setSubmittedPayload(null);
  }

  function clearFilters() {
    setDifficulty("");
    setCertificateType("");
    setOrganization("");
    setIncludeNonEnglish(false);
    setUseMmr(true);
    triggerSearch({
      difficulty: "",
      certificateType: "",
      organization: "",
      includeNonEnglish: false,
      useMmr: true,
    });
  }

  const hasFilters = Boolean(difficulty || certificateType || organization.trim() || includeNonEnglish);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header + Cmd+K Command Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="prose-measure space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-[32px] sm:leading-tight">
            Explore Courses
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Command search across 891 courses with live filter popovers and match meters.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setPaletteOpen(true)}
          className="self-start text-xs text-[var(--text-secondary)]"
        >
          <CommandIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Command Search</span>
          <kbd className="ml-1 rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold">
            Ctrl+K
          </kbd>
        </Button>
      </div>

      {/* Inline Search + Filter Popovers */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          triggerSearch();
        }}
        className="space-y-3 border-b border-[var(--border)] pb-5"
        aria-label="Course search and filters"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              strokeWidth={1.75}
            />
            <Input
              aria-label="Search topic or keywords"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search topic (e.g., deep learning, sql, cloud)..."
              className="pl-9"
            />
          </div>
          <Input
            aria-label="Desired skills"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="Skills (Python, SQL)"
            className="sm:w-52"
          />
          <Button type="submit" disabled={recommendQuery.isFetching}>
            {recommendQuery.isFetching ? "Searching..." : "Search"}
          </Button>
        </div>

        {/* Filter Popover Triggers */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Difficulty Popover */}
          <Popover open={diffOpen} onOpenChange={setDiffOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs">
                <Filter className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{difficulty ? `Level: ${difficulty}` : "Difficulty"}</span>
                <ChevronDown className="h-3 w-3" strokeWidth={1.75} />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-48 p-2">
              <div className="space-y-1">
                {["", "Beginner", "Mixed", "Intermediate", "Advanced"].map((lvl) => (
                  <button
                    key={lvl || "all"}
                    type="button"
                    onClick={() => {
                      setDifficulty(lvl);
                      setDiffOpen(false);
                      triggerSearch({ difficulty: lvl });
                    }}
                    className={`flex w-full items-center rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs ${
                      difficulty === lvl
                        ? "bg-[var(--primary-soft)] font-semibold text-[var(--primary-text)]"
                        : "hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    {lvl || "All levels"}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          {/* Certificate Popover */}
          <Popover open={certOpen} onOpenChange={setCertOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs">
                <Layers className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>
                  {certificateType ? certificateType.toLowerCase() : "Certificate"}
                </span>
                <ChevronDown className="h-3 w-3" strokeWidth={1.75} />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-56 p-2">
              <div className="space-y-1">
                {[
                  { val: "", label: "All program types" },
                  { val: "COURSE", label: "Single course" },
                  { val: "SPECIALIZATION", label: "Specialization" },
                  { val: "PROFESSIONAL CERTIFICATE", label: "Professional certificate" },
                ].map((opt) => (
                  <button
                    key={opt.val || "all"}
                    type="button"
                    onClick={() => {
                      setCertificateType(opt.val);
                      setCertOpen(false);
                      triggerSearch({ certificateType: opt.val });
                    }}
                    className={`flex w-full items-center rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs ${
                      certificateType === opt.val
                        ? "bg-[var(--primary-soft)] font-semibold text-[var(--primary-text)]"
                        : "hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          {/* Organization Popover */}
          <Popover open={orgOpen} onOpenChange={setOrgOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs">
                <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{organization.trim() ? `Org: ${organization}` : "Organization"}</span>
                <ChevronDown className="h-3 w-3" strokeWidth={1.75} />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 space-y-2 p-3">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Filter by organization
              </label>
              <div className="flex gap-1.5">
                <Input
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Google, IBM, Stanford..."
                  className="h-8 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  className="h-8"
                  onClick={() => {
                    setOrgOpen(false);
                    triggerSearch({ organization });
                  }}
                >
                  Apply
                </Button>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {["Google", "IBM", "deeplearning.ai", "Stanford University"].map((org) => (
                  <button
                    key={org}
                    type="button"
                    onClick={() => {
                      setOrganization(org);
                      setOrgOpen(false);
                      triggerSearch({ organization: org });
                    }}
                    className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--background)] px-2 py-0.5 text-[11px] hover:bg-[var(--surface-muted)]"
                  >
                    {org}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          {/* Language & Diversity Popover */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs">
                <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>
                  {includeNonEnglish ? "All languages" : "English"} · {useMmr ? "MMR On" : "MMR Off"}
                </span>
                <ChevronDown className="h-3 w-3" strokeWidth={1.75} />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 space-y-3 p-3 text-xs">
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="flex items-center gap-1 font-medium">
                  <span>Variety balancing (MMR)</span>
                  <InfoTooltip
                    label="What is MMR?"
                    text="Maximal Marginal Relevance (λ=0.7) penalizes near-duplicate recommendations."
                  />
                </span>
                <input
                  type="checkbox"
                  checked={useMmr}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setUseMmr(next);
                    triggerSearch({ useMmr: next });
                  }}
                  className="accent-[var(--primary)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="font-medium">Include non-English courses</span>
                <input
                  type="checkbox"
                  checked={includeNonEnglish}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setIncludeNonEnglish(next);
                    triggerSearch({ includeNonEnglish: next });
                  }}
                  className="accent-[var(--primary)]"
                />
              </label>
            </PopoverContent>
          </Popover>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs">
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              Reset filters
            </Button>
          )}
          {hasSearched && (
            <Button variant="ghost" size="sm" onClick={resetToShelves} className="h-8 text-xs">
              Browse popular shelves
            </Button>
          )}
        </div>
      </form>

      {/* Command Palette Modal (Cmd/Ctrl+K) */}
      <Dialog open={paletteOpen} onOpenChange={setPaletteOpen}>
        <DialogContent className="p-0" showClose={false}>
          <DialogHeader className="sr-only">
            <DialogTitle>Command Course Search</DialogTitle>
            <DialogDescription>Jump to a topic preset or search the 891-course catalog.</DialogDescription>
          </DialogHeader>
          <Command className="border-0">
            <CommandInput
              value={paletteInput}
              onValueChange={setPaletteInput}
              placeholder="Type a skill or topic and press Enter..."
              onKeyDown={(e) => {
                if (e.key === "Enter" && paletteInput.trim()) {
                  setQueryInput(paletteInput.trim());
                  setSkillsText("");
                  setPaletteOpen(false);
                  triggerSearch({ query: paletteInput.trim(), skills: [] });
                }
              }}
            />
            <CommandList>
              <CommandEmpty>Press Enter to search for &ldquo;{paletteInput}&rdquo;.</CommandEmpty>
              <CommandGroup heading="Suggested Searches">
                {QUICK_SEARCH_PRESETS.map((preset) => (
                  <CommandItem
                    key={preset.label}
                    value={`${preset.label} ${preset.query}`}
                    onSelect={() => {
                      setQueryInput(preset.query);
                      setSkillsText(preset.skills.join(", "));
                      setPaletteOpen(false);
                      triggerSearch({ query: preset.query, skills: preset.skills });
                    }}
                  >
                    <Sparkles className="h-4 w-4 text-[var(--primary-text)]" strokeWidth={1.75} />
                    <div>
                      <div className="text-sm font-medium">{preset.label}</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {preset.skills.join(" · ")}
                      </div>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>

      {/* Default Discovery View (Before Searching) OR ML Search Results */}
      {!hasSearched ? (
        <div className="space-y-8 pt-2">
          <PopularShelf
            title="Popular with learners"
            subtitle="English courses sorted by enrollment"
            courses={popularQuery.data?.popular_with_learners || []}
            loading={popularQuery.isPending}
            error={popularQuery.error?.message}
            onRetry={() => popularQuery.refetch()}
            onSelectCourse={(c) => {
              const sk = (c.skill_tags || []).slice(0, 2);
              setQueryInput(c.course_title);
              setSkillsText(sk.join(", "));
              triggerSearch({ query: c.course_title, skills: sk });
            }}
          />

          <PopularShelf
            title="Top rated courses"
            subtitle="Sorted by Bayesian-smoothed rating"
            courses={popularQuery.data?.top_rated || []}
            loading={popularQuery.isPending}
            error={popularQuery.error?.message}
            onRetry={() => popularQuery.refetch()}
            onSelectCourse={(c) => {
              const sk = (c.skill_tags || []).slice(0, 2);
              setQueryInput(c.course_title);
              setSkillsText(sk.join(", "));
              triggerSearch({ query: c.course_title, skills: sk });
            }}
          />
        </div>
      ) : (
        <>
          {recommendQuery.error && (
            <ErrorBanner
              message={recommendQuery.error.message || "Search failed."}
              onRetry={() => recommendQuery.refetch()}
            />
          )}

          {recommendQuery.isFetching ? (
            <SkeletonStack count={4} showSlowBanner={isSlow} />
          ) : (
            results && (
              <section className="space-y-4" aria-label="Course recommendations">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-[var(--text-secondary)]">
                  <span>
                    Showing <strong>{results.count}</strong> courses ·{" "}
                    {results.include_non_english ? "All languages" : "English only"} · Variety{" "}
                    {results.use_mmr ? "On" : "Off"}
                  </span>
                  <span>Found in {results.latency_ms} ms</span>
                </div>

                {results.count === 0 ? (
                  <Card className="flex flex-col items-start gap-3 p-6">
                    <LottieMoment name="empty" className="h-16 w-16" label="No matching courses" />
                    <div className="space-y-1">
                      <h2 className="text-base font-semibold text-[var(--text-primary)]">
                        No courses matched your filters
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)]">
                        Try clearing organization, difficulty, or certificate filters.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={clearFilters}>
                        Clear all filters
                      </Button>
                      <Button variant="ghost" size="sm" onClick={resetToShelves}>
                        Back to popular shelves
                      </Button>
                    </div>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {results.recommendations.map((c) => {
                      const matchPct = Math.round(c.match_score * 100);
                      const isExpanded = Boolean(expandedCourses[c.course_id]);
                      return (
                        <Card key={c.course_id} className="p-4">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 flex-1 space-y-1">
                              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                                {c.course_title}
                              </h2>
                              <div className="text-xs text-[var(--text-secondary)]">
                                {c.course_organization} · {c.course_difficulty} ·{" "}
                                {c.course_Certificate_type.toLowerCase()} · {c.language}
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-col items-start gap-1 sm:w-28 sm:items-end">
                              <span className="text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                                {matchPct}% match
                              </span>
                              <Progress value={matchPct} className="h-1 w-24" />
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
                              {c.estimated_hours ? <span>~{c.estimated_hours}h estimate</span> : null}
                            </div>

                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              aria-controls={`explore-details-${c.course_id}`}
                              onClick={() => toggleCourseExpanded(c.course_id)}
                              className="inline-flex items-center gap-1 font-medium text-[var(--primary-text)] hover:underline"
                            >
                              <span>Details</span>
                              <ChevronDown
                                className={`h-4 w-4 transition-transform duration-200 ${
                                  isExpanded ? "rotate-180" : ""
                                }`}
                                strokeWidth={1.75}
                              />
                            </button>
                          </div>

                          <AnimatePresence initial={false}>
                            {isExpanded && (
                              <motion.div
                                id={`explore-details-${c.course_id}`}
                                initial={reducedMotion ? false : { height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
                                transition={{ duration: 0.2, ease: "easeOut" }}
                                className="overflow-hidden"
                              >
                                <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3 text-xs">
                                  <p className="prose-measure text-sm text-[var(--text-secondary)]">
                                    {(c.why_recommended && c.why_recommended[0]) || c.enriched_description}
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
                                        {Math.round(c.content_sim * 100)}%
                                      </dd>
                                    </div>
                                    <div>
                                      <dt className="text-[var(--text-secondary)]">Skill overlap</dt>
                                      <dd className="font-semibold text-[var(--text-primary)]">
                                        {Math.round(c.skill_overlap * 100)}%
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
                                        {Math.round(c.difficulty_fit * 100)}%
                                      </dd>
                                    </div>
                                  </dl>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </section>
            )
          )}
        </>
      )}
    </div>
  );
}
