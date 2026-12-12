import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Search, Star, Users } from "lucide-react";
import { recommendCourses } from "../api";
import { ErrorBanner, InfoTooltip, SkeletonStack, useSlowRequestNotice } from "./UiPrimitives";

export default function ExploreTab() {
  const [query, setQuery] = useState("machine learning python");
  const [skillsText, setSkillsText] = useState("Python, Machine Learning");
  const [difficulty, setDifficulty] = useState("");
  const [certificateType, setCertificateType] = useState("");
  const [organization, setOrganization] = useState("");
  const [useMmr, setUseMmr] = useState(true);
  const [includeNonEnglish, setIncludeNonEnglish] = useState(false);

  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState({});
  const isSlow = useSlowRequestNotice(loading, 5000);

  const runSearch = useCallback(
    async (e = null, overrides = null) => {
      if (e) e.preventDefault();
      const qVal = overrides?.query ?? query;
      const skText = overrides?.skillsText ?? skillsText;
      const diffVal = overrides?.difficulty ?? difficulty;
      const certVal = overrides?.certificateType ?? certificateType;
      const orgVal = overrides?.organization ?? organization;
      const mmrVal = overrides?.useMmr ?? useMmr;
      const nonEnVal = overrides?.includeNonEnglish ?? includeNonEnglish;

      setLoading(true);
      setError("");
      const skills = skText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      try {
        const res = await recommendCourses({
          query: qVal,
          skills,
          target_difficulty: diffVal || null,
          difficulty: diffVal || null,
          certificate_type: certVal || null,
          organization: orgVal.trim() || null,
          use_mmr: mmrVal,
          include_non_english: nonEnVal,
          top_k: 12,
        });
        setResults(res);
        setExpanded({});
      } catch (err) {
        setError(err.message || "Could not search courses. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [query, skillsText, difficulty, certificateType, organization, useMmr, includeNonEnglish]
  );

  useEffect(() => {
    runSearch();
  }, []);

  function resetFilters() {
    setDifficulty("");
    setCertificateType("");
    setOrganization("");
    setIncludeNonEnglish(false);
    runSearch(null, {
      difficulty: "",
      certificateType: "",
      organization: "",
      includeNonEnglish: false,
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in">
      <div className="prose-measure space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Explore Courses
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Search across 891 courses ranked by topic match, skill overlap, rating, and level fit.
        </p>
      </div>

      {/* Search-First + Slim Filter Bar */}
      <form
        onSubmit={runSearch}
        className="space-y-3 border-b border-[var(--border)] pb-5"
        aria-label="Course search and filters"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              aria-label="Search topic or title"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search topic (e.g., deep learning, sql analytics, cloud)..."
              className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            <span>{loading ? "Searching..." : "Search"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <input
            type="text"
            aria-label="Target skills"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="Skills (Python, SQL)"
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)]"
          />

          <select
            aria-label="Difficulty level"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)]"
          >
            <option value="">All levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Mixed">Mixed</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>

          <select
            aria-label="Program type"
            value={certificateType}
            onChange={(e) => setCertificateType(e.target.value)}
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)]"
          >
            <option value="">All program types</option>
            <option value="COURSE">Single course</option>
            <option value="SPECIALIZATION">Specialization</option>
            <option value="PROFESSIONAL CERTIFICATE">Professional certificate</option>
          </select>

          <input
            type="text"
            aria-label="Provider filter"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            placeholder="Provider (e.g., Google)"
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-0.5 text-xs text-[var(--text-secondary)]">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={useMmr}
              onChange={(e) => setUseMmr(e.target.checked)}
              className="rounded accent-[var(--accent)]"
            />
            <span>Variety balancing (MMR)</span>
            <InfoTooltip
              label="What is MMR variety balancing?"
              text="Maximal Marginal Relevance (λ=0.7) spreads results across distinct topics rather than repeating near-identical titles."
            />
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={includeNonEnglish}
              onChange={(e) => setIncludeNonEnglish(e.target.checked)}
              className="rounded accent-[var(--accent)]"
            />
            <span>Include non-English courses</span>
          </label>
        </div>
      </form>

      {error && <ErrorBanner message={error} onRetry={() => runSearch()} />}

      {loading ? (
        <SkeletonStack count={4} showSlowBanner={isSlow} />
      ) : (
        results && (
          <section className="space-y-3" aria-label="Course recommendations">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-[var(--text-secondary)]">
              <span>
                {results.count} courses ·{" "}
                {results.include_non_english ? "All languages" : "English only"} · Variety balancing{" "}
                {results.use_mmr ? "On" : "Off"}
              </span>
              <span>Found in {results.latency_ms} ms</span>
            </div>

            {results.count === 0 ? (
              <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-6 text-left">
                <p className="text-sm text-[var(--text-secondary)]">
                  No courses matched your current filters. Clear provider or level constraints to see
                  more options.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-3 text-sm font-medium text-[var(--accent)] hover:underline"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
                {results.recommendations.map((c) => {
                  const isOpen = Boolean(expanded[c.course_id]);
                  return (
                    <article key={c.course_id} className="p-4">
                      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                        <div className="min-w-0 flex-1 space-y-1">
                          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                            {c.course_title}
                          </h2>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {c.course_organization} · {c.course_difficulty} ·{" "}
                            {c.course_Certificate_type.toLowerCase()} · {c.language}
                          </div>
                          <p className="prose-measure pt-0.5 text-sm text-[var(--text-secondary)]">
                            {(c.why_recommended && c.why_recommended[0]) || c.enriched_description}
                          </p>
                        </div>

                        <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                          {Math.round(c.match_score * 100)}% fit
                        </span>
                      </div>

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
                        </div>

                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() =>
                            setExpanded((prev) => ({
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

                      {isOpen && (
                        <div className="mt-3 space-y-2.5 border-t border-[var(--border)] pt-3 text-xs animate-fade-in">
                          <p className="prose-measure text-[var(--text-secondary)]">
                            {c.enriched_description}
                          </p>
                          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--border)] pt-2.5 tabular-nums sm:grid-cols-4">
                            <div>
                              <dt className="text-[var(--text-secondary)]">Topic match</dt>
                              <dd className="font-medium text-[var(--text-primary)]">
                                {Math.round(c.content_sim * 100)}%
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--text-secondary)]">Skill match</dt>
                              <dd className="font-medium text-[var(--text-primary)]">
                                {Math.round(c.skill_overlap * 100)}%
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
                                {Math.round(c.difficulty_fit * 100)}%
                              </dd>
                            </div>
                          </dl>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )
      )}
    </div>
  );
}
