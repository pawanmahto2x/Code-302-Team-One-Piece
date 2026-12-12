import { useEffect, useState } from "react";
import { Loader2, Search, SlidersHorizontal, Star, Users } from "lucide-react";
import { recommendCourses } from "../api";

export default function ExploreTab() {
  const [query, setQuery] = useState("machine learning python");
  const [skillsText, setSkillsText] = useState("Python, Machine Learning");
  const [difficulty, setDifficulty] = useState("");
  const [certificateType, setCertificateType] = useState("");
  const [organization, setOrganization] = useState("");
  const [useMmr, setUseMmr] = useState(true);
  const [includeNonEnglish, setIncludeNonEnglish] = useState(false);

  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    runSearch();
  }, []);

  async function runSearch(e = null) {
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
    } catch (err) {
      setError(err.message || "Search failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Explore Catalog with Hybrid ML Engine
          </h2>
        </div>

        <form onSubmit={runSearch} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Search Query
              </label>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., deep learning, sql analytics, cloud architecture..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Desired Skills (comma-separated)
              </label>
              <input
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="e.g., Python, SQL, Tableau"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All Levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Mixed">Mixed</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Certificate Type
              </label>
              <select
                value={certificateType}
                onChange={(e) => setCertificateType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All Types</option>
                <option value="COURSE">COURSE</option>
                <option value="SPECIALIZATION">SPECIALIZATION</option>
                <option value="PROFESSIONAL CERTIFICATE">PROFESSIONAL CERTIFICATE</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Organization Filter
              </label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="e.g., Google, IBM, Stanford"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={useMmr}
                  onChange={(e) => setUseMmr(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                MMR Diversity Re-ranking (λ=0.7)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeNonEnglish}
                  onChange={(e) => setIncludeNonEnglish(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                Include non-English courses
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Searching...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" /> Recommend Courses
                </>
              )}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}
      </section>

      {results && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Showing <strong>{results.count}</strong> courses · Language:{" "}
              {results.include_non_english ? "All" : "English only"} · MMR:{" "}
              {results.use_mmr ? "On" : "Off"}
            </span>
            <span>Inference latency: {results.latency_ms} ms</span>
          </div>

          {results.count === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No courses matched your filters. Try clearing organization or difficulty filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {results.recommendations.map((c) => (
                <article
                  key={c.course_id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {c.course_title}
                      </h3>
                      <span className="shrink-0 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                        {Math.round(c.match_score * 100)}%
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      {c.course_organization} · {c.course_difficulty} · {c.course_Certificate_type} ·{" "}
                      <span className="text-slate-500">{c.language}</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">{c.enriched_description}</p>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {c.course_rating} (Bayes {c.bayesian_rating})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {c.enrolled_count.toLocaleString()}
                      </span>
                      <span className="text-slate-400">Cluster #{c.cluster_id}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-1 text-center text-[10px] text-slate-600">
                      <div className="rounded bg-slate-50 py-1">
                        Content {c.content_sim.toFixed(2)}
                      </div>
                      <div className="rounded bg-slate-50 py-1">
                        Skill {c.skill_overlap.toFixed(2)}
                      </div>
                      <div className="rounded bg-slate-50 py-1">
                        Quality {c.bayesian_norm.toFixed(2)}
                      </div>
                      <div className="rounded bg-slate-50 py-1">
                        Level {c.difficulty_fit.toFixed(2)}
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {c.why_recommended.map((w, i) => (
                        <span
                          key={i}
                          className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
