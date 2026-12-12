import { useCallback, useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { assetUrl, fetchEda } from "../api";
import { ErrorBanner, InfoTooltip, SkeletonStack, useSlowRequestNotice } from "./UiPrimitives";

export default function EdaTab() {
  const [eda, setEda] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isSlow = useSlowRequestNotice(loading, 5000);

  const loadEda = useCallback(() => {
    setLoading(true);
    setError("");
    return fetchEda()
      .then((data) => {
        setEda(data);
      })
      .catch((err) => {
        setError(err.message || "Could not load catalog exploration report.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadEda();
  }, [loadEda]);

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
        <ErrorBanner message={error} onRetry={loadEda} />
      </div>
    );
  }

  if (!eda) {
    return (
      <div className="mx-auto max-w-4xl border-y border-[var(--border)] py-8">
        <p className="text-sm text-[var(--text-secondary)]">Catalog insight report is empty.</p>
        <button
          type="button"
          onClick={loadEda}
          className="mt-3 text-sm font-medium text-[var(--accent)] hover:underline"
        >
          Reload report
        </button>
      </div>
    );
  }

  const ds = eda.dataset_summary || {};
  const audit = eda.data_quality_audit || {};

  return (
    <div className="mx-auto max-w-4xl space-y-10 animate-fade-in">
      {/* Header & Single Hairline Metric Strip */}
      <section className="space-y-5">
        <div className="prose-measure space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Data &amp; Catalog Insights (EDA)
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Summary of the 891-course dataset, deterministic cleaning steps applied before training,
            and the design choices derived from each distribution.
          </p>
        </div>

        <dl className="grid grid-cols-2 divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] tabular-nums sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <dt className="text-xs text-[var(--text-secondary)]">Total courses</dt>
            <dd className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
              {ds.total_courses}
            </dd>
            <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {ds.english_courses} English · {audit.non_english_courses?.total} other
            </dd>
          </div>

          <div className="p-4">
            <dt className="text-xs text-[var(--text-secondary)]">Providers &amp; topics</dt>
            <dd className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
              {ds.unique_organizations}
            </dd>
            <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {ds.unique_domains} domains · {ds.unique_languages} languages
            </dd>
          </div>

          <div className="p-4">
            <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <span>Empty fields</span>
              <InfoTooltip
                label="Empty fields check"
                text="Zero null cells exist in the raw or processed CSVs; missing descriptions and skill tags were built offline."
              />
            </dt>
            <dd className="mt-1 text-2xl font-semibold text-[var(--success)]">
              {audit.raw_null_count} / {audit.processed_null_count}
            </dd>
            <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">Raw / processed nulls</dd>
          </div>

          <div className="p-4">
            <dt className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
              <span>Skill taxonomy</span>
              <InfoTooltip
                label="Skill taxonomy size"
                text="Curated vocabulary extracted from course titles plus 668 reviewed overrides."
              />
            </dt>
            <dd className="mt-1 text-2xl font-semibold text-[var(--accent)]">
              {eda.skills_summary?.taxonomy_size}
            </dd>
            <dd className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Avg {eda.skills_summary?.career_en_avg_skills} skills/course
            </dd>
          </div>
        </dl>
      </section>

      {/* Data Cleaning Summary */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <div className="prose-measure space-y-1">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Data Cleaning &amp; Quality Audit
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Issues caught during ingestion and the deterministic fixes built into the pipeline.
          </p>
        </div>

        <div className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
          {(audit.issues_found_and_fixed || []).map((item, i) => (
            <div key={i} className="space-y-1 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[var(--success)]"
                  strokeWidth={1.75}
                />
                <span>{item.issue}</span>
              </div>
              <p className="prose-measure text-xs leading-relaxed text-[var(--text-secondary)]">
                {item.finding}
              </p>
              <p className="prose-measure text-xs font-medium text-[var(--accent)]">
                Fix: {item.fix}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Insights -> Modeling Decisions */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <div className="prose-measure space-y-1">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Findings &amp; Modeling Decisions ({(eda.insights || []).length})
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Each statistical finding maps directly to one scoring, feature, or sequencing choice.
          </p>
        </div>

        <div className="divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
          {(eda.insights || []).map((ins) => (
            <div key={ins.id} className="space-y-2 p-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{ins.title}</h3>
                <span className="text-xs tabular-nums text-[var(--text-secondary)]">
                  {ins.evidence}
                </span>
              </div>
              <p className="prose-measure text-xs leading-relaxed text-[var(--text-secondary)]">
                {ins.finding}
              </p>
              <p className="prose-measure rounded-[var(--radius-sm)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--text-primary)]">
                <span className="font-semibold">Decision: </span>
                {ins.modeling_decision}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Consistent Captioned Charts */}
      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <div className="prose-measure space-y-1">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Catalog Distributions
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Generated statically from the processed 891-course dataset via ml/eda.py.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {(eda.figures || []).map((fig) => (
            <figure
              key={fig.filename}
              className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]"
            >
              <img
                src={assetUrl(fig.url)}
                alt={fig.title}
                className="w-full bg-[var(--surface)] object-contain p-2"
                loading="lazy"
              />
              <figcaption className="border-t border-[var(--border)] bg-[var(--background)] px-4 py-3">
                <div className="text-sm font-medium text-[var(--text-primary)]">{fig.title}</div>
                <div className="mt-1 prose-measure text-xs leading-relaxed text-[var(--text-secondary)]">
                  {fig.caption}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
