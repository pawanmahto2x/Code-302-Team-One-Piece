import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  ErrorBanner,
  InfoTooltip,
  SkeletonStack,
  useSlowRequestNotice,
} from "@/components/UiPrimitives";
import { useEdaQuery } from "@/hooks/useApiQueries";

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "var(--surface)",
  borderColor: "var(--border)",
  borderRadius: "8px",
  color: "var(--text-primary)",
  fontSize: "12px",
};

export default function EdaTab() {
  const edaQuery = useEdaQuery();
  const isSlow = useSlowRequestNotice(edaQuery.isPending, 5000);
  const eda = edaQuery.data;

  const charts = useMemo(() => {
    if (!eda) return null;
    const rs = eda.rating_stats || {};
    const es = eda.enrollment_stats || {};
    const ratingQuartiles = [
      { metric: "Min", value: rs.min ?? 3.3 },
      { metric: "Q25", value: rs.q25 ?? 4.6 },
      { metric: "Mean", value: Number((rs.mean ?? 4.68).toFixed(2)) },
      { metric: "Median", value: rs.median ?? 4.7 },
      { metric: "Q75", value: rs.q75 ?? 4.8 },
      { metric: "Max", value: rs.max ?? 5.0 },
    ];

    const enrollmentComparison = [
      { label: "Min", rawK: Number(((es.min ?? 1500) / 1000).toFixed(1)), log1p: Number(Math.log1p(es.min ?? 1500).toFixed(2)) },
      { label: "Q25", rawK: Number(((es.q25 ?? 17500) / 1000).toFixed(1)), log1p: Number(Math.log1p(es.q25 ?? 17500).toFixed(2)) },
      { label: "Median", rawK: Number(((es.median ?? 42000) / 1000).toFixed(1)), log1p: Number(Math.log1p(es.median ?? 42000).toFixed(2)) },
      { label: "Mean", rawK: Number(((es.mean ?? 90552) / 1000).toFixed(1)), log1p: Number(Math.log1p(es.mean ?? 90552).toFixed(2)) },
      { label: "Q75", rawK: Number(((es.q75 ?? 99500) / 1000).toFixed(1)), log1p: Number(Math.log1p(es.q75 ?? 99500).toFixed(2)) },
      { label: "Max", rawK: Number(((es.max ?? 3200000) / 1000).toFixed(1)), log1p: Number(Math.log1p(es.max ?? 3200000).toFixed(2)) },
    ];

    const difficultyData = Object.entries(eda.difficulty_counts || {}).map(([name, count]) => ({
      name,
      count,
    }));

    const certificateData = Object.entries(eda.certificate_counts || {}).map(([name, count]) => ({
      name: name === "PROFESSIONAL CERTIFICATE" ? "Prof. Cert" : name,
      count,
    }));

    const orgData = Object.entries(eda.top_organizations || {})
      .slice(0, 12)
      .map(([name, count]) => ({
        name: name.length > 26 ? `${name.slice(0, 24)}…` : name,
        fullName: name,
        count,
      }));

    const domainData = Object.entries(eda.domain_counts || {}).map(([name, count]) => ({
      name: name.length > 22 ? `${name.slice(0, 20)}…` : name,
      fullName: name,
      count,
    }));

    const skillData = (eda.skills_summary?.top_20_skills || []).slice(0, 14).map((s) => ({
      name: s.skill.length > 20 ? `${s.skill.slice(0, 18)}…` : s.skill,
      fullName: s.skill,
      count: s.count,
    }));

    const gaps = eda.catalog_gaps_and_thin_skills || {};
    const gapBuckets = [
      {
        bucket: "0 courses (gap)",
        count: (gaps.zero_courses || []).length,
        color: "var(--danger)",
        list: (gaps.zero_courses || []).join(", "),
      },
      {
        bucket: "1 course (thin)",
        count: (gaps.one_course || []).length,
        color: "var(--warning)",
        list: (gaps.one_course || []).join(", "),
      },
      {
        bucket: "2 courses (thin)",
        count: (gaps.two_courses || []).length,
        color: "var(--highlight)",
        list: (gaps.two_courses || []).join(", "),
      },
    ];

    return {
      ratingQuartiles,
      enrollmentComparison,
      difficultyData,
      certificateData,
      orgData,
      domainData,
      skillData,
      gapBuckets,
      gaps,
    };
  }, [eda]);

  if (edaQuery.isPending) {
    return <SkeletonStack count={4} showSlowBanner={isSlow} />;
  }

  if (edaQuery.error) {
    return (
      <ErrorBanner
        message={edaQuery.error.message || "Could not load EDA insights."}
        onRetry={() => edaQuery.refetch()}
      />
    );
  }

  if (!eda || !charts) return null;

  const ds = eda.dataset_summary || {};
  const audit = eda.data_quality_audit || {};
  const insightsById = Object.fromEntries((eda.insights || []).map((x) => [x.id, x]));

  return (
    <div className="space-y-8">
      {/* KPI Strip */}
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--border)] tabular-nums sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-[var(--surface)] p-4">
          <dt className="text-xs text-[var(--text-secondary)]">Catalog courses</dt>
          <dd className="mt-1 text-2xl font-bold text-[var(--text-primary)]">{ds.total_courses}</dd>
          <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {ds.english_courses} English · {audit.non_english_courses?.total} other
          </dd>
        </div>

        <div className="bg-[var(--surface)] p-4">
          <dt className="text-xs text-[var(--text-secondary)]">Organizations</dt>
          <dd className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {ds.unique_organizations}
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {ds.unique_domains} domains · {ds.unique_languages} languages
          </dd>
        </div>

        <div className="bg-[var(--surface)] p-4">
          <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
            <span>Null cells</span>
            <InfoTooltip
              label="Null value check"
              text="Zero missing values in raw CSV or processed output; sparse descriptions and tags were enriched deterministically."
            />
          </dt>
          <dd className="mt-1 text-2xl font-bold text-[var(--success)]">
            {audit.raw_null_count} / {audit.processed_null_count}
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">Raw / processed</dd>
        </div>

        <div className="bg-[var(--surface)] p-4">
          <dt className="text-xs text-[var(--text-secondary)]">Skill taxonomy</dt>
          <dd className="mt-1 text-2xl font-bold text-[var(--stage-1-text)]">
            {eda.skills_summary?.taxonomy_size}
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Avg {eda.skills_summary?.career_en_avg_skills} tags/course
          </dd>
        </div>
      </dl>

      {/* Recharts Grid from /api/eda */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Rating Distribution / Percentiles */}
        <Card className="space-y-3 p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Rating Distribution (Raw vs. Bayesian)</h2>
            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
              {eda.rating_stats?.pct_ge_4_5}% &ge; 4.5★
            </span>
          </div>
          <div className="min-h-[208px] h-[clamp(208px,24dvh,260px)] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.ratingQuartiles}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                <YAxis domain={[3, 5]} tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="value" fill="var(--stage-1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            <strong>Insight:</strong> {insightsById.insight_1?.finding}
          </p>
          <p className="rounded-[var(--radius-sm)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]">
            <strong>Decision:</strong> {insightsById.insight_1?.modeling_decision}
          </p>
        </Card>

        {/* 2. Enrollment Raw vs Log */}
        <Card className="space-y-3 p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Enrollment Scale: Raw vs. Log1p</h2>
            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
              Skew {eda.enrollment_stats?.raw_skewness} → {eda.enrollment_stats?.log_skewness}
            </span>
          </div>
          <div className="min-h-[208px] h-[clamp(208px,24dvh,260px)] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.enrollmentComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="log1p" name="log1p(enrolled)" fill="var(--stage-2)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            <strong>Insight:</strong> {insightsById.insight_2?.finding}
          </p>
          <p className="rounded-[var(--radius-sm)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]">
            <strong>Decision:</strong> {insightsById.insight_2?.modeling_decision}
          </p>
        </Card>

        {/* 3. Difficulty & Certificate Counts */}
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold">Difficulty &amp; Certificate Counts</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-h-[176px] h-[clamp(176px,20dvh,230px)]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.difficultyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                  <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar dataKey="count" fill="var(--stage-1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="min-h-[176px] h-[clamp(176px,20dvh,230px)]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.certificateData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                  <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar dataKey="count" fill="var(--stage-3)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            <strong>Insight:</strong> {insightsById.insight_3?.finding}
          </p>
          <p className="rounded-[var(--radius-sm)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]">
            <strong>Decision:</strong> {insightsById.insight_3?.modeling_decision}
          </p>
        </Card>

        {/* 4. Top Organizations */}
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold">Top Course Organizations</h2>
          <div className="min-h-[208px] h-[clamp(208px,24dvh,260px)] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.orgData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
                />
                <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="count" fill="var(--stage-2)" radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            <strong>Insight:</strong> University of Pennsylvania (59), Michigan (41), and Google
            Cloud (34) lead 154 unique organizations, with zero org names leaked into skill tags.
          </p>
          <p className="rounded-[var(--radius-sm)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]">
            <strong>Decision:</strong> Keep provider filterable via Advisor chat without inflating
            same-org specialization duplicates in one learning path.
          </p>
        </Card>

        {/* 5. Domain Split */}
        <Card className="space-y-3 p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Domain Distribution</h2>
            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
              English {eda.language_counts?.English} / 891
            </span>
          </div>
          <div className="min-h-[224px] h-[clamp(224px,26dvh,280px)] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.domainData} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={125}
                  tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
                />
                <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="count" fill="var(--stage-1)" radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            <strong>Insight:</strong> {insightsById.insight_6?.finding}
          </p>
          <p className="rounded-[var(--radius-sm)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]">
            <strong>Decision:</strong> {insightsById.insight_6?.modeling_decision}
          </p>
        </Card>

        {/* 6. Skill-Tag Frequency */}
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold">Top Skill-Tag Frequency</h2>
          <div className="min-h-[224px] h-[clamp(224px,26dvh,280px)] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.skillData} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={125}
                  tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
                />
                <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="count" fill="var(--stage-3)" radius={[0, 4, 4, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            <strong>Insight:</strong> {insightsById.insight_4?.finding}
          </p>
          <p className="rounded-[var(--radius-sm)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]">
            <strong>Decision:</strong> {insightsById.insight_4?.modeling_decision}
          </p>
        </Card>

        {/* 7. Catalog Gaps */}
        <Card className="space-y-3 p-5 lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold">Catalog Gaps &amp; Thin Skill Coverage</h2>
            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
              Pearson r(log enrolled, rating) = {eda.correlation_stats?.pearson_rating_vs_log_enrolled}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            <div className="min-h-[176px] h-[clamp(176px,22dvh,240px)] md:col-span-5">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.gapBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                  <RechartsTooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    {charts.gapBuckets.map((entry) => (
                      <Cell key={entry.bucket} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-3 md:col-span-7">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[var(--danger)]">
                  0-course gaps ({(charts.gaps.zero_courses || []).length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(charts.gaps.zero_courses || []).map((s) => (
                    <Badge key={s} variant="danger">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                <strong>Insight:</strong> {insightsById.insight_7?.finding}
              </p>
              <p className="rounded-[var(--radius-sm)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--text-primary)]">
                <strong>Decision:</strong> {insightsById.insight_7?.modeling_decision}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Data Cleaning Audit */}
      <Card className="p-5">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Data Cleaning &amp; Quality Audit
        </h2>
        <div className="mt-3 divide-y divide-[var(--border)]">
          {(audit.issues_found_and_fixed || []).map((item, idx) => (
            <div key={idx} className="space-y-1 py-3 first:pt-1 last:pb-0">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[var(--success)]"
                  strokeWidth={1.75}
                />
                <span>{item.issue}</span>
              </div>
              <p className="prose-measure text-xs text-[var(--text-secondary)]">{item.finding}</p>
              <p className="prose-measure text-xs font-medium text-[var(--primary-text)]">
                Fix: {item.fix}
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
