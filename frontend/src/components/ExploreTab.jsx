import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Search, SlidersHorizontal, Star, Users } from "lucide-react";
import { recommendCourses } from "../api";
import {
  ErrorBanner,
  InfoTooltip,
  SkeletonStack,
  useSlowRequestNotice,
} from "./UiPrimitives";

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
    async (e = null) => {
      if (e) e.preventDefault();
      setLoading(true);
      setError("");
      const skills = skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      try {
        const res = await recommendCourses({
          query,
          skills,
          target_difficulty: difficulty || null,
          difficulty: difficulty || null,
          certificate_type: certificateType || null,
          organization: organization.trim() || null,
          use_mmr: useMmr,
          include_non_english: includeNonEnglish,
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

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">Browse &amp; Filter Courses</h2>
        </div>

        <form onSubmit={runSearch} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                What do you want to learn?
              </label>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., deep learning, sql analytics, cloud architecture..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Target skills (comma-separated)
              </label>
              <input
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="e.g., Python, SQL, Tableau"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Level</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Mixed">Mixed</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Program type</label>
              <select
                value={certificateType}
                onChange={(e) => setCertificateType(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All types</option>
                <option value="COURSE">Single course</option>
                <option value="SPECIALIZATION">Specialization</option>
                <option value="PROFESSIONAL CERTIFICATE">Professional certificate</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Provider</label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="e.g., Google, IBM, Stanford"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={useMmr}
                  onChange={(e) => setUseMmr(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                <span>Variety balancing (MMR)</span>
                <InfoTooltip
                  label="What is MMR variety balancing?"
                  text="Maximal Marginal Relevance (λ=0.7) spreads results across different courses instead of repeating near-identical titles."
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeNonEnglish}
                  onChange={(e) => setIncludeNonEnglish(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                <span>Include non-English courses</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              {loading ? "Searching..." : "Find courses"}
            </button>
          </div>
        </form>
      </section>

      {error && <ErrorBanner message={error} onRetry={() => runSearch()} />}

      {loading ? (
        <SkeletonStack count={3} showSlowBanner={isSlow} />
      ) : (
        results && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Showing <strong>{results.count}</strong> courses ·{" "}
                {results.include_non_english ? "All languages" : "English only"} · Variety balancing{" "}
                {results.use_mmr ? "On" : "Off"}
              </span>
              <span>Found in {results.latency_ms} ms</span>
            </div>

            {results.count === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                No courses matched your filters. Try clearing provider or level filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {results.recommendations.map((c) => {
                  const isOpen = Boolean(expanded[c.course_id]);
                  return (
                    <article
                      key={c.course_id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-sm font-semibold text-slate-900">{c.course_title}</h3>
                          <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                            {Math.round(c.match_score * 100)}% fit
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-600">
                          {c.course_organization} · {c.course_difficulty} ·{" "}
                          {c.course_Certificate_type.toLowerCase()} · {c.language}
                        </div>
                        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                          {(c.why_recommended && c.why_recommended[0]) || c.enriched_description}
                        </p>
                      </div>

                      <div className="mt-4 border-t border-slate-100 pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {c.course_rating}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5 text-slate-400" />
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
                            className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                          >
                            <span>{isOpen ? "Hide details" : "Details"}</span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                isOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                        </div>

                        {isOpen && (
                          <div className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                            <p className="text-slate-600">{c.enriched_description}</p>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              <div className="rounded-lg bg-white p-2 text-center">
                                <div className="text-slate-500">Topic</div>
                                <div className="font-semibold text-slate-900">
                                  {Math.round(c.content_sim * 100)}%
                                </div>
                              </div>
                              <div className="rounded-lg bg-white p-2 text-center">
                                <div className="text-slate-500">Skills</div>
                                <div className="font-semibold text-slate-900">
                                  {Math.round(c.skill_overlap * 100)}%
                                </div>
                              </div>
                              <div className="rounded-lg bg-white p-2 text-center">
                                <div className="text-slate-500">Quality</div>
                                <div className="font-semibold text-slate-900">
                                  {c.bayesian_rating}
                                </div>
                              </div>
                              <div className="rounded-lg bg-white p-2 text-center">
                                <div className="text-slate-500">Level</div>
                                <div className="font-semibold text-slate-900">
                                  {Math.round(c.difficulty_fit * 100)}%
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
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
