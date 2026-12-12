import { useEffect, useState } from "react";
import { Activity, AlertCircle, Cpu, Gauge, Loader2 } from "lucide-react";
import { fetchMetrics } from "../api";

export default function TransparencyTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchMetrics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load evaluation metrics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" /> Loading ML evaluation metrics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const ev = data.evaluation || {};
  const lat = ev.latency_ms || {};
  const cd = ev.cluster_diagnostics || {};
  const arc = data.agent_role_coverage || {};

  return (
    <div className="space-y-6">
      {/* KPI & Architecture Summary */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Gauge className="h-3.5 w-3.5 text-emerald-600" /> Latency (p50 / p95)
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {lat.p50_ms} / {lat.p95_ms} ms
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Target &lt; 150 ms ({lat.n_runs} runs)</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Cpu className="h-3.5 w-3.5 text-indigo-600" /> SVD + K-Means
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {data.model_metadata?.svd_components}D · k={cd.n_clusters}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Cosine Silhouette: {cd.silhouette_score_cosine}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Activity className="h-3.5 w-3.5 text-indigo-600" /> Benchmark Split
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {ev.split?.tuning_count} Tune / {ev.split?.test_count} Test
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            + {ev.split?.hard_paraphrased_count} hard paraphrased queries
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs text-slate-500">15-Role Title Relevance</div>
          <div className="mt-1 text-xl font-bold text-indigo-600">
            {arc.mean_non_circular_title_relevance_pct}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Non-circular title keywords
          </div>
        </div>
      </section>

      {/* Hybrid Formula + Honest Interpretation */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <h2 className="text-base font-semibold text-slate-900">
          Hybrid Scoring Formula & Honest Evaluation Interpretation
        </h2>
        <div className="mt-2 rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 overflow-x-auto">
          FinalScore = 0.55 · ContentSim(SVD) + 0.20 · SkillOverlap(non-generic) + 0.15 · BayesianNorm + 0.10 · DifficultyFit
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-700">{ev.interpretation}</p>
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong>Catalog-Gap & Snapshot Disclosure:</strong> This 891-course snapshot has 0 courses for{" "}
            <code>Docker</code>, <code>Cryptography</code>, <code>Privacy</code>, <code>PyTorch</code>,{" "}
            <code>Power BI</code>, <code>Terraform</code>, and <code>CI/CD</code>, and thin coverage (1–2 courses) for several niche tools.
            The Career Agent reports these gaps honestly rather than recommending unrelated courses.
          </div>
        </div>
      </section>

      {/* Unseen Test Set Ablation Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Unseen Test Set Ablation Table (n={ev.split?.test_count} queries, k=5)
          </h2>
          <span className="text-[11px] text-slate-500">
            Diversity space: {ev.intra_list_diversity_space}
          </span>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-700">
              <tr>
                <th className="px-3 py-2">Variant</th>
                <th className="px-2 py-2">P@5</th>
                <th className="px-2 py-2">R@5</th>
                <th className="px-2 py-2">NDCG@5 (95% CI)</th>
                <th className="px-2 py-2">BayesR</th>
                <th className="px-2 py-2">DiffFit%</th>
                <th className="px-2 py-2">Cov39%</th>
                <th className="px-2 py-2">Div (SVD)</th>
                <th className="px-2 py-2">SK Check*</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(ev.ablation_test || []).map((row) => {
                const tk = row.title_keywords || {};
                const ci = tk.ndcg_at_5_ci95 || [0, 0];
                const sk = row.role_skill_coverage_sanity_check || {};
                const highlight = row.key === "full_hybrid_prd_mmr" || row.key === "full_hybrid_prd";
                return (
                  <tr key={row.key} className={highlight ? "bg-indigo-50/50 font-medium" : ""}>
                    <td className="px-3 py-2 text-slate-900">{row.label}</td>
                    <td className="px-2 py-2">{tk.precision_at_5?.toFixed(4)}</td>
                    <td className="px-2 py-2">{tk.recall_at_5?.toFixed(4)}</td>
                    <td className="px-2 py-2">
                      <strong>{tk.ndcg_at_5?.toFixed(4)}</strong>{" "}
                      <span className="text-[11px] text-slate-500">
                        [{ci[0]?.toFixed(2)}, {ci[1]?.toFixed(2)}]
                      </span>
                    </td>
                    <td className="px-2 py-2">{row.mean_bayesian_rating?.toFixed(3)}</td>
                    <td className="px-2 py-2">{(row.difficulty_match_rate * 100).toFixed(1)}%</td>
                    <td className="px-2 py-2">{row.catalog_coverage_24_plus_15_pct?.toFixed(2)}%</td>
                    <td className="px-2 py-2">{row.intra_list_diversity?.toFixed(4)}</td>
                    <td className="px-2 py-2 text-slate-500">{sk.ndcg_at_5?.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          * <strong>SK Check</strong> = <code>role_skill_coverage_sanity_check</code> (≥2 required role skills), retained as a saturated sanity check (1.00 across content rankers post-Phase 1B). Headline metrics use non-circular hand-written title keywords.
        </p>
      </section>

      {/* Hard Paraphrased Subset */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <h2 className="text-base font-semibold text-slate-900">
          Hard Paraphrased Subset (n={ev.split?.hard_paraphrased_count} queries, zero title-word overlap)
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-700">
              <tr>
                <th className="px-3 py-2">Variant</th>
                <th className="px-2 py-2">P@5</th>
                <th className="px-2 py-2">R@5</th>
                <th className="px-2 py-2">NDCG@5 (95% CI)</th>
                <th className="px-2 py-2">DiffFit%</th>
                <th className="px-2 py-2">Div (SVD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(ev.hard_paraphrased_subset || []).map((row) => {
                const tk = row.title_keywords || {};
                const ci = tk.ndcg_at_5_ci95 || [0, 0];
                return (
                  <tr key={row.key}>
                    <td className="px-3 py-2 text-slate-900">{row.label}</td>
                    <td className="px-2 py-2">{tk.precision_at_5?.toFixed(4)}</td>
                    <td className="px-2 py-2">{tk.recall_at_5?.toFixed(4)}</td>
                    <td className="px-2 py-2">
                      <strong>{tk.ndcg_at_5?.toFixed(4)}</strong>{" "}
                      <span className="text-[11px] text-slate-500">
                        [{ci[0]?.toFixed(2)}, {ci[1]?.toFixed(2)}]
                      </span>
                    </td>
                    <td className="px-2 py-2">{(row.difficulty_match_rate * 100).toFixed(1)}%</td>
                    <td className="px-2 py-2">{row.intra_list_diversity?.toFixed(4)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 15-Role End-to-End Agent Coverage */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            End-to-End 15-Role Roadmap Evaluation ({arc.persona})
          </h2>
          <span className="text-xs text-slate-600">
            Mean Title Relevance: <strong>{arc.mean_non_circular_title_relevance_pct}%</strong> ·
            All-Skill Completeness: <strong>{arc.mean_available_all_coverage_pct}%</strong> avail /{" "}
            <strong>{arc.mean_total_all_coverage_pct}%</strong> total
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-600">{arc.gap_explanation}</p>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-700">
              <tr>
                <th className="px-3 py-2">Role</th>
                <th className="px-2 py-2">Courses</th>
                <th className="px-2 py-2">Clusters</th>
                <th className="px-2 py-2">Title Relevance % (Non-Circular)</th>
                <th className="px-2 py-2">Core Completeness* (Circular)</th>
                <th className="px-2 py-2">All-Skills Avail / Total*</th>
                <th className="px-2 py-2">Catalog Gaps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(arc.roles || []).map((r) => (
                <tr key={r.role}>
                  <td className="px-3 py-2 font-medium text-slate-900">{r.role}</td>
                  <td className="px-2 py-2">{r.n_courses}</td>
                  <td className="px-2 py-2">{r.unique_clusters}</td>
                  <td className="px-2 py-2 font-semibold text-indigo-700">
                    {r.non_circular_title_relevance_pct}%
                  </td>
                  <td className="px-2 py-2">{r.available_core_coverage_pct}%</td>
                  <td className="px-2 py-2">
                    {r.available_all_coverage_pct}% / {r.total_all_coverage_pct}%
                  </td>
                  <td className="px-2 py-2 text-slate-500">
                    {(r.catalog_gaps || []).length ? r.catalog_gaps.join(", ") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          * Tag-based skill coverage is explicitly labeled as a <strong>{arc.skill_coverage_label}</strong>; role quality is measured non-circularly via hand-written title keywords.
        </p>
      </section>
    </div>
  );
}
