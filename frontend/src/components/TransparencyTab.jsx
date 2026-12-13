import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ErrorBar,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ErrorBanner,
  InfoTooltip,
  SkeletonStack,
  useSlowRequestNotice,
} from "@/components/UiPrimitives";
import { useMetricsQuery } from "@/hooks/useApiQueries";

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "var(--surface)",
  borderColor: "var(--border)",
  borderRadius: "8px",
  color: "var(--text-primary)",
  fontSize: "12px",
};

export default function TransparencyTab() {
  const metricsQuery = useMetricsQuery();
  const isSlow = useSlowRequestNotice(metricsQuery.isPending, 5000);
  const data = metricsQuery.data;

  const ndcgBarData = useMemo(() => {
    const rows = data?.evaluation?.ablation_test || [];
    return rows.map((row) => {
      const ndcg = row.title_keywords?.ndcg_at_5 ?? 0;
      const ci = row.title_keywords?.ndcg_at_5_ci95 || [ndcg, ndcg];
      return {
        key: row.key,
        name:
          row.key === "popularity_only"
            ? "Popularity"
            : row.key === "tfidf_only"
            ? "TF-IDF"
            : row.key === "content_only"
            ? "SVD Only"
            : row.key === "content_plus_skills"
            ? "+Skills"
            : row.key === "content_skills_quality"
            ? "+Quality"
            : row.key === "full_hybrid_prd"
            ? "Hybrid PRD"
            : row.key === "full_hybrid_prd_mmr"
            ? "Hybrid+MMR"
            : "Tuned Exp",
        ndcg: Number(ndcg.toFixed(4)),
        ciError: [
          Number(Math.max(0, ndcg - ci[0]).toFixed(4)),
          Number(Math.max(0, ci[1] - ndcg).toFixed(4)),
        ],
      };
    });
  }, [data]);

  if (metricsQuery.isPending) {
    return <SkeletonStack count={4} showSlowBanner={isSlow} />;
  }

  if (metricsQuery.error) {
    return (
      <ErrorBanner
        message={metricsQuery.error.message || "Could not load evaluation metrics."}
        onRetry={() => metricsQuery.refetch()}
      />
    );
  }

  if (!data) return null;

  const ev = data.evaluation || {};
  const lat = ev.latency_ms || {};
  const cd = ev.cluster_diagnostics || {};
  const arc = data.agent_role_coverage || {};

  return (
    <div className="space-y-8">
      {/* Latency, Silhouette & Relevance Tiles */}
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--border)] tabular-nums sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-[var(--surface)] p-4">
          <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
            <span>Latency (p50 / p95)</span>
            <InfoTooltip
              label="Warm inference latency"
              text="Median and 95th-percentile warm ranking time over 50 calls with MMR enabled (target < 150 ms)."
            />
          </dt>
          <dd className="mt-1 text-xl font-bold text-[var(--text-primary)]">
            {lat.p50_ms} / {lat.p95_ms} ms
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">Target &lt; 150 ms</dd>
        </div>

        <div className="bg-[var(--surface)] p-4">
          <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
            <span>Cosine silhouette</span>
            <InfoTooltip
              label="K-Means cluster separation"
              text="Measures how distinct the 12 topic clusters are in 100-D TruncatedSVD cosine space (-1 to 1)."
            />
          </dt>
          <dd className="mt-1 text-xl font-bold text-[var(--text-primary)]">
            {cd.silhouette_score_cosine}
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {data.model_metadata?.svd_components}D SVD · k={cd.n_clusters}
          </dd>
        </div>

        <div className="bg-[var(--surface)] p-4">
          <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
            <span>Benchmark split</span>
            <InfoTooltip
              label="Tuning vs unseen test split"
              text="24 queries split 50/50 (seed=42) into tuning vs unseen test queries, plus 6 paraphrased queries with zero title-word overlap."
            />
          </dt>
          <dd className="mt-1 text-xl font-bold text-[var(--text-primary)]">
            {ev.split?.tuning_count} / {ev.split?.test_count}
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
            + {ev.split?.hard_paraphrased_count} paraphrased
          </dd>
        </div>

        <div className="bg-[var(--surface)] p-4">
          <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
            <span>Role title relevance</span>
            <InfoTooltip
              label="Non-circular 15-role relevance"
              text="Share of selected roadmap courses across all 15 roles whose raw title matches hand-written role keywords."
            />
          </dt>
          <dd className="mt-1 text-xl font-bold text-[var(--primary-text)]">
            {arc.mean_non_circular_title_relevance_pct}%
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">15 roles (non-circular)</dd>
        </div>
      </dl>

      {/* NDCG@5 Recharts Bar Chart with 95% Error Bars + Honest Interpretation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="min-w-0 space-y-4 p-5 lg:col-span-7">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Unseen Test NDCG@5 with 95% Bootstrap CIs
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Headline relevance uses hand-written title keywords (never generated skill tags).
            </p>
          </div>

          <div className="min-h-[240px] h-[clamp(240px,28dvh,320px)] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ndcgBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="ndcg" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {ndcgBarData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={
                        entry.key === "full_hybrid_prd_mmr"
                          ? "var(--primary)"
                          : entry.key === "tfidf_only"
                          ? "var(--stage-2)"
                          : "var(--stage-1)"
                      }
                    />
                  ))}
                  <ErrorBar dataKey="ciError" width={4} strokeWidth={1.5} stroke="var(--text-primary)" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="flex min-w-0 flex-col justify-between space-y-4 p-5 lg:col-span-5">
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Scoring Formula &amp; Honest Interpretation
            </h2>
            <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-primary)]">
              Score = 0.55 · ContentSim(SVD) + 0.20 · SkillOverlap(non-generic) + 0.15 · BayesianNorm + 0.10 · DifficultyFit
            </div>
            <p className="prose-measure text-sm leading-relaxed text-[var(--text-secondary)]">
              {ev.interpretation}
            </p>
          </div>

          <div className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3.5 py-2.5 text-xs text-[var(--warning)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span className="prose-measure">
              <strong>Snapshot Disclosure:</strong> 7 skills (<code>Docker</code>,{" "}
              <code>Cryptography</code>, <code>Privacy</code>, <code>PyTorch</code>,{" "}
              <code>Power BI</code>, <code>Terraform</code>, <code>CI/CD</code>) have 0 English
              courses and are surfaced as catalog gaps honestly.
            </span>
          </div>
        </Card>
      </div>

      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Ablation Table (Unseen Test Queries, n={ev.split?.test_count})
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">
            Diversity space: {ev.intra_list_diversity_space}
          </span>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Variant</TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1">
                  P@5
                  <InfoTooltip
                    label="Precision@5"
                    text="Share of the top 5 recommended courses whose raw title matches hand-written relevant keywords."
                  />
                </span>
              </TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1">
                  R@5
                  <InfoTooltip
                    label="Recall@5"
                    text="Share of all relevant courses in the catalog found inside the top 5 results."
                  />
                </span>
              </TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1">
                  NDCG@5 (95% CI)
                  <InfoTooltip
                    label="NDCG@5"
                    text="Normalized Discounted Cumulative Gain at 5 (0 to 1), rewarding relevant courses ranked near position 1, with 1,000-bootstrap 95% CI."
                  />
                </span>
              </TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1">
                  BayesR
                  <InfoTooltip
                    label="Mean Bayesian rating"
                    text="Average enrollment-smoothed rating (shrunk toward 4.68 when student count is low) across the top 5 results."
                  />
                </span>
              </TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1">
                  DiffFit%
                  <InfoTooltip
                    label="Difficulty match rate"
                    text="Share of top-5 recommendations matching the query target difficulty level."
                  />
                </span>
              </TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1">
                  Cov%
                  <InfoTooltip
                    label="Catalog coverage"
                    text="Percent of unique courses surfaced across all 24 benchmark queries plus 15 role roadmaps."
                  />
                </span>
              </TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1">
                  Div
                  <InfoTooltip
                    label="Intra-list diversity"
                    text="Mean pairwise cosine distance among top-5 results in L2-normalized SVD space; higher is more diverse."
                  />
                </span>
              </TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1">
                  SK*
                  <InfoTooltip
                    label="Saturated skill-tag sanity check"
                    text="Checks >=2 matching role skill tags (saturated at 1.00 across content rankers post-Phase 1B); retained only as a sanity check."
                  />
                </span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(ev.ablation_test || []).map((row) => {
              const tk = row.title_keywords || {};
              const ci = tk.ndcg_at_5_ci95 || [0, 0];
              const sk = row.role_skill_coverage_sanity_check || {};
              const highlight = row.key === "full_hybrid_prd_mmr";
              return (
                <TableRow
                  key={row.key}
                  className={highlight ? "bg-[var(--primary-soft)]/50 font-medium" : ""}
                >
                  <TableCell className="font-medium">{row.label}</TableCell>
                  <TableCell>{tk.precision_at_5?.toFixed(4)}</TableCell>
                  <TableCell>{tk.recall_at_5?.toFixed(4)}</TableCell>
                  <TableCell>
                    <strong>{tk.ndcg_at_5?.toFixed(4)}</strong>{" "}
                    <span className="text-[var(--text-secondary)]">
                      [{ci[0]?.toFixed(2)}, {ci[1]?.toFixed(2)}]
                    </span>
                  </TableCell>
                  <TableCell>{row.mean_bayesian_rating?.toFixed(3)}</TableCell>
                  <TableCell>{(row.difficulty_match_rate * 100).toFixed(1)}%</TableCell>
                  <TableCell>{row.catalog_coverage_24_plus_15_pct?.toFixed(2)}%</TableCell>
                  <TableCell>{row.intra_list_diversity?.toFixed(4)}</TableCell>
                  <TableCell className="text-[var(--text-secondary)]">
                    {sk.ndcg_at_5?.toFixed(2)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>

      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            15-Role Roadmap Coverage ({arc.persona})
          </h2>
          <span className="text-xs tabular-nums text-[var(--text-secondary)]">
            Non-circular title relevance: <strong>{arc.mean_non_circular_title_relevance_pct}%</strong>
          </span>
        </div>
        <p className="prose-measure text-xs text-[var(--text-secondary)]">{arc.gap_explanation}</p>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Role</TableHead>
              <TableHead>Courses</TableHead>
              <TableHead>Clusters</TableHead>
              <TableHead>Title Relevance (Non-Circular)</TableHead>
              <TableHead>Core Skills* (Circular Sanity)</TableHead>
              <TableHead>All Skills (Avail / Total)*</TableHead>
              <TableHead>Catalog Gaps</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(arc.roles || []).map((r) => (
              <TableRow key={r.role}>
                <TableCell className="font-medium">{r.role}</TableCell>
                <TableCell>{r.n_courses}</TableCell>
                <TableCell>{r.unique_clusters}</TableCell>
                <TableCell className="font-semibold text-[var(--stage-1-text)]">
                  {r.non_circular_title_relevance_pct}%
                </TableCell>
                <TableCell>{r.available_core_coverage_pct}%</TableCell>
                <TableCell>
                  {r.available_all_coverage_pct}% / {r.total_all_coverage_pct}%
                </TableCell>
                <TableCell className="text-[var(--text-secondary)]">
                  {(r.catalog_gaps || []).length ? r.catalog_gaps.join(", ") : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <p className="prose-measure text-xs text-[var(--text-secondary)]">
          * Skill-tag coverage is labeled as a <strong>{arc.skill_coverage_label}</strong>; role
          relevance is measured independently via hand-written title keywords.
        </p>
      </section>
    </div>
  );
}
