import { useCallback, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { fetchMetrics } from "../api";
import { ErrorBanner, InfoTooltip, SkeletonStack, useSlowRequestNotice } from "./UiPrimitives";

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
      <div className="mx-auto max-w-4xl">
        <SkeletonStack count={4} showSlowBanner={isSlow} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl">
        <ErrorBanner message={error} onRetry={loadMetrics} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl border-y border-[var(--border)] py-8">
        <p className="text-sm text-[var(--text-secondary)]">Evaluation metrics unavailable.</p>
        <button
          type="button"
          onClick={loadMetrics}
          className="mt-3 text-sm font-medium text-[var(--accent)] hover:underline"
        >
          Reload metrics
        </button>
      </div>
    );
  }

  const ev = data.evaluation || {};
  const lat = ev.latency_ms || {};
  const cd = ev.cluster_diagnostics || {};
  const arc = data.agent_role_coverage || {};

  return (
    <div className="mx-auto max-w-4xl space-y-10 animate-fade-in">
      {/* Header & Single Metric Strip */}
      <section className="space-y-5">
        <div className="prose-measure space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Model Evaluation &amp; Benchmarks
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Offline accuracy across unseen test queries, cluster separation, response latency, and
            non-circular title relevance across all 15 career roles.
          </p>
        </div>

        <dl className="grid grid-cols-2 divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] tabular-nums sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <span>Speed (p50 / p95)</span>
              <InfoTooltip
                label="Latency percentiles"
                text="Median and 95th-percentile warm ranking time over 50 calls; target threshold is under 150 ms."
              />
            </dt>
            <dd className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
              {lat.p50_ms} / {lat.p95_ms} ms
            </dd>
            <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">Target &lt; 150 ms</dd>
          </div>

          <div className="p-4">
            <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <span>Topic clusters</span>
              <InfoTooltip
                label="Cosine silhouette"
                text="TruncatedSVD compresses 5,000 text terms to 100 dimensions; K-Means groups courses into 12 topic clusters (silhouette 0.30)."
              />
            </dt>
            <dd className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
              {data.model_metadata?.svd_components}D · k={cd.n_clusters}
            </dd>
            <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Silhouette {cd.silhouette_score_cosine}
            </dd>
          </div>

          <div className="p-4">
            <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <span>Query split</span>
              <InfoTooltip
                label="Benchmark query split"
                text="24 benchmark queries split 50/50 (seed=42) into tuning vs unseen test sets, plus 6 paraphrased queries with zero title-word overlap."
              />
            </dt>
            <dd className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
              {ev.split?.tuning_count} / {ev.split?.test_count}
            </dd>
            <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
              + {ev.split?.hard_paraphrased_count} paraphrased
            </dd>
          </div>

          <div className="p-4">
            <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <span>15-role relevance</span>
              <InfoTooltip
                label="Non-circular title relevance"
                text="Share of selected roadmap courses across 15 roles whose raw title matches hand-written role keywords."
              />
            </dt>
            <dd className="mt-1 text-xl font-semibold text-[var(--accent)]">
              {arc.mean_non_circular_title_relevance_pct}%
            </dd>
            <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">Title-keyword match</dd>
          </div>
        </dl>
      </section>

      {/* Formula + Honest Interpretation */}
      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Scoring Formula &amp; Honest Takeaways
        </h2>

        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 font-mono text-xs text-[var(--text-primary)]">
          Score = 0.55 × TopicSimilarity + 0.20 × SkillOverlap + 0.15 × QualityScore + 0.10 × LevelFit
        </div>

        <p className="prose-measure text-sm leading-relaxed text-[var(--text-secondary)]">
          {ev.interpretation}
        </p>

        <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--warning)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <div className="prose-measure">
            <strong>Catalog Limitations:</strong> This 891-course snapshot has 0 English courses for{" "}
            <code>Docker</code>, <code>Cryptography</code>, <code>Privacy</code>,{" "}
            <code>PyTorch</code>, <code>Power BI</code>, <code>Terraform</code>, and{" "}
            <code>CI/CD</code>. Missing skills are surfaced honestly rather than substituted.
          </div>
        </div>
      </section>

      {/* Unseen Test Set Ablation Table */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Unseen Test Queries (n={ev.split?.test_count}, top 5)
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">
            Variety metric space: {ev.intra_list_diversity_space}
          </span>
        </div>

        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
          <table className="min-w-full divide-y divide-[var(--border)] text-xs tabular-nums">
            <thead className="bg-[var(--background)] text-left font-medium text-[var(--text-secondary)]">
              <tr>
                <th className="px-3 py-2.5">Model variant</th>
                <th className="px-2.5 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    Precision@5
                    <InfoTooltip
                      label="Precision@5"
                      text="Fraction of top 5 courses whose title matches hand-written relevant keywords."
                    />
                  </span>
                </th>
                <th className="px-2.5 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    Recall@5
                    <InfoTooltip
                      label="Recall@5"
                      text="Fraction of all relevant catalog courses captured in the top 5."
                    />
                  </span>
                </th>
                <th className="px-2.5 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    NDCG@5 (95% CI)
                    <InfoTooltip
                      label="NDCG@5"
                      text="Normalized ranking quality (0–1) weighting top positions higher, with 1,000-bootstrap 95% CI."
                    />
                  </span>
                </th>
                <th className="px-2.5 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    Avg rating
                    <InfoTooltip
                      label="Bayesian rating"
                      text="Enrollment-weighted rating shrunk toward catalog mean 4.68 for low-enrollment courses."
                    />
                  </span>
                </th>
                <th className="px-2.5 py-2.5">Level fit</th>
                <th className="px-2.5 py-2.5">Coverage</th>
                <th className="px-2.5 py-2.5">
                  <span className="inline-flex items-center gap-1">
                    Variety
                    <InfoTooltip
                      label="Intra-list diversity"
                      text="Mean pairwise cosine distance in SVD space among top 5 courses; higher is less repetitive."
                    />
                  </span>
                </th>
                <th className="px-2.5 py-2.5">Tag sanity*</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(ev.ablation_test || []).map((row) => {
                const tk = row.title_keywords || {};
                const ci = tk.ndcg_at_5_ci95 || [0, 0];
                const sk = row.role_skill_coverage_sanity_check || {};
                const highlight = row.key === "full_hybrid_prd_mmr";
                return (
                  <tr
                    key={row.key}
                    className={highlight ? "bg-[var(--accent-soft)] font-medium" : ""}
                  >
                    <td className="px-3 py-2.5 text-[var(--text-primary)]">{row.label}</td>
                    <td className="px-2.5 py-2.5">{tk.precision_at_5?.toFixed(4)}</td>
                    <td className="px-2.5 py-2.5">{tk.recall_at_5?.toFixed(4)}</td>
                    <td className="px-2.5 py-2.5">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {tk.ndcg_at_5?.toFixed(4)}
                      </span>{" "}
                      <span className="text-[var(--text-secondary)]">
                        [{ci[0]?.toFixed(2)}, {ci[1]?.toFixed(2)}]
                      </span>
                    </td>
                    <td className="px-2.5 py-2.5">{row.mean_bayesian_rating?.toFixed(3)}</td>
                    <td className="px-2.5 py-2.5">{(row.difficulty_match_rate * 100).toFixed(1)}%</td>
                    <td className="px-2.5 py-2.5">
                      {row.catalog_coverage_24_plus_15_pct?.toFixed(2)}%
                    </td>
                    <td className="px-2.5 py-2.5">{row.intra_list_diversity?.toFixed(4)}</td>
                    <td className="px-2.5 py-2.5 text-[var(--text-secondary)]">
                      {sk.ndcg_at_5?.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="prose-measure text-xs text-[var(--text-secondary)]">
          * Tag sanity checks whether top-5 results cover at least 2 required role tags (saturated
          at 1.00 across content rankers); headline evaluation uses independent title keywords.
        </p>
      </section>

      {/* Hard Paraphrased Subset */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Paraphrased Queries Subset (n={ev.split?.hard_paraphrased_count}, zero title-word overlap)
        </h2>

        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
          <table className="min-w-full divide-y divide-[var(--border)] text-xs tabular-nums">
            <thead className="bg-[var(--background)] text-left font-medium text-[var(--text-secondary)]">
              <tr>
                <th className="px-3 py-2.5">Model variant</th>
                <th className="px-2.5 py-2.5">Precision@5</th>
                <th className="px-2.5 py-2.5">Recall@5</th>
                <th className="px-2.5 py-2.5">NDCG@5 (95% CI)</th>
                <th className="px-2.5 py-2.5">Level fit</th>
                <th className="px-2.5 py-2.5">Variety</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(ev.hard_paraphrased_subset || []).map((row) => {
                const tk = row.title_keywords || {};
                const ci = tk.ndcg_at_5_ci95 || [0, 0];
                return (
                  <tr key={row.key}>
                    <td className="px-3 py-2.5 text-[var(--text-primary)]">{row.label}</td>
                    <td className="px-2.5 py-2.5">{tk.precision_at_5?.toFixed(4)}</td>
                    <td className="px-2.5 py-2.5">{tk.recall_at_5?.toFixed(4)}</td>
                    <td className="px-2.5 py-2.5">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {tk.ndcg_at_5?.toFixed(4)}
                      </span>{" "}
                      <span className="text-[var(--text-secondary)]">
                        [{ci[0]?.toFixed(2)}, {ci[1]?.toFixed(2)}]
                      </span>
                    </td>
                    <td className="px-2.5 py-2.5">{(row.difficulty_match_rate * 100).toFixed(1)}%</td>
                    <td className="px-2.5 py-2.5">{row.intra_list_diversity?.toFixed(4)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 15-Role End-to-End Coverage */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            15-Role End-to-End Audit ({arc.persona})
          </h2>
          <span className="text-xs tabular-nums text-[var(--text-secondary)]">
            Mean title relevance: <strong>{arc.mean_non_circular_title_relevance_pct}%</strong> ·
            Available skills: <strong>{arc.mean_available_all_coverage_pct}%</strong>
          </span>
        </div>

        <p className="prose-measure text-xs leading-relaxed text-[var(--text-secondary)]">
          {arc.gap_explanation}
        </p>

        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
          <table className="min-w-full divide-y divide-[var(--border)] text-xs tabular-nums">
            <thead className="bg-[var(--background)] text-left font-medium text-[var(--text-secondary)]">
              <tr>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-2.5 py-2.5">Courses</th>
                <th className="px-2.5 py-2.5">Clusters</th>
                <th className="px-2.5 py-2.5">Title relevance</th>
                <th className="px-2.5 py-2.5">Core skills*</th>
                <th className="px-2.5 py-2.5">All skills (avail/total)*</th>
                <th className="px-2.5 py-2.5">Catalog gaps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(arc.roles || []).map((r) => (
                <tr key={r.role}>
                  <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">{r.role}</td>
                  <td className="px-2.5 py-2.5">{r.n_courses}</td>
                  <td className="px-2.5 py-2.5">{r.unique_clusters}</td>
                  <td className="px-2.5 py-2.5 font-semibold text-[var(--accent)]">
                    {r.non_circular_title_relevance_pct}%
                  </td>
                  <td className="px-2.5 py-2.5">{r.available_core_coverage_pct}%</td>
                  <td className="px-2.5 py-2.5">
                    {r.available_all_coverage_pct}% / {r.total_all_coverage_pct}%
                  </td>
                  <td className="px-2.5 py-2.5 text-[var(--text-secondary)]">
                    {(r.catalog_gaps || []).length ? r.catalog_gaps.join(", ") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="prose-measure text-xs text-[var(--text-secondary)]">
          * Tag-based skill coverage is labeled as a <strong>{arc.skill_coverage_label}</strong>;
          role quality is measured independently via hand-written title keywords.
        </p>
      </section>
    </div>
  );
}
