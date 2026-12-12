import { useCallback, useEffect, useState } from "react";
import { Activity, AlertCircle, Cpu, Gauge } from "lucide-react";
import { fetchMetrics } from "../api";
import {
  ErrorBanner,
  InfoTooltip,
  SkeletonStack,
  useSlowRequestNotice,
} from "./UiPrimitives";

export default function TransparencyTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isSlow = useSlowRequestNotice(loading, 5000);

  const loadMetrics = useCallback(() => {
    setLoading(true);
    setError("");
    return fetchMetrics()
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        setError(err.message || "Could not load evaluation metrics.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl">
        <SkeletonStack count={4} showSlowBanner={isSlow} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-5xl">
        <ErrorBanner message={error} onRetry={loadMetrics} />
      </div>
    );
  }

  if (!data) return null;

  const ev = data.evaluation || {};
  const lat = ev.latency_ms || {};
  const cd = ev.cluster_diagnostics || {};
  const arc = data.agent_role_coverage || {};

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* KPI & Architecture Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">
          Model Evaluation &amp; Honest Benchmarks
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          How well the recommender retrieves relevant courses on unseen test queries, how fast it
          runs, and where baselines compare.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Gauge className="h-3.5 w-3.5 text-emerald-700" />
              <span>Response Speed</span>
              <InfoTooltip
                label="Latency p50 / p95"
                text="Median (p50) and 95th-percentile (p95) warm ranking latency over 50 runs; target is under 150 ms."
              />
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {lat.p50_ms} / {lat.p95_ms} ms
            </div>
            <div className="mt-1 text-xs text-slate-500">p50 / p95 (target &lt; 150 ms)</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Cpu className="h-3.5 w-3.5 text-indigo-600" />
              <span>Topic Grouping</span>
              <InfoTooltip
                label="What is Cosine Silhouette?"
                text="TruncatedSVD compresses 5,000 text features to 100 dimensions; K-Means forms 12 topic clusters. Silhouette (0.30) measures how distinct those topic clusters are (-1 to 1)."
              />
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {data.model_metadata?.svd_components}D · k={cd.n_clusters}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Silhouette: {cd.silhouette_score_cosine}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Activity className="h-3.5 w-3.5 text-indigo-600" />
              <span>Test Split</span>
              <InfoTooltip
                label="Train / Test Query Split"
                text="24 benchmark role queries split 50/50 (seed=42) into tuning vs unseen test sets, plus 6 paraphrased queries with zero title-word overlap."
              />
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {ev.split?.tuning_count} / {ev.split?.test_count}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              + {ev.split?.hard_paraphrased_count} paraphrased queries
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>Role Title Relevance</span>
              <InfoTooltip
                label="Non-circular title relevance"
                text="Percent of recommended courses across all 15 roles whose raw title matches hand-written role keywords (never using generated skill tags)."
              />
            </div>
            <div className="mt-1 text-xl font-bold text-indigo-700">
              {arc.mean_non_circular_title_relevance_pct}%
            </div>
            <div className="mt-1 text-xs text-slate-500">Across all 15 career roles</div>
          </div>
        </div>
      </section>

      {/* Hybrid Formula + Honest Interpretation */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h3 className="text-base font-bold text-slate-900">
          How Courses Are Scored &amp; Honest Takeaways
        </h3>
        <div className="mt-3 overflow-x-auto rounded-xl bg-slate-900 px-4 py-3 font-mono text-xs text-slate-100">
          Score = 0.55 × TopicSimilarity + 0.20 × SkillOverlap + 0.15 × QualityScore + 0.10 × LevelFit
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{ev.interpretation}</p>
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Catalog Limitations:</strong> This 891-course snapshot has 0 courses for{" "}
            <code>Docker</code>, <code>Cryptography</code>, <code>Privacy</code>,{" "}
            <code>PyTorch</code>, <code>Power BI</code>, <code>Terraform</code>, and{" "}
            <code>CI/CD</code>. Missing skills are disclosed openly rather than padded with
            unrelated classes.
          </div>
        </div>
      </section>

      {/* Unseen Test Set Ablation Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">
            Unseen Test Queries Comparison (n={ev.split?.test_count}, top 5 results)
          </h3>
          <span className="text-xs text-slate-500">
            Variety space: {ev.intra_list_diversity_space}
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-700">
              <tr>
                <th className="px-3 py-2.5">Model Variant</th>
                <th className="px-2 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    Precision@5
                    <InfoTooltip
                      label="Precision@5"
                      text="Share of the top 5 recommended courses whose title matches hand-written relevant keywords."
                    />
                  </span>
                </th>
                <th className="px-2 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    Recall@5
                    <InfoTooltip
                      label="Recall@5"
                      text="Share of all relevant catalog courses found inside the top 5 results."
                    />
                  </span>
                </th>
                <th className="px-2 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    NDCG@5 (95% CI)
                    <InfoTooltip
                      label="NDCG@5"
                      text="Ranking quality score from 0 to 1 that rewards putting relevant courses near position #1, with 1,000-sample bootstrap 95% confidence interval."
                    />
                  </span>
                </th>
                <th className="px-2 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    Avg Rating
                    <InfoTooltip
                      label="Bayesian Rating"
                      text="Enrollment-weighted Bayesian rating (shrunk toward catalog mean 4.68 when enrollment is low)."
                    />
                  </span>
                </th>
                <th className="px-2 py-2.5">Level Fit</th>
                <th className="px-2 py-2.5">Catalog Used</th>
                <th className="px-2 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    Variety
                    <InfoTooltip
                      label="Intra-list diversity"
                      text="Average pairwise cosine distance (0–1) among the top 5 results in SVD space; higher means less repetitive lists."
                    />
                  </span>
                </th>
                <th className="px-2 py-2.5">Tag Sanity*</th>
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
                    <td className="px-3 py-2.5 text-slate-900">{row.label}</td>
                    <td className="px-2 py-2.5">{tk.precision_at_5?.toFixed(4)}</td>
                    <td className="px-2 py-2.5">{tk.recall_at_5?.toFixed(4)}</td>
                    <td className="px-2 py-2.5">
                      <strong>{tk.ndcg_at_5?.toFixed(4)}</strong>{" "}
                      <span className="text-slate-500">
                        [{ci[0]?.toFixed(2)}, {ci[1]?.toFixed(2)}]
                      </span>
                    </td>
                    <td className="px-2 py-2.5">{row.mean_bayesian_rating?.toFixed(3)}</td>
                    <td className="px-2 py-2.5">{(row.difficulty_match_rate * 100).toFixed(1)}%</td>
                    <td className="px-2 py-2.5">{row.catalog_coverage_24_plus_15_pct?.toFixed(2)}%</td>
                    <td className="px-2 py-2.5">{row.intra_list_diversity?.toFixed(4)}</td>
                    <td className="px-2 py-2.5 text-slate-500">{sk.ndcg_at_5?.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          * <strong>Tag Sanity</strong> checks whether top-5 results cover at least 2 role skill
          tags (saturated at 1.00 across content rankers); headline evaluation uses non-circular
          title keywords instead.
        </p>
      </section>

      {/* Hard Paraphrased Subset */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h3 className="text-base font-bold text-slate-900">
          Paraphrased Queries Test (n={ev.split?.hard_paraphrased_count}, zero title-word overlap)
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-700">
              <tr>
                <th className="px-3 py-2.5">Model Variant</th>
                <th className="px-2 py-2.5">Precision@5</th>
                <th className="px-2 py-2.5">Recall@5</th>
                <th className="px-2 py-2.5">NDCG@5 (95% CI)</th>
                <th className="px-2 py-2.5">Level Fit</th>
                <th className="px-2 py-2.5">Variety</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(ev.hard_paraphrased_subset || []).map((row) => {
                const tk = row.title_keywords || {};
                const ci = tk.ndcg_at_5_ci95 || [0, 0];
                return (
                  <tr key={row.key}>
                    <td className="px-3 py-2.5 text-slate-900">{row.label}</td>
                    <td className="px-2 py-2.5">{tk.precision_at_5?.toFixed(4)}</td>
                    <td className="px-2 py-2.5">{tk.recall_at_5?.toFixed(4)}</td>
                    <td className="px-2 py-2.5">
                      <strong>{tk.ndcg_at_5?.toFixed(4)}</strong>{" "}
                      <span className="text-slate-500">
                        [{ci[0]?.toFixed(2)}, {ci[1]?.toFixed(2)}]
                      </span>
                    </td>
                    <td className="px-2 py-2.5">{(row.difficulty_match_rate * 100).toFixed(1)}%</td>
                    <td className="px-2 py-2.5">{row.intra_list_diversity?.toFixed(4)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 15-Role End-to-End Agent Coverage */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">
            All 15 Career Roles Audit ({arc.persona})
          </h3>
          <span className="text-xs text-slate-600">
            Title Relevance: <strong>{arc.mean_non_circular_title_relevance_pct}%</strong> ·
            Available Skill Coverage: <strong>{arc.mean_available_all_coverage_pct}%</strong>
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-600">{arc.gap_explanation}</p>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-700">
              <tr>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-2 py-2.5">Courses</th>
                <th className="px-2 py-2.5">Topic Groups</th>
                <th className="px-2 py-2.5">Title Relevance (Non-Circular)</th>
                <th className="px-2 py-2.5">Core Completeness* (Circular)</th>
                <th className="px-2 py-2.5">All Skills Avail / Total*</th>
                <th className="px-2 py-2.5">Missing from Catalog</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(arc.roles || []).map((r) => (
                <tr key={r.role}>
                  <td className="px-3 py-2.5 font-medium text-slate-900">{r.role}</td>
                  <td className="px-2 py-2.5">{r.n_courses}</td>
                  <td className="px-2 py-2.5">{r.unique_clusters}</td>
                  <td className="px-2 py-2.5 font-semibold text-indigo-700">
                    {r.non_circular_title_relevance_pct}%
                  </td>
                  <td className="px-2 py-2.5">{r.available_core_coverage_pct}%</td>
                  <td className="px-2 py-2.5">
                    {r.available_all_coverage_pct}% / {r.total_all_coverage_pct}%
                  </td>
                  <td className="px-2 py-2.5 text-slate-500">
                    {(r.catalog_gaps || []).length ? r.catalog_gaps.join(", ") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          * Tag-based skill coverage is labeled as a <strong>{arc.skill_coverage_label}</strong>;
          role quality is measured independently via hand-written title keywords.
        </p>
      </section>
    </div>
  );
}
